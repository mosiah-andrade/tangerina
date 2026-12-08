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
  descricao: "Conta de energia",
  categoria: "Moradia",
  valorCentavos: 18_590,
  dataVencimento: "2026-12-10",
};

test("creates a pending payable account and its audit without financial effects", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const conta = await criarContaPagar(db, dados);
    assert.equal(conta.status, "pendente");
    assert.equal(conta.descricao, dados.descricao);
    assert.equal(conta.categoria, dados.categoria);
    assert.equal(conta.valorCentavos, 18_590);
    assert.equal(conta.dataVencimento, dados.dataVencimento);
    assert.match(conta.chaveOcorrencia, new RegExp(`^manual:${conta.id}$`));
    assert.equal(await db.contasPagar.count(), 1);
    assert.equal(await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["contasPagar", conta.id]).count(), 1);
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("rejects a payable account without category", async () => {
  const { validarContaPagar } = await import("../lib/persistence/validation/validators.ts");
  const registro = {
    id: "550e8400-e29b-41d4-a716-446655440007",
    chaveOcorrencia: "manual:550e8400-e29b-41d4-a716-446655440007",
    descricao: "Conta de energia",
    valorCentavos: 18590,
    dataVencimento: "2026-12-10",
    status: "pendente",
    createdAt: "2026-12-02T12:00:00.000Z",
    updatedAt: "2026-12-02T12:00:00.000Z",
  };
  assert.equal(validarContaPagar(registro).valido, false);
});

