import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";

import { TangerinaDatabase } from "../lib/persistence/database.ts";
import { criarCaixinha } from "../lib/persistence/caixinhas/criar.ts";
import { transferirEntreCaixinhas } from "../lib/persistence/caixinhas/transferir.ts";
import { obterProgressoMeta } from "../lib/persistence/metas/progresso.ts";

async function prepararBanco() {
  const db = new TangerinaDatabase();
  await db.open();
  const origem = await criarCaixinha(db, {
    nome: "Reserva",
    saldoInicialCentavos: 10_000,
    dataSaldoInicial: "2026-11-30",
  });
  const destino = await criarCaixinha(db, {
    nome: "Viagem",
    saldoInicialCentavos: 2_000,
    dataSaldoInicial: "2026-11-30",
  });
  return { db, origem, destino };
}

function meta(id, modoProgresso, caixinhaId) {
  return {
    id,
    nome: "Meta de teste",
    valorAlvoCentavos: 20_000,
    modoProgresso,
    caixinhaId,
    ativa: true,
    createdAt: "2026-11-30T12:00:00.000Z",
    updatedAt: "2026-11-30T12:00:00.000Z",
  };
}

test("meta saldo_atual acompanha transferência recebida e enviada", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    const metaOrigem = meta("meta-origem", "saldo_atual", origem.id);
    const metaDestino = meta("meta-destino", "saldo_atual", destino.id);
    await db.metas.bulkAdd([metaOrigem, metaDestino]);

    assert.equal((await obterProgressoMeta(db, metaOrigem.id)).valorAtualCentavos, 10_000);
    assert.equal((await obterProgressoMeta(db, metaDestino.id)).valorAtualCentavos, 2_000);

    await transferirEntreCaixinhas(db, {
      caixinhaOrigemId: origem.id,
      caixinhaDestinoId: destino.id,
      valorCentavos: 3_000,
      dataMovimento: "2026-11-30",
      idempotencyKey: "meta-transferencia-1",
    });

    assert.equal((await obterProgressoMeta(db, metaOrigem.id)).valorAtualCentavos, 7_000);
    assert.equal((await obterProgressoMeta(db, metaDestino.id)).valorAtualCentavos, 5_000);
  } finally {
    await db.delete();
  }
});

test("meta aportes_acumulados não considera transferência entre caixinhas", async () => {
  const { db, origem, destino } = await prepararBanco();
  try {
    const metaAportes = meta("meta-aportes", "aportes_acumulados", destino.id);
    await db.metas.add(metaAportes);
    await db.aportesMeta.add({
      id: "aporte-1",
      metaId: metaAportes.id,
      valorCentavos: 1_500,
      data: "2026-11-29",
    });

    await transferirEntreCaixinhas(db, {
      caixinhaOrigemId: origem.id,
      caixinhaDestinoId: destino.id,
      valorCentavos: 3_000,
      dataMovimento: "2026-11-30",
      idempotencyKey: "meta-transferencia-2",
    });

    const progresso = await obterProgressoMeta(db, metaAportes.id);
    assert.equal(progresso.valorAtualCentavos, 1_500);
    assert.equal(progresso.percentualConcluido, 7.5);
    assert.equal(progresso.concluida, false);
  } finally {
    await db.delete();
  }
});

test("toda meta exige caixinha vinculada, inclusive no modo aportes", async () => {
  const { db } = await prepararBanco();
  try {
    const semCaixinha = meta("meta-sem-caixinha", "aportes_acumulados", undefined);
    delete semCaixinha.caixinhaId;
    await db.metas.add(semCaixinha);
    await assert.rejects(
      obterProgressoMeta(db, semCaixinha.id),
      /Toda meta precisa estar vinculada/,
    );
  } finally {
    await db.delete();
  }
});

test("criarMeta exige caixinha ativa e grava vínculo", async () => {
  const { db, destino } = await prepararBanco();
  try {
    const { criarMeta } = await import("../lib/persistence/metas/criar.ts");
    await assert.rejects(criarMeta(db, {
      nome: "Sem caixinha", valorAlvoCentavos: 5000, modoProgresso: "saldo_atual", caixinhaId: "",
    }), /precisa estar vinculada/);
    const criada = await criarMeta(db, {
      nome: "Férias", valorAlvoCentavos: 5000, modoProgresso: "saldo_atual", caixinhaId: destino.id,
    });
    assert.equal(criada.caixinhaId, destino.id);
    assert.equal((await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["metas", criada.id]).first())?.acao, "criado");
  } finally { await db.delete(); }
});

test("aporte acumulado registra histórico sem alterar saldo da caixinha", async () => {
  const { db, destino } = await prepararBanco();
  try {
    const { criarMeta } = await import("../lib/persistence/metas/criar.ts");
    const { registrarAporteMeta } = await import("../lib/persistence/metas/aportar.ts");
    const criada = await criarMeta(db, {
      nome: "Notebook", valorAlvoCentavos: 10000, modoProgresso: "aportes_acumulados", caixinhaId: destino.id,
    });
    await registrarAporteMeta(db, { metaId: criada.id, valorCentavos: 2500, data: "2026-12-01" });
    const progresso = await obterProgressoMeta(db, criada.id);
    assert.equal(progresso.valorAtualCentavos, 2500);
    const { calcularSaldoCaixinhaPorAlocacoes } = await import("../lib/persistence/caixinhas/saldo.ts");
    const alocacoes = await db.alocacoes.where("caixinhaId").equals(destino.id).toArray();
    assert.equal(calcularSaldoCaixinhaPorAlocacoes(destino, alocacoes), 2000);
  } finally { await db.delete(); }
});

test("progress above target is complete and retains the real accumulated amount", async () => {
  const { db, destino } = await prepararBanco();
  try {
    const { criarMeta } = await import("../lib/persistence/metas/criar.ts");
    const { registrarAporteMeta } = await import("../lib/persistence/metas/aportar.ts");
    const criada = await criarMeta(db, {
      nome: "Reserva de emergência", valorAlvoCentavos: 5000,
      modoProgresso: "aportes_acumulados", caixinhaId: destino.id,
    });
    await registrarAporteMeta(db, { metaId: criada.id, valorCentavos: 3000, data: "2026-12-01" });
    await registrarAporteMeta(db, { metaId: criada.id, valorCentavos: 3000, data: "2026-12-02" });
    const progresso = await obterProgressoMeta(db, criada.id);
    assert.equal(progresso.valorAtualCentavos, 6000);
    assert.equal(progresso.percentualConcluido, 120);
    assert.equal(progresso.concluida, true);
  } finally { await db.delete(); }
});

test("progress by current balance follows manual withdrawals from the linked caixinha", async () => {
  const { db, destino } = await prepararBanco();
  try {
    const { criarMeta } = await import("../lib/persistence/metas/criar.ts");
    const { retirarDaCaixinha } = await import("../lib/persistence/caixinhas/retirar.ts");
    const criada = await criarMeta(db, {
      nome: "Viagem", valorAlvoCentavos: 10000,
      modoProgresso: "saldo_atual", caixinhaId: destino.id,
    });
    await retirarDaCaixinha(db, {
      caixinhaId: destino.id, valorCentavos: 500, dataMovimento: "2026-12-01",
      idempotencyKey: "t37-retirada-meta",
    });
    const progresso = await obterProgressoMeta(db, criada.id);
    assert.equal(progresso.valorAtualCentavos, 1500);
    assert.equal(progresso.concluida, false);
  } finally { await db.delete(); }
});
