import assert from "node:assert/strict";
import test from "node:test";
import "fake-indexeddb/auto";

async function banco() {
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { getDatabase } = await import("../lib/persistence/database.ts");
  const db = getDatabase(); await db.delete(); await db.open(); return db;
}
const referencia = "2026-12-02";
const base = {
  descricao: "Aluguel", categoria: "Moradia", valorCentavos: 180000,
  dataVencimento: "2026-12-31",
};

test("repetition is stored on the payable account and creates independent future payables", async () => {
  const db = await banco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { sincronizarContasComRepeticao } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const origem = await criarContaPagar(db, { ...base, repeticao: { ativa: true, frequencia: "mensal" } });
    assert.equal(origem.repeticao?.ativa, true);
    const futuras = await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).toArray();
    assert.ok(futuras.length > 0); // a criação já sincroniza as próximas ocorrências.
    await sincronizarContasComRepeticao(db, referencia);
    const contas = await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).toArray();
    assert.deepEqual(contas.map(c => c.dataVencimento).sort(), [
      "2027-01-31","2027-02-28","2027-03-31","2027-04-30","2027-05-31",
      "2027-06-30","2027-07-31","2027-08-31","2027-09-30","2027-10-31",
      "2027-11-30",
    ]);
    assert.ok(contas.every(c => c.status === "pendente"));
    assert.equal(await db.movimentos.count(), 0);
    assert.equal(await db.efeitosSaldo.count(), 0);
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});