test("rejects invalid payable account data without partial writes", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    await assert.rejects(() => criarContaPagar(db, { ...dados, valorCentavos: 0 }));
    assert.equal(await db.contasPagar.count(), 0);
    assert.equal(await db.auditorias.count(), 0);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("edits a pending payable account and records before and after snapshots", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { editarContaPagar } = await import("../lib/persistence/contas-pagar/editar.ts");
    const criada = await criarContaPagar(db, dados);
    const editada = await editarContaPagar(db, criada.id, {
      ...dados,
      descricao: "Energia elétrica",
      valorCentavos: 20_000,
      dataVencimento: "2026-12-12",
    });
    assert.equal(editada?.descricao, "Energia elétrica");
    assert.equal(editada?.valorCentavos, 20_000);
    assert.equal(editada?.createdAt, criada.createdAt);
    const auditorias = await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["contasPagar", criada.id]).toArray();
    assert.equal(auditorias.length, 2);
    const auditoriaEdicao = auditorias.find((auditoria) => auditoria.acao === "editado");
    assert.ok(auditoriaEdicao, "a edição deve gerar uma auditoria própria");
    assert.equal(auditoriaEdicao.antes.valorCentavos, dados.valorCentavos);
    assert.equal(auditoriaEdicao.depois.valorCentavos, 20_000);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("does not edit a missing or non-pending payable account", async () => {
  const db = await prepararBanco();
  try {
    const { editarContaPagar } = await import("../lib/persistence/contas-pagar/editar.ts");
    assert.equal(await editarContaPagar(db, crypto.randomUUID(), dados), undefined);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("cancels a pending payable account without creating a movement", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { cancelarContaPagar } = await import("../lib/persistence/contas-pagar/cancelar.ts");
    const criada = await criarContaPagar(db, dados);
    const cancelada = await cancelarContaPagar(db, criada.id);
    assert.equal(cancelada?.status, "cancelada");
    assert.equal((await db.contasPagar.get(criada.id))?.status, "cancelada");
    const auditorias = await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["contasPagar", criada.id]).toArray();
    auditorias.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    assert.equal(auditorias.at(-1)?.acao, "cancelado");
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await cancelarContaPagar(db, criada.id), undefined);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("lists payable accounts ordered by due date", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { listarContasPagar } = await import("../lib/persistence/contas-pagar/listar.ts");
    await criarContaPagar(db, { ...dados, dataVencimento: "2026-12-20" });
    await criarContaPagar(db, { ...dados, descricao: "Internet", dataVencimento: "2026-12-05" });
    const lista = await listarContasPagar(db);
    assert.deepEqual(lista.map((item) => item.dataVencimento), ["2026-12-05", "2026-12-20"]);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("migrates existing payable accounts without category to Outros", async () => {
  const Dexie = (await import("dexie")).default;
  await Dexie.delete("tangerina-financeiro");
  const legado = new Dexie("tangerina-financeiro");
  legado.version(1).stores({
    contas: "id,tipo,ativa",
    caixinhas: "id,ativa",
    movimentos: "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
    efeitosSaldo: "id,movimentoId,[tipoAlvo+alvoId],alvoId",
    alocacoes: "id,movimentoId,caixinhaId,regraDistribuicaoId",
    regrasDistribuicao: "id,caixinhaId,[caixinhaId+ordem],ativa",
    recorrencias: "id,ativa,contaId",
    contasPagar: "id,recorrenciaId,dataVencimento,status,&chaveOcorrencia",
    metas: "id,caixinhaId,ativa",
    aportesMeta: "id,metaId,movimentoId,data",
    auditorias: "id,[entidadeTipo+entidadeId],createdAt",
    metadados: "chave",
  });
  await legado.open();
  const antiga = {
    id: "550e8400-e29b-41d4-a716-446655440099",
    chaveOcorrencia: "legacy-2026-11",
    descricao: "Conta antiga",
    valorCentavos: 9000,
    dataVencimento: "2026-11-10",
    status: "pendente",
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
  };
  await legado.table("contasPagar").add(antiga);
  legado.close();

  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { getDatabase } = await import("../lib/persistence/database.ts");
  const db = getDatabase();
  try {
    await db.open();
    const migrada = await db.contasPagar.get(antiga.id);
    assert.equal(migrada?.categoria, "Outros");
    assert.equal(migrada?.valorCentavos, antiga.valorCentavos);
    assert.equal(migrada?.status, antiga.status);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});


test("confirms payable payment atomically with expense, balance effect and audit", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { confirmarDespesa } = await import("../lib/persistence/despesas/confirmar-despesa.ts");
    const agora = new Date().toISOString();
    const conta = {
      id: crypto.randomUUID(), nome: "Conta principal", tipo: "bancaria",
      saldoInicialCentavos: 50_000, dataSaldoInicial: "2026-12-01", ativa: true,
      createdAt: agora, updatedAt: agora,
    };
    await db.contas.add(conta);
    const compromisso = await criarContaPagar(db, dados);
    const input = {
      descricao: compromisso.descricao, categoria: compromisso.categoria,
      valorCentavos: compromisso.valorCentavos, dataMovimento: "2026-12-07",
      contaOrigemId: conta.id, idempotencyKey: crypto.randomUUID(),
      contaPagarId: compromisso.id,
    };
    const resultado = await confirmarDespesa(db, input);
    const atualizado = await db.contasPagar.get(compromisso.id);
    const movimento = await db.movimentos.get(resultado.movimentoId);
    const efeito = await db.efeitosSaldo.where("movimentoId").equals(resultado.movimentoId).first();
    const auditorias = await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["contasPagar", compromisso.id]).toArray();
    assert.equal(atualizado?.status, "paga");
    assert.equal(atualizado?.movimentoPagamentoId, resultado.movimentoId);
    assert.equal(movimento?.tipo, "despesa");
    assert.equal(movimento?.valorCentavos, dados.valorCentavos);
    assert.equal(efeito?.valorCentavosAssinado, -dados.valorCentavos);
    const auditoriaPagamento = auditorias.find((item) => item.acao === "editado");
    assert.equal(auditoriaPagamento?.depois.status, "paga");
    assert.equal(await db.movimentos.count(), 1);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("does not charge twice or allow a second payment for an already paid payable", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { confirmarDespesa } = await import("../lib/persistence/despesas/confirmar-despesa.ts");
    const agora = new Date().toISOString();
    const conta = { id: crypto.randomUUID(), nome: "Conta", tipo: "bancaria", saldoInicialCentavos: 50_000, dataSaldoInicial: "2026-12-01", ativa: true, createdAt: agora, updatedAt: agora };
    await db.contas.add(conta);
    const compromisso = await criarContaPagar(db, dados);
    const input = { descricao: dados.descricao, categoria: dados.categoria, valorCentavos: dados.valorCentavos, dataMovimento: "2026-12-07", contaOrigemId: conta.id, idempotencyKey: crypto.randomUUID(), contaPagarId: compromisso.id };
    const primeiro = await confirmarDespesa(db, input);
    const repetido = await confirmarDespesa(db, input);
    assert.equal(repetido.movimentoId, primeiro.movimentoId);
    await assert.rejects(() => confirmarDespesa(db, { ...input, idempotencyKey: crypto.randomUUID() }), /já foi paga ou cancelada/);
    assert.equal(await db.movimentos.count(), 1);
    assert.equal(await db.efeitosSaldo.count(), 1);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});

test("keeps payable pending when payment fails for insufficient account balance", async () => {
  const db = await prepararBanco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { confirmarDespesa } = await import("../lib/persistence/despesas/confirmar-despesa.ts");
    const agora = new Date().toISOString();
    const conta = { id: crypto.randomUUID(), nome: "Conta", tipo: "bancaria", saldoInicialCentavos: 100, dataSaldoInicial: "2026-12-01", ativa: true, createdAt: agora, updatedAt: agora };
    await db.contas.add(conta);
    const compromisso = await criarContaPagar(db, dados);
    await assert.rejects(() => confirmarDespesa(db, {
      descricao: dados.descricao, categoria: dados.categoria, valorCentavos: dados.valorCentavos,
      dataMovimento: "2026-12-07", contaOrigemId: conta.id, idempotencyKey: crypto.randomUUID(), contaPagarId: compromisso.id,
    }), /Saldo insuficiente/);
    assert.equal((await db.contasPagar.get(compromisso.id))?.status, "pendente");
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
  } finally {
    db.close(); await db.delete(); delete globalThis.window;
  }
});
