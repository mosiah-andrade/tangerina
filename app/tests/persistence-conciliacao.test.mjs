import assert from "node:assert/strict";
import test from "node:test";
import "fake-indexeddb/auto";

async function prepararBanco() {
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { getDatabase } = await import("../lib/persistence/database.ts");
  const db = getDatabase();
  await db.delete();
  await db.open();
  const agora = "2026-12-17T12:00:00.000Z";
  await db.contas.add({
    id: "conta-conciliacao",
    nome: "Conta principal",
    tipo: "bancaria",
    saldoInicialCentavos: 10_000,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
    createdAt: agora,
    updatedAt: agora,
  });
  return db;
}

async function limparBanco(db) {
  db.close();
  await db.delete();
  delete globalThis.window;
}

function input(overrides = {}) {
  return {
    contaId: "conta-conciliacao",
    saldoObservadoCentavos: 12_500,
    dataMovimento: "2026-12-17",
    justificativa: "Compra não registrada no aplicativo",
    idempotencyKey: "conciliacao-chave-1",
    ...overrides,
  };
}

test("não cria movimento nem auditoria quando os saldos são iguais", async () => {
  const db = await prepararBanco();
  try {
    const { conciliarConta } = await import("../lib/persistence/conciliacao/conciliar-conta.ts");
    const resultado = await conciliarConta(db, input({ saldoObservadoCentavos: 10_000 }));
    assert.equal(resultado.semDiferenca, true);
    assert.equal(resultado.diferencaCentavos, 0);
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
    assert.equal(await db.auditorias.count(), 0);
  } finally {
    await limparBanco(db);
  }
});

test("registra ajuste positivo e auditoria atomicamente", async () => {
  const db = await prepararBanco();
  try {
    const { conciliarConta } = await import("../lib/persistence/conciliacao/conciliar-conta.ts");
    const { obterSaldoAtualConta } = await import("../lib/persistence/contas/saldo.ts");
    const resultado = await conciliarConta(db, input());
    assert.equal(resultado.diferencaCentavos, 2_500);
    assert.equal(resultado.semDiferenca, false);
    assert.equal(await obterSaldoAtualConta(db, "conta-conciliacao"), 12_500);
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.efeitosSaldo.count(), 1);
    assert.equal(await db.auditorias.count(), 1);
    assert.equal((await db.efeitosSaldo.toArray())[0].valorCentavosAssinado, 2_500);
    assert.equal((await db.auditorias.toArray())[0].acao, "conciliado");
  } finally {
    await limparBanco(db);
  }
});

test("registra ajuste negativo sem modificar movimentações anteriores", async () => {
  const db = await prepararBanco();
  try {
    const { conciliarConta } = await import("../lib/persistence/conciliacao/conciliar-conta.ts");
    const { obterSaldoAtualConta } = await import("../lib/persistence/contas/saldo.ts");
    await db.movimentos.add({
      id: "movimento-antigo",
      createdAt: "2026-12-10T12:00:00.000Z",
      updatedAt: "2026-12-10T12:00:00.000Z",
      tipo: "despesa",
      status: "confirmado",
      descricao: "Despesa antiga",
      valorCentavos: 500,
      dataMovimento: "2026-12-10",
      idempotencyKey: "despesa-antiga",
    });
    const resultado = await conciliarConta(db, input({ saldoObservadoCentavos: 8_000 }));
    assert.equal(resultado.diferencaCentavos, -2_000);
    assert.equal(await obterSaldoAtualConta(db, "conta-conciliacao"), 8_000);
    assert.ok(await db.movimentos.get("movimento-antigo"));
    assert.equal((await db.efeitosSaldo.toArray())[0].valorCentavosAssinado, -2_000);
  } finally {
    await limparBanco(db);
  }
});

test("repetir a mesma chave não duplica o ajuste e dados diferentes são recusados", async () => {
  const db = await prepararBanco();
  try {
    const { conciliarConta } = await import("../lib/persistence/conciliacao/conciliar-conta.ts");
    const primeira = await conciliarConta(db, input());
    const repetida = await conciliarConta(db, input());
    assert.equal(repetida.movimentoId, primeira.movimentoId);
    assert.equal(await db.movimentos.count(), 1);
    await assert.rejects(
      () => conciliarConta(db, input({ saldoObservadoCentavos: 13_000 })),
      /chave de confirmação já foi utilizada/,
    );
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.efeitosSaldo.count(), 1);
  } finally {
    await limparBanco(db);
  }
});

test("recusa justificativa ausente e data inválida sem persistir dados", async () => {
  const db = await prepararBanco();
  try {
    const { conciliarConta } = await import("../lib/persistence/conciliacao/conciliar-conta.ts");
    await assert.rejects(() => conciliarConta(db, input({ justificativa: " " })), /justificativa/);
    await assert.rejects(() => conciliarConta(db, input({ dataMovimento: "2026-02-30" })), /data/);
    assert.equal(await db.movimentos.count(), 0);
  } finally {
    await limparBanco(db);
  }
});
