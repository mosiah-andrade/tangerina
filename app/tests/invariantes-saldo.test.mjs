import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";

import { TangerinaDatabase } from "../lib/persistence/database.ts";
import { criarContaBancaria } from "../lib/persistence/contas/criar.ts";
import { calcularSaldoConta } from "../lib/persistence/contas/saldo.ts";
import { criarCaixinha } from "../lib/persistence/caixinhas/criar.ts";
import { calcularSaldoCaixinhaPorAlocacoes } from "../lib/persistence/caixinhas/saldo.ts";
import { confirmarDespesa } from "../lib/persistence/despesas/confirmar-despesa.ts";
import { transferirEntreContas } from "../lib/persistence/transferencias/transferir-contas.ts";
import {
  cancelarTransferenciaEntreCaixinhas,
  editarTransferenciaEntreCaixinhas,
  transferirEntreCaixinhas,
} from "../lib/persistence/caixinhas/transferir.ts";
import { retirarDaCaixinha } from "../lib/persistence/caixinhas/retirar.ts";

const DATA = "2026-12-01";

async function prepararBanco() {
  const db = new TangerinaDatabase();
  await db.open();
  const contaA = await criarContaBancaria(db, {
    nome: "Conta principal",
    saldoInicialCentavos: 100_000,
    dataSaldoInicial: DATA,
  });
  const contaB = await criarContaBancaria(db, {
    nome: "Conta reserva",
    saldoInicialCentavos: 20_000,
    dataSaldoInicial: DATA,
  });
  const caixaA = await criarCaixinha(db, {
    nome: "Reserva",
    saldoInicialCentavos: 30_000,
    dataSaldoInicial: DATA,
  });
  const caixaB = await criarCaixinha(db, {
    nome: "Lazer",
    saldoInicialCentavos: 10_000,
    dataSaldoInicial: DATA,
  });
  return { db, contaA, contaB, caixaA, caixaB };
}

async function saldoConta(db, conta) {
  const efeitos = await db.efeitosSaldo.where("alvoId").equals(conta.id).toArray();
  return calcularSaldoConta(conta, efeitos);
}

async function saldoCaixinha(db, caixinha) {
  const alocacoes = await db.alocacoes.where("caixinhaId").equals(caixinha.id).toArray();
  return calcularSaldoCaixinhaPorAlocacoes(caixinha, alocacoes);
}

async function totais(db, contas, caixinhas) {
  const saldosContas = await Promise.all(contas.map((conta) => saldoConta(db, conta)));
  const saldosCaixinhas = await Promise.all(caixinhas.map((caixinha) => saldoCaixinha(db, caixinha)));
  const bancario = saldosContas.reduce((total, saldo) => total + saldo, 0);
  const alocado = saldosCaixinhas.reduce((total, saldo) => total + saldo, 0);
  return { bancario, alocado, naoAlocado: bancario - alocado };
}

test("despesa reduz conta e caixinhas uma única vez e recalcula o não alocado", async () => {
  const { db, contaA, caixaA, caixaB } = await prepararBanco();
  try {
    const antes = await totais(db, [contaA], [caixaA, caixaB]);
    const resultado = await confirmarDespesa(db, {
      descricao: "Compra",
      categoria: "Mercado",
      valorCentavos: 10_000,
      dataMovimento: DATA,
      contaOrigemId: contaA.id,
      alocacoes: [
        { caixinhaId: caixaA.id, valorCentavos: 6_000 },
        { caixinhaId: caixaB.id, valorCentavos: 2_000 },
      ],
      idempotencyKey: "t31-despesa-01",
    });
    const depois = await totais(db, [contaA], [caixaA, caixaB]);
    const efeitos = await db.efeitosSaldo.where("movimentoId").equals(resultado.movimentoId).toArray();
    const alocacoes = await db.alocacoes.where("movimentoId").equals(resultado.movimentoId).toArray();

    assert.equal(depois.bancario, antes.bancario - 10_000);
    assert.equal(depois.alocado, antes.alocado - 8_000);
    assert.equal(depois.naoAlocado, antes.naoAlocado - 2_000);
    assert.equal(efeitos.filter((item) => item.tipoAlvo === "conta").length, 1);
    assert.equal(efeitos.find((item) => item.tipoAlvo === "conta").valorCentavosAssinado, -10_000);
    assert.equal(alocacoes.reduce((total, item) => total + item.valorCentavos, 0), 8_000);
    assert.equal(await db.movimentos.where("tipo").equals("despesa").count(), 1);
  } finally {
    await db.delete();
  }
});

test("transferência entre contas conserva saldo bancário consolidado e caixinhas", async () => {
  const { db, contaA, contaB, caixaA, caixaB } = await prepararBanco();
  try {
    const antes = await totais(db, [contaA, contaB], [caixaA, caixaB]);
    await transferirEntreContas(db, {
      descricao: "Reserva",
      valorCentavos: 25_000,
      dataMovimento: DATA,
      contaOrigemId: contaA.id,
      contaDestinoId: contaB.id,
      idempotencyKey: "t31-contas-01",
    });
    const depois = await totais(db, [contaA, contaB], [caixaA, caixaB]);

    assert.equal(depois.bancario, antes.bancario);
    assert.equal(depois.alocado, antes.alocado);
    assert.equal(depois.naoAlocado, antes.naoAlocado);
    assert.equal(await saldoConta(db, contaA), 75_000);
    assert.equal(await saldoConta(db, contaB), 45_000);
    assert.equal(await db.movimentos.where("tipo").equals("receita").count(), 0);
    assert.equal(await db.movimentos.where("tipo").equals("despesa").count(), 0);
  } finally {
    await db.delete();
  }
});

