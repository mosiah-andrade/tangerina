import assert from "node:assert/strict";
import test from "node:test";
import "fake-indexeddb/auto";

const { calcularDataOcorrencia, listarDatasOcorrencias, calcularLimiteHorizonte } =
  await import("../lib/persistence/contas-pagar/recorrencia.ts");

test("monthly recurrence preserves day 31 after a short month", () => {
  const regra = { dataInicio: "2026-01-31", diaVencimento: 31, frequencia: "mensal" };
  assert.deepEqual(
    [0,1,2,3].map(i => calcularDataOcorrencia(regra, i)),
    ["2026-01-31","2026-02-28","2026-03-31","2026-04-30"],
  );
});

test("annual recurrence handles leap day without date drift", () => {
  const regra = { dataInicio: "2024-02-29", diaVencimento: 29, frequencia: "anual" };
  assert.deepEqual(
    [0,1,2,3,4].map(i => calcularDataOcorrencia(regra, i)),
    ["2024-02-29","2025-02-28","2026-02-28","2027-02-28","2028-02-29"],
  );
});

test("weekly and custom recurrence calculate dates from the original start", () => {
  const semanal = { dataInicio: "2026-12-02", diaVencimento: 2, frequencia: "semanal" };
  assert.equal(calcularDataOcorrencia(semanal, 3), "2026-12-23");
  const personalizada = {
    dataInicio: "2026-01-31", diaVencimento: 31, frequencia: "personalizada",
    intervaloPersonalizado: 2, unidadePersonalizada: "meses",
  };
  assert.deepEqual([0,1,2].map(i => calcularDataOcorrencia(personalizada, i)),
    ["2026-01-31","2026-03-31","2026-05-31"]);
});

test("custom day and week intervals are supported", () => {
  const dias = { dataInicio: "2026-12-01", diaVencimento: 1, frequencia: "personalizada", intervaloPersonalizado: 10, unidadePersonalizada: "dias" };
  const semanas = { ...dias, intervaloPersonalizado: 3, unidadePersonalizada: "semanas" };
  assert.equal(calcularDataOcorrencia(dias, 2), "2026-12-21");
  assert.equal(calcularDataOcorrencia(semanas, 2), "2027-01-12");
});

test("occurrence listing respects end date and rolling horizon", () => {
  const regra = { dataInicio: "2026-01-31", dataFim: "2026-03-31", diaVencimento: 31, frequencia: "mensal" };
  assert.deepEqual(listarDatasOcorrencias(regra, "2026-12-31"),
    ["2026-01-31","2026-02-28","2026-03-31"]);
  assert.equal(calcularLimiteHorizonte("2026-01-31"), "2027-01-31");
});

test("rejects invalid occurrence indexes and unsafe custom rules", () => {
  const regra = { dataInicio: "2026-01-01", diaVencimento: 1, frequencia: "mensal" };
  assert.throws(() => calcularDataOcorrencia(regra, -1));
  assert.throws(() => calcularDataOcorrencia({
    ...regra, frequencia: "personalizada",
  }, 1));
});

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
  valorCentavos: 150000,
  diaVencimento: 31,
  dataInicio: "2026-01-31",
  frequencia: "mensal",
};

test("creates recurrence and 12-month horizon as independent payable records", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar } = await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const resultado = await criarRecorrenciaContaPagar(db, dados, "2026-01-01");
    assert.equal(resultado.ocorrencias.length, 13);
    assert.equal(resultado.ocorrencias[1].dataVencimento, "2026-02-28");
    assert.equal(resultado.ocorrencias[2].dataVencimento, "2026-03-31");
    assert.ok(resultado.ocorrencias.every(item => item.status === "pendente"));
    assert.ok(resultado.ocorrencias.every(item => item.recorrenciaId === resultado.recorrencia.id));
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
    assert.equal(await db.auditorias.where("entidadeTipo").equals("recorrencias").count(), 1);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("sync is idempotent and adds only missing dates", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, sincronizarRecorrenciasContasPagar } =
      await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia } = await criarRecorrenciaContaPagar(db, dados, "2026-01-01");
    assert.equal(await sincronizarRecorrenciasContasPagar(db, "2026-01-01"), 0);
    assert.equal(await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).count(), 13);
    assert.equal(await sincronizarRecorrenciasContasPagar(db, "2026-03-01"), 2);
    assert.equal(await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).count(), 15);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("cancelling recurrence preserves paid and overdue entries and cancels future pending entries", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, cancelarRecorrenciaContaPagar } =
      await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia, ocorrencias } = await criarRecorrenciaContaPagar(db, dados, "2026-01-01");
    await db.contasPagar.update(ocorrencias[0].id, { status: "paga" });
    await db.contasPagar.update(ocorrencias[1].id, { status: "pendente" });
    assert.equal(await cancelarRecorrenciaContaPagar(db, recorrencia.id, "2026-02-01"), true);
    assert.equal((await db.contasPagar.get(ocorrencias[0].id)).status, "paga");
    assert.equal((await db.contasPagar.get(ocorrencias[1].id)).status, "pendente");
    assert.equal((await db.contasPagar.get(ocorrencias[2].id)).status, "cancelada");
    assert.equal((await db.recorrencias.get(recorrencia.id)).ativa, false);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("editing recurrence updates future pending records and preserves past and paid entries", async () => {
  const db = await prepararBanco();
  try {
    const { criarRecorrenciaContaPagar, editarRecorrenciaContaPagar } =
      await import("../lib/persistence/contas-pagar/recorrencias-crud.ts");
    const { recorrencia, ocorrencias } = await criarRecorrenciaContaPagar(db, dados, "2026-01-01");
    await db.contasPagar.update(ocorrencias[1].id, { status: "paga" });
    const atualizada = await editarRecorrenciaContaPagar(db, recorrencia.id, {
      ...dados, descricao: "Aluguel atualizado", valorCentavos: 160000,
    }, "2026-02-01");
    assert.equal(atualizada?.descricao, "Aluguel atualizado");
    assert.equal((await db.contasPagar.get(ocorrencias[0].id)).descricao, "Aluguel");
    assert.equal((await db.contasPagar.get(ocorrencias[1].id)).status, "paga");
    assert.equal((await db.contasPagar.get(ocorrencias[2].id)).descricao, "Aluguel atualizado");
    assert.equal((await db.contasPagar.get(ocorrencias[2].id)).valorCentavos, 160000);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});
