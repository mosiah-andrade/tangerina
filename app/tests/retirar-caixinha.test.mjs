import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";

import { TangerinaDatabase } from "../lib/persistence/database.ts";
import { criarCaixinha } from "../lib/persistence/caixinhas/criar.ts";
import { calcularSaldoCaixinhaPorAlocacoes } from "../lib/persistence/caixinhas/saldo.ts";
import { retirarDaCaixinha } from "../lib/persistence/caixinhas/retirar.ts";

async function prepararBanco() {
  const db = new TangerinaDatabase();
  await db.open();
  const caixinha = await criarCaixinha(db, {
    nome: "Reserva",
    saldoInicialCentavos: 50_000,
    dataSaldoInicial: "2026-11-30",
  });
  return { db, caixinha };
}

async function saldoDaCaixinha(db, caixinha) {
  const alocacoes = await db.alocacoes.where("caixinhaId").equals(caixinha.id).toArray();
  return calcularSaldoCaixinhaPorAlocacoes(caixinha, alocacoes);
}

function input(caixinha, overrides = {}) {
  return {
    caixinhaId: caixinha.id,
    valorCentavos: 10_000,
    dataMovimento: "2026-11-30",
    idempotencyKey: "retirada-teste-001",
    ...overrides,
  };
}

test("retira valor parcial e libera a mesma quantia para o saldo não alocado", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    const result = await retirarDaCaixinha(db, input(caixinha));
    assert.equal(await saldoDaCaixinha(db, caixinha), 40_000);

    const movimento = await db.movimentos.get(result.movimentoId);
    assert.equal(movimento.tipo, "retirada_caixinha");
    assert.equal(movimento.status, "confirmado");
    assert.equal(movimento.valorCentavos, 10_000);
    assert.equal(movimento.caixinhaId, caixinha.id);

    const alocacao = await db.alocacoes.get(result.alocacaoId);
    assert.equal(alocacao.tipo, "retirada_manual");
    assert.equal(alocacao.valorCentavos, 10_000);

    assert.equal(await db.efeitosSaldo.count(), 0);
    assert.equal(await db.contas.count(), 0);
    assert.equal(await db.movimentos.where("tipo").equals("receita").count(), 0);
    assert.equal(await db.movimentos.where("tipo").equals("despesa").count(), 0);
    const auditorias = await db.auditorias.toArray();
    assert.equal(auditorias.filter((auditoria) => auditoria.entidadeId === result.movimentoId).length, 1);
  } finally {
    await db.delete();
  }
});

test("permite retirar todo o saldo disponível e deixa a caixinha zerada", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    await retirarDaCaixinha(db, input(caixinha, { valorCentavos: 50_000 }));
    assert.equal(await saldoDaCaixinha(db, caixinha), 0);
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.alocacoes.count(), 1);
  } finally {
    await db.delete();
  }
});

test("bloqueia retirada acima do saldo sem criar registros nem alterar saldos", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    await assert.rejects(
      retirarDaCaixinha(db, input(caixinha, { valorCentavos: 50_001 })),
      /não pode exceder o saldo disponível/,
    );
    assert.equal(await saldoDaCaixinha(db, caixinha), 50_000);
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.alocacoes.count(), 0);
    assert.equal(await db.auditorias.count(), 0);
  } finally {
    await db.delete();
  }
});

test("bloqueia retirada de caixinha arquivada", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    await db.caixinhas.update(caixinha.id, { ativa: false });
    await assert.rejects(retirarDaCaixinha(db, input(caixinha)), /não está disponível/);
    assert.equal(await db.movimentos.count(), 0);
  } finally {
    await db.delete();
  }
});

test("valida valor, data e chave de idempotência", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    await assert.rejects(retirarDaCaixinha(db, input(caixinha, { valorCentavos: 0 })), /maior que zero/);
    await assert.rejects(retirarDaCaixinha(db, input(caixinha, { valorCentavos: 1.5 })), /centavos inteiros/);
    await assert.rejects(retirarDaCaixinha(db, input(caixinha, { dataMovimento: "2026-02-30" })), /data da retirada é inválida/);
    await assert.rejects(retirarDaCaixinha(db, input(caixinha, { idempotencyKey: " " })), /idempotência/);
    assert.equal(await db.movimentos.count(), 0);
  } finally {
    await db.delete();
  }
});

test("confirmação repetida com a mesma chave não duplica a retirada", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    const dados = input(caixinha);
    const first = await retirarDaCaixinha(db, dados);
    const second = await retirarDaCaixinha(db, dados);
    assert.deepEqual(second, first);
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.alocacoes.count(), 1);
    assert.equal(await db.auditorias.count(), 1);
    assert.equal(await saldoDaCaixinha(db, caixinha), 40_000);
  } finally {
    await db.delete();
  }
});

test("rejeita reutilizar a chave da retirada com dados diferentes", async () => {
  const { db, caixinha } = await prepararBanco();
  try {
    await retirarDaCaixinha(db, input(caixinha));
    await assert.rejects(
      retirarDaCaixinha(db, input(caixinha, { valorCentavos: 9_000 })),
      /já foi utilizada em outra operação/,
    );
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await saldoDaCaixinha(db, caixinha), 40_000);
  } finally {
    await db.delete();
  }
});
