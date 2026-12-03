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

const dados = {
  descricao: "Aluguel",
  categoria: "Moradia",
  valorCentavos: 120000,
  diaVencimento: 10,
  dataInicio: "2026-12-10",
  frequencia: "mensal",
};

test("creates a recurrence and generates the initial twelve-month window atomically", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia, ocorrencias } = await criarRecorrenciaContaPagar(db, dados, "2026-12-02");
    assert.equal(recorrencia.ativa, true);
    assert.equal(ocorrencias.length, 12);
    assert.equal(ocorrencias[0].dataVencimento, "2026-12-10");
    assert.equal(ocorrencias.at(-1).dataVencimento, "2027-11-10");
    assert.equal(await db.contasPagar.count(), 12);
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
    assert.equal(await db.auditorias.where("entidadeTipo").equals("recorrencias").count(), 1);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("synchronization is idempotent and extends the rolling horizon", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, sincronizarRecorrenciasContasPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    await criarRecorrenciaContaPagar(db, dados, "2026-12-02");
    assert.equal(await sincronizarRecorrenciasContasPagar(db, "2026-12-02"), 0);
    assert.equal(await db.contasPagar.count(), 12);
    assert.equal(await sincronizarRecorrenciasContasPagar(db, "2027-01-11"), 1);
    assert.equal(await db.contasPagar.count(), 13);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("manual cancellation of an occurrence is not undone by synchronization", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, sincronizarRecorrenciasContasPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia } = await criarRecorrenciaContaPagar(db, dados, "2026-12-02");
    const conta = await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).first();
    assert.ok(conta);
    await db.contasPagar.update(conta.id, { status: "cancelada" });
    await sincronizarRecorrenciasContasPagar(db, "2026-12-02");
    assert.equal((await db.contasPagar.get(conta.id))?.status, "cancelada");
    assert.equal(await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).count(), 12);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("editing updates future occurrences, cancels dates removed from the schedule, and preserves paid and overdue ones", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, editarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia } = await criarRecorrenciaContaPagar(db, dados, "2026-12-02");
    const contas = await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).toArray();
    await db.contasPagar.update(contas[0].id, { status: "paga" });
    await db.contasPagar.update(contas[1].id, { status: "pendente", dataVencimento: "2026-11-10" });
    const editada = await editarRecorrenciaContaPagar(db, recorrencia.id, {
      ...dados, descricao: "Aluguel reajustado", valorCentavos: 130000,
      dataInicio: "2026-12-15", diaVencimento: 15,
    }, "2026-12-02");
    assert.equal(editada?.descricao, "Aluguel reajustado");
    assert.equal((await db.contasPagar.get(contas[0].id))?.status, "paga");
    assert.equal((await db.contasPagar.get(contas[1].id))?.status, "pendente");
    const futuras = await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).toArray();
    assert.ok(futuras.some(c => c.dataVencimento === "2026-12-15" && c.valorCentavos === 130000));
    assert.ok(futuras.some(c => c.dataVencimento === "2027-01-15" && c.descricao === "Aluguel reajustado"));
    assert.ok(futuras.some(c => c.dataVencimento === "2026-12-10" && c.status === "cancelada"));
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("cancelling a recurrence preserves paid and overdue entries and cancels only future pending entries", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, cancelarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia } = await criarRecorrenciaContaPagar(db, dados, "2026-12-02");
    const contas = await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).toArray();
    await db.contasPagar.update(contas[0].id, { status: "paga" });
    await db.contasPagar.update(contas[1].id, { dataVencimento: "2026-11-10" });
    assert.equal(await cancelarRecorrenciaContaPagar(db, recorrencia.id, "2026-12-02"), true);
    assert.equal((await db.recorrencias.get(recorrencia.id))?.ativa, false);
    assert.equal((await db.contasPagar.get(contas[0].id))?.status, "paga");
    assert.equal((await db.contasPagar.get(contas[1].id))?.status, "pendente");
    const futuras = await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).toArray();
    assert.ok(futuras.filter(c => c.dataVencimento > "2026-12-02").every(c => c.status === "cancelada"));
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("does not generate occurrences after the recurrence end date", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { ocorrencias } = await criarRecorrenciaContaPagar(db, {
      ...dados, dataFim: "2027-02-10",
    }, "2026-12-02");
    assert.deepEqual(ocorrencias.map(c => c.dataVencimento), ["2026-12-10","2027-01-10","2027-02-10"]);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});
