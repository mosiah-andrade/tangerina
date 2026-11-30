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

test("meta saldo_atual exige caixinha vinculada existente", async () => {
  const { db } = await prepararBanco();
  try {
    const semCaixinha = meta("meta-sem-caixinha", "saldo_atual", undefined);
    delete semCaixinha.caixinhaId;
    await db.metas.add(semCaixinha);
    await assert.rejects(
      obterProgressoMeta(db, semCaixinha.id),
      /precisa estar vinculada/,
    );
  } finally {
    await db.delete();
  }
});
