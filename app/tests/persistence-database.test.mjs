import assert from "node:assert/strict";
import test from "node:test";
import "fake-indexeddb/auto";

test("database opens, exposes all stores, and preserves data after reopening", async () => {
  globalThis.window = { indexedDB: globalThis.indexedDB };

  const { getDatabase } = await import("../lib/persistence/database.ts");
  const db = getDatabase();

  assert.equal(getDatabase(), db, "getDatabase returns the shared instance");

  await db.delete();
  await db.open();

  const expectedStores = [
    "contas",
    "caixinhas",
    "movimentos",
    "efeitosSaldo",
    "alocacoes",
    "regrasDistribuicao",
    "contasPagar",
    "metas",
    "aportesMeta",
    "auditorias",
    "metadados",
  ];

  assert.deepEqual(
    db.tables.map((table) => table.name).sort(),
    expectedStores.sort(),
  );

  const contaTeste = {
    id: "conta-teste",
    nome: "Conta de teste",
    tipo: "bancaria",
    saldoInicialCentavos: 0,
    dataSaldoInicial: "2026-11-03",
    ativa: true,
    createdAt: "2026-11-03T12:00:00.000Z",
    updatedAt: "2026-11-03T12:00:00.000Z",
  };

  await db.contas.add(contaTeste);

  db.close();
  await db.open();

  assert.deepEqual(await db.contas.get("conta-teste"), contaTeste);

  db.close();
  await db.delete();
  delete globalThis.window;
});

test("getDatabase rejects access outside the browser (SSR)", async () => {
  delete globalThis.window;

  const { getDatabase } = await import("../lib/persistence/database.ts");

  assert.throws(() => getDatabase(), /só pode ser acessada no navegador/);
});

test("getDatabase reports when IndexedDB is unavailable", async () => {
  globalThis.window = {};

  const { getDatabase } = await import("../lib/persistence/database.ts");

  assert.throws(() => getDatabase(), /não oferece suporte ao IndexedDB/);

  delete globalThis.window;
});

test("migrates legacy recurrence rules into the source payable account", async () => {
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const Dexie = (await import("dexie")).default;
  const legado = new Dexie("tangerina-financeiro");

  legado.version(3).stores({
    contas: "id,tipo,ativa",
    caixinhas: "id,ativa",
    movimentos:
      "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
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

  const regraId = "550e8400-e29b-41d4-a716-446655440010";
  const raizId = "550e8400-e29b-41d4-a716-446655440011";
  const filhaId = "550e8400-e29b-41d4-a716-446655440012";
  const auditoriaId = "550e8400-e29b-41d4-a716-446655440013";
  const agora = "2026-12-02T12:00:00.000Z";

  await legado.table("recorrencias").add({
    id: regraId,
    descricao: "Internet",
    categoria: "Serviços",
    valorCentavos: 12000,
    diaVencimento: 10,
    dataInicio: "2026-12-10",
    frequencia: "mensal",
    ativa: true,
    createdAt: agora,
    updatedAt: agora,
  });

  await legado.table("contasPagar").bulkAdd([
    {
      id: raizId,
      recorrenciaId: regraId,
      chaveOcorrencia: `recorrencia:${regraId}:2026-12-10`,
      descricao: "Internet",
      categoria: "Serviços",
      valorCentavos: 12000,
      dataVencimento: "2026-12-10",
      status: "pendente",
      createdAt: agora,
      updatedAt: agora,
    },
    {
      id: filhaId,
      recorrenciaId: regraId,
      chaveOcorrencia: `recorrencia:${regraId}:2027-01-10`,
      descricao: "Internet",
      categoria: "Serviços",
      valorCentavos: 12000,
      dataVencimento: "2027-01-10",
      status: "pendente",
      createdAt: agora,
      updatedAt: agora,
    },
  ]);

  await legado.table("auditorias").add({
    id: auditoriaId,
    createdAt: agora,
    entidadeTipo: "recorrencias",
    entidadeId: regraId,
    acao: "criado",
    depois: { descricao: "Internet" },
  });
  legado.close();

  const { TangerinaDatabase } = await import("../lib/persistence/database.ts");
  const db = new TangerinaDatabase();
  await db.open();

  try {
    const raiz = await db.contasPagar.get(raizId);
    const filha = await db.contasPagar.get(filhaId);
    const auditoria = await db.auditorias.get(auditoriaId);

    assert.deepEqual(raiz?.repeticao, {
      ativa: true,
      frequencia: "mensal",
    });
    assert.equal(raiz?.chaveOcorrencia, `manual:${raizId}`);
    assert.equal(filha?.contaOrigemRepeticaoId, raizId);
    assert.equal(filha?.chaveOcorrencia, `repeticao:${raizId}:2027-01-10`);
    assert.equal(auditoria?.entidadeTipo, "contasPagar");
    assert.equal(auditoria?.entidadeId, raizId);
    assert.equal(
      db.tables.some((table) => table.name === "recorrencias"),
      false,
    );
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("mantém bancos pessoais e empresariais independentes", async () => {
  const valores = new Map();
  globalThis.window = {
    indexedDB: globalThis.indexedDB,
    localStorage: {
      getItem: (chave) => valores.get(chave) ?? null,
      setItem: (chave, valor) => valores.set(chave, valor),
    },
  };

  const { getDatabase, setActiveContext } =
    await import("../lib/persistence/database.ts");
  const pessoal = getDatabase();
  await pessoal.open();
  await pessoal.contas.add({
    id: "registro-isolado",
    nome: "Conta pessoal",
    tipo: "bancaria",
    saldoInicialCentavos: 10000,
    dataSaldoInicial: "2026-12-21",
    ativa: true,
    createdAt: "2026-12-21T12:00:00.000Z",
    updatedAt: "2026-12-21T12:00:00.000Z",
  });

  setActiveContext("empresarial");
  const empresarial = getDatabase();
  await empresarial.open();

  assert.notEqual(empresarial.name, pessoal.name);
  assert.equal(empresarial.name, "tangerina-financeiro-empresarial");
  assert.equal(await empresarial.contas.get("registro-isolado"), undefined);

  await empresarial.contas.add({
    id: "registro-isolado",
    nome: "Conta empresarial",
    tipo: "bancaria",
    saldoInicialCentavos: 50000,
    dataSaldoInicial: "2026-12-21",
    ativa: true,
    createdAt: "2026-12-21T12:00:00.000Z",
    updatedAt: "2026-12-21T12:00:00.000Z",
  });

  assert.equal(
    (await pessoal.contas.get("registro-isolado"))?.nome,
    "Conta pessoal",
  );
  assert.equal(
    (await empresarial.contas.get("registro-isolado"))?.nome,
    "Conta empresarial",
  );

  pessoal.close();
  empresarial.close();
  await pessoal.delete();
  await empresarial.delete();
  delete globalThis.window;
});