test("transferência entre caixinhas conserva total alocado, banco e não alocado", async () => {
  const { db, contaA, contaB, caixaA, caixaB } = await prepararBanco();
  try {
    const antes = await totais(db, [contaA, contaB], [caixaA, caixaB]);
    await transferirEntreCaixinhas(db, {
      caixinhaOrigemId: caixaA.id,
      caixinhaDestinoId: caixaB.id,
      valorCentavos: 7_500,
      dataMovimento: DATA,
      idempotencyKey: "t31-caixinhas-01",
    });
    const depois = await totais(db, [contaA, contaB], [caixaA, caixaB]);

    assert.equal(depois.bancario, antes.bancario);
    assert.equal(depois.alocado, antes.alocado);
    assert.equal(depois.naoAlocado, antes.naoAlocado);
    assert.equal(await saldoCaixinha(db, caixaA), 22_500);
    assert.equal(await saldoCaixinha(db, caixaB), 17_500);
  } finally {
    await db.delete();
  }
});

test("edição de transferência entre caixinhas mantém total alocado e atualiza os saldos", async () => {
  const { db, contaA, contaB, caixaA, caixaB } = await prepararBanco();
  const caixaC = await criarCaixinha(db, {
    nome: "Projetos",
    saldoInicialCentavos: 5_000,
    dataSaldoInicial: DATA,
  });
  try {
    const criada = await transferirEntreCaixinhas(db, {
      caixinhaOrigemId: caixaA.id,
      caixinhaDestinoId: caixaB.id,
      valorCentavos: 3_000,
      dataMovimento: DATA,
      idempotencyKey: "t31-caixinhas-editar-01",
    });
    const antes = await totais(db, [contaA, contaB], [caixaA, caixaB, caixaC]);

    await editarTransferenciaEntreCaixinhas(db, {
      registroId: criada.origemAlocacaoId,
      caixinhaDestinoId: caixaC.id,
      valorCentavos: 4_500,
      dataMovimento: DATA,
      descricao: "Transferência corrigida",
    });
    const depois = await totais(db, [contaA, contaB], [caixaA, caixaB, caixaC]);

    assert.equal(depois.bancario, antes.bancario);
    assert.equal(depois.alocado, antes.alocado);
    assert.equal(depois.naoAlocado, antes.naoAlocado);
    assert.equal(await saldoCaixinha(db, caixaA), 25_500);
    assert.equal(await saldoCaixinha(db, caixaB), 10_000);
    assert.equal(await saldoCaixinha(db, caixaC), 9_500);
    assert.equal((await db.movimentos.get(criada.movimentoId)).valorCentavos, 4_500);
    assert.equal(await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["movimentos", criada.movimentoId]).count(), 2);
  } finally {
    await db.delete();
  }
});

test("cancelamento de transferência entre caixinhas reverte os dois lados sem apagar o histórico", async () => {
  const { db, contaA, contaB, caixaA, caixaB } = await prepararBanco();
  try {
    const criada = await transferirEntreCaixinhas(db, {
      caixinhaOrigemId: caixaA.id,
      caixinhaDestinoId: caixaB.id,
      valorCentavos: 4_000,
      dataMovimento: DATA,
      idempotencyKey: "t31-caixinhas-cancelar-01",
    });
    const antes = await totais(db, [contaA, contaB], [caixaA, caixaB]);
    await cancelarTransferenciaEntreCaixinhas(db, { registroId: criada.movimentoId });
    const depois = await totais(db, [contaA, contaB], [caixaA, caixaB]);
    const movimento = await db.movimentos.get(criada.movimentoId);

    assert.equal(depois.bancario, antes.bancario);
    assert.equal(depois.alocado, antes.alocado);
    assert.equal(depois.naoAlocado, antes.naoAlocado);
    assert.equal(await saldoCaixinha(db, caixaA), 30_000);
    assert.equal(await saldoCaixinha(db, caixaB), 10_000);
    assert.equal(movimento.status, "cancelado");
    assert.equal(await db.alocacoes.where("movimentoId").equals(criada.movimentoId).count(), 4);
    assert.equal(await db.movimentos.get(criada.movimentoId) !== undefined, true);
  } finally {
    await db.delete();
  }
});

test("retirada manual reduz o total alocado e aumenta o não alocado pelo mesmo valor", async () => {
  const { db, contaA, contaB, caixaA, caixaB } = await prepararBanco();
  try {
    const antes = await totais(db, [contaA, contaB], [caixaA, caixaB]);
    await retirarDaCaixinha(db, {
      caixinhaId: caixaA.id,
      valorCentavos: 5_000,
      dataMovimento: DATA,
      idempotencyKey: "t31-retirada-01",
    });
    const depois = await totais(db, [contaA, contaB], [caixaA, caixaB]);

    assert.equal(depois.bancario, antes.bancario);
    assert.equal(depois.alocado, antes.alocado - 5_000);
    assert.equal(depois.naoAlocado, antes.naoAlocado + 5_000);
    assert.equal(await saldoConta(db, contaA), 100_000);
    assert.equal(await saldoCaixinha(db, caixaA), 25_000);
  } finally {
    await db.delete();
  }
});
