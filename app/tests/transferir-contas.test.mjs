import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";

import { TangerinaDatabase } from "../lib/persistence/database.ts";
import { criarContaBancaria } from "../lib/persistence/contas/criar.ts";
import { calcularSaldoConta } from "../lib/persistence/contas/saldo.ts";
import { transferirEntreContas } from "../lib/persistence/transferencias/transferir-contas.ts";

async function prepararBanco() {
  const db = new TangerinaDatabase();
  await db.open();
  const origem = await criarContaBancaria(db, {
    nome: "Conta principal",
    saldoInicialCentavos: 50_000,
    dataSaldoInicial: "2026-11-30",
  });
  const destino = await criarContaBancaria(db, {
    nome: "Conta reserva",
    saldoInicialCentavos: 12_000,
    dataSaldoInicial: "2026-11-30",
  });
  return { db, origem, destino };
}

async function saldo(db, conta) {
  const efeitos = await db.efeitosSaldo.where("alvoId").equals(conta.id).toArray();
  return calcularSaldoConta(conta, efeitos);
}

function input(origem, destino, overrides = {}) {
  return {
    descricao: "Transferência para reserva",
    valorCentavos: 15_000,
    dataMovimento: "2026-11-30",
    contaOrigemId: origem.id,
    contaDestinoId: destino.id,
    idempotencyKey: "transferencia-contas-teste-001",
    ...overrides,
  };
}

test("transfere entre contas com débito e crédito vinculados ao mesmo movimento", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    const totalAntes = (await saldo(db, origem)) + (await saldo(db, destino));
    const result = await transferirEntreContas(db, input(origem, destino));
    const movimento = await db.movimentos.get(result.movimentoId);
    const efeitos = await db.efeitosSaldo.where("movimentoId").equals(result.movimentoId).toArray();

    assert.equal(movimento.tipo, "transferencia_contas");
    assert.equal(movimento.status, "confirmado");
    assert.equal(movimento.contaOrigemId, origem.id);
    assert.equal(movimento.contaDestinoId, destino.id);
    assert.equal(efeitos.length, 2);
    assert.equal(efeitos.find((item) => item.alvoId === origem.id)?.valorCentavosAssinado, -15_000);
    assert.equal(efeitos.find((item) => item.alvoId === destino.id)?.valorCentavosAssinado, 15_000);
    assert.equal(await saldo(db, origem), 35_000);
    assert.equal(await saldo(db, destino), 27_000);
    assert.equal((await saldo(db, origem)) + (await saldo(db, destino)), totalAntes);
    assert.equal(await db.movimentos.where("tipo").equals("receita").count(), 0);
    assert.equal(await db.movimentos.where("tipo").equals("despesa").count(), 0);
    assert.equal(await db.alocacoes.count(), 0);
    const auditorias = await db.auditorias.toArray();
    assert.equal(auditorias.filter((item) => item.entidadeId === result.movimentoId).length, 1);
  } finally {
    await db.delete();
  }
});

test("bloqueia transferência acima do saldo disponível sem efeitos parciais", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    await assert.rejects(
      transferirEntreContas(db, input(origem, destino, { valorCentavos: 50_001 })),
      /Saldo insuficiente/,
    );
    assert.equal(await saldo(db, origem), 50_000);
    assert.equal(await saldo(db, destino), 12_000);
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
    assert.equal(await db.auditorias.count(), 0);
  } finally {
    await db.delete();
  }
});

test("bloqueia conta de origem ou destino inativa", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    await db.contas.update(origem.id, { ativa: false });
    await assert.rejects(transferirEntreContas(db, input(origem, destino)), /origem não está disponível/);
    await db.contas.update(origem.id, { ativa: true });
    await db.contas.update(destino.id, { ativa: false });
    await assert.rejects(
      transferirEntreContas(db, input(origem, destino, { idempotencyKey: "destino-inativo" })),
      /destino não está disponível/,
    );
    assert.equal(await db.movimentos.count(), 0);
  } finally {
    await db.delete();
  }
});

test("bloqueia origem igual ao destino e valores ou datas inválidos", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    await assert.rejects(transferirEntreContas(db, input(origem, origem)), /devem ser diferentes/);
    await assert.rejects(transferirEntreContas(db, input(origem, destino, { valorCentavos: 0 })), /maior que zero/);
    await assert.rejects(transferirEntreContas(db, input(origem, destino, { valorCentavos: 1.5 })), /centavos inteiros/);
    await assert.rejects(transferirEntreContas(db, input(origem, destino, { dataMovimento: "2026-02-30" })), /data da transferência é inválida/);
    await assert.rejects(transferirEntreContas(db, input(origem, destino, { idempotencyKey: " " })), /chave de confirmação/);
    assert.equal(await db.movimentos.count(), 0);
  } finally {
    await db.delete();
  }
});

test("idempotência não duplica movimento, efeitos ou auditoria", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    const dados = input(origem, destino);
    const primeira = await transferirEntreContas(db, dados);
    const segunda = await transferirEntreContas(db, dados);
    assert.deepEqual(segunda, primeira);
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.efeitosSaldo.count(), 2);
    assert.equal(await db.auditorias.count(), 1);
    assert.equal(await saldo(db, origem), 35_000);
    assert.equal(await saldo(db, destino), 27_000);
  } finally {
    await db.delete();
  }
});

test("rejeita reutilizar a chave com dados diferentes", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    await transferirEntreContas(db, input(origem, destino));
    await assert.rejects(
      transferirEntreContas(db, input(origem, destino, { valorCentavos: 14_000 })),
      /já foi utilizada em outra operação/,
    );
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.efeitosSaldo.count(), 2);
  } finally {
    await db.delete();
  }
});