test("synchronization is idempotent and rolling horizon adds only new dates", async () => {
  const db = await banco();
  try {
    const { sincronizarContasComRepeticao } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const origem = await db.contasPagar.add({
      id: crypto.randomUUID(), chaveOcorrencia: "root", ...base,
      status: "pendente", repeticao: { ativa: true, frequencia: "mensal" },
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }).then(id => db.contasPagar.get(id));
    assert.ok(origem);
    assert.equal(await sincronizarContasComRepeticao(db, referencia), 11);
    assert.equal(await sincronizarContasComRepeticao(db, referencia), 0);
    assert.equal(await sincronizarContasComRepeticao(db, "2027-01-02"), 1);
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});

test("weekly, annual and custom repetitions use the source account date", async () => {
  const db = await banco();
  try {
    const { sincronizarContasComRepeticao } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const agora = new Date().toISOString();
    const configs = [
      { id: crypto.randomUUID(), dataVencimento: "2026-12-10", repeticao: { ativa: true, frequencia: "semanal" } },
      { id: crypto.randomUUID(), dataVencimento: "2026-12-02", repeticao: { ativa: true, frequencia: "anual" } },
      { id: crypto.randomUUID(), dataVencimento: "2026-12-02", repeticao: { ativa: true, frequencia: "personalizada", intervaloPersonalizado: 2, unidadePersonalizada: "semanas" } },
    ];
    for (const x of configs) await db.contasPagar.add({
      id:x.id,chaveOcorrencia:`root:${x.id}`,descricao:"Teste",categoria:"Outros",valorCentavos:1000,
      dataVencimento:x.dataVencimento,status:"pendente",repeticao:x.repeticao,createdAt:agora,updatedAt:agora,
    });
    await sincronizarContasComRepeticao(db, referencia);
    const weekly = await db.contasPagar.where("contaOrigemRepeticaoId").equals(configs[0].id).toArray();
    const annual = await db.contasPagar.where("contaOrigemRepeticaoId").equals(configs[1].id).toArray();
    const custom = await db.contasPagar.where("contaOrigemRepeticaoId").equals(configs[2].id).toArray();
    assert.ok(weekly.some(c => c.dataVencimento === "2026-12-17"));
    assert.ok(annual.some(c => c.dataVencimento === "2027-12-02"));
    assert.ok(custom.some(c => c.dataVencimento === "2026-12-16"));
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});

test("ending or disabling repetition cancels future pending occurrences but preserves paid records", async () => {
  const db = await banco();
  try {
    const { sincronizarContasComRepeticao, atualizarRepeticaoContaPagar } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const agora = new Date().toISOString();
    const origem = { id:crypto.randomUUID(),chaveOcorrencia:"root",...base,status:"pendente",
      repeticao:{ativa:true,frequencia:"mensal"},createdAt:agora,updatedAt:agora };
    await db.contasPagar.add(origem);
    await sincronizarContasComRepeticao(db, referencia);
    const futuras = await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).toArray();
    await db.contasPagar.update(futuras[0].id,{status:"paga"});
    await atualizarRepeticaoContaPagar(db,origem,{ativa:false,frequencia:"mensal"},referencia);
    assert.equal((await db.contasPagar.get(futuras[0].id))?.status,"paga");
    assert.ok((await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).toArray())
      .filter(c=>c.dataVencimento>referencia && c.status!=="paga").every(c=>c.status==="cancelada"));
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});


test("editing the source account reconciles future dates and preserves paid occurrences", async () => {
  const db = await banco();
  try {
    const { criarContaPagar } = await import("../lib/persistence/contas-pagar/criar.ts");
    const { editarContaPagar } = await import("../lib/persistence/contas-pagar/editar.ts");
    const origem = await criarContaPagar(db, {
      ...base,
      repeticao: { ativa: true, frequencia: "mensal" },
    });
    const paga = await db.contasPagar
      .where("contaOrigemRepeticaoId")
      .equals(origem.id)
      .and((conta) => conta.dataVencimento === "2027-01-31")
      .first();
    assert.ok(paga);
    await db.contasPagar.update(paga.id, { status: "paga" });

    await editarContaPagar(db, origem.id, {
      descricao: "Aluguel reajustado",
      categoria: "Moradia",
      valorCentavos: 190000,
      dataVencimento: "2026-12-15",
      repeticao: { ativa: true, frequencia: "semanal" },
    });

    assert.equal((await db.contasPagar.get(paga.id))?.status, "paga");
    const antiga = await db.contasPagar
      .where("contaOrigemRepeticaoId")
      .equals(origem.id)
      .and((conta) => conta.dataVencimento === "2027-02-28")
      .first();
    assert.equal(antiga?.status, "cancelada");

    const nova = await db.contasPagar
      .where("contaOrigemRepeticaoId")
      .equals(origem.id)
      .and((conta) => conta.dataVencimento === "2026-12-22")
      .first();
    assert.equal(nova?.descricao, "Aluguel reajustado");
    assert.equal(nova?.valorCentavos, 190000);
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});

test("monthly repetition keeps day 29, 30 and 31 anchored across short months", async () => {
  const db = await banco();
  try {
    const { sincronizarContasComRepeticao } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const agora = new Date().toISOString();
    const dias = [29, 30, 31];
    const origens = [];
    for (const dia of dias) {
      const id = crypto.randomUUID();
      const dataVencimento = `2027-01-${dia}`;
      await db.contasPagar.add({
        id, chaveOcorrencia: `root:${id}`, ...base, dataVencimento,
        status: "pendente", repeticao: { ativa: true, frequencia: "mensal" },
        createdAt: agora, updatedAt: agora,
      });
      origens.push({ id, dia });
    }
    await sincronizarContasComRepeticao(db, "2027-01-01");
    for (const origem of origens) {
      const datas = (await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).toArray())
        .map(conta => conta.dataVencimento);
      assert.ok(datas.includes("2027-02-28"), `dia ${origem.dia} deve ajustar fevereiro ao último dia do mês`);
      assert.ok(datas.includes(`2027-03-${origem.dia}`), `dia ${origem.dia} deve voltar ao dia original em março`);
    }
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});

test("annual repetition preserves February 29 in the next leap year", async () => {
  const db = await banco();
  try {
    const { sincronizarContasComRepeticao } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const agora = new Date().toISOString();
    const id = crypto.randomUUID();
    await db.contasPagar.add({
      id, chaveOcorrencia: `root:${id}`, ...base, dataVencimento: "2024-02-29",
      status: "pendente", repeticao: { ativa: true, frequencia: "anual" },
      createdAt: agora, updatedAt: agora,
    });
    await sincronizarContasComRepeticao(db, "2027-03-01");
    const ocorrencias = await db.contasPagar.where("contaOrigemRepeticaoId").equals(id).toArray();
    assert.ok(ocorrencias.some(conta => conta.dataVencimento === "2028-02-29"));
    assert.ok(ocorrencias.some(conta => conta.dataVencimento === "2029-02-28") === false,
      "o horizonte de sincronização não deve gerar datas além de 12 meses");
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});

test("repetition end date is inclusive and prevents occurrences after it", async () => {
  const db = await banco();
  try {
    const { sincronizarContasComRepeticao } = await import("../lib/persistence/contas-pagar/repeticao.ts");
    const agora = new Date().toISOString();
    const id = crypto.randomUUID();
    await db.contasPagar.add({
      id, chaveOcorrencia: `root:${id}`, ...base, dataVencimento: "2027-01-15",
      status: "pendente",
      repeticao: { ativa: true, frequencia: "mensal", dataFim: "2027-03-15" },
      createdAt: agora, updatedAt: agora,
    });
    await sincronizarContasComRepeticao(db, "2027-01-01");
    const datas = (await db.contasPagar.where("contaOrigemRepeticaoId").equals(id).toArray())
      .map(conta => conta.dataVencimento).sort();
    assert.deepEqual(datas, ["2027-02-15", "2027-03-15"]);
  } finally { db.close(); await db.delete(); delete globalThis.window; }
});
