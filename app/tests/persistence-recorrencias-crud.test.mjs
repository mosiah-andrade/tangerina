import assert from "node:assert/strict";
import test from "node:test";
import "fake-indexeddb/auto";

async function prepararBanco() {
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { getDatabase } = await import("../lib/persistence/database.ts");
  const db = getDatabase();
  await db.delete();
  await db.open();
  return db;
}
const referencia = "2026-12-02";
const dados = {
  descricao: "Aluguel",
  categoria: "Moradia",
  valorCentavos: 150000,
  diaVencimento: 10,
  dataInicio: "2026-12-10",
  frequencia: "mensal",
};

test("creates recurrence, twelve-month occurrences and audit atomically", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const result = await criarRecorrenciaContaPagar(db, dados, referencia);
    assert.equal(result.recorrencia.ativa, true);
    assert.equal(result.ocorrencias.length, 13);
    assert.equal(result.ocorrencias[0].dataVencimento, "2026-12-10");
    assert.equal(result.ocorrencias.at(-1).dataVencimento, "2027-12-10");
    assert.ok(result.ocorrencias.every(item => item.status === "pendente"));
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["recorrencias", result.recorrencia.id]).count(), 1);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("synchronization is idempotent and does not recreate manually cancelled occurrences", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, sincronizarRecorrenciasContasPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia, ocorrencias } = await criarRecorrenciaContaPagar(db, dados, referencia);
    const primeira = ocorrencias[0];
    await db.contasPagar.update(primeira.id, { status: "cancelada" });
    assert.equal(await sincronizarRecorrenciasContasPagar(db, referencia), 0);
    assert.equal((await db.contasPagar.get(primeira.id))?.status, "cancelada");
    assert.equal(await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).count(), 13);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("editing recurrence updates only future pending occurrences and cancels dates removed from schedule", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, editarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia, ocorrencias } = await criarRecorrenciaContaPagar(db, dados, referencia);
    await db.contasPagar.update(ocorrencias[0].id, { status: "paga" });
    const editada = await editarRecorrenciaContaPagar(db, recorrencia.id, {
      ...dados, valorCentavos: 175000, dataInicio: "2026-12-15", diaVencimento: 15,
    }, referencia);
    assert.equal(editada?.valorCentavos, 175000);
    assert.equal((await db.contasPagar.get(ocorrencias[0].id))?.status, "paga");
    assert.equal((await db.contasPagar.get(ocorrencias[1].id))?.status, "cancelada");
    const nova = await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).and(c => c.dataVencimento === "2026-12-15").first();
    assert.equal(nova?.valorCentavos, 175000);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("cancelling recurrence preserves paid and due occurrences, cancels future pending", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, cancelarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia, ocorrencias } = await criarRecorrenciaContaPagar(db, { ...dados, dataInicio: "2026-11-10" }, referencia);
    await db.contasPagar.update(ocorrencias[0].id, { status: "paga" });
    await cancelarRecorrenciaContaPagar(db, recorrencia.id, referencia);
    assert.equal((await db.contasPagar.get(ocorrencias[0].id))?.status, "paga");
    assert.equal((await db.contasPagar.get(ocorrencias[1].id))?.status, "pendente");
    assert.ok((await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).toArray())
      .filter(c => c.dataVencimento > referencia).every(c => c.status === "cancelada"));
    assert.equal((await db.recorrencias.get(recorrencia.id))?.ativa, false);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});
