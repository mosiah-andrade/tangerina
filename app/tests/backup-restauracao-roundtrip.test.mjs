import assert from "node:assert/strict";
import test from "node:test";

const criado = "2026-12-01T12:00:00.000Z";

function dadosFinanceirosDeTeste() {
  const data = {
    contas: [{
      id: "conta-principal",
      nome: "Conta principal",
      tipo: "bancaria",
      saldoInicialCentavos: 1_000_000,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
      createdAt: criado,
      updatedAt: criado,
    }],
    caixinhas: [{
      id: "caixinha-reserva",
      nome: "Reserva",
      saldoInicialCentavos: 0,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
      createdAt: criado,
      updatedAt: criado,
    }],
    movimentos: [{
      id: "movimento-salario",
      tipo: "receita",
      status: "confirmado",
      descricao: "Receita de teste",
      valorCentavos: 100_000,
      dataMovimento: "2026-12-10",
      idempotencyKey: "receita-teste-1",
      contaOrigemId: "conta-principal",
      createdAt: criado,
      updatedAt: criado,
    }],
    efeitosSaldo: [{
      id: "efeito-receita",
      movimentoId: "movimento-salario",
      tipoAlvo: "conta",
      alvoId: "conta-principal",
      valorCentavosAssinado: 100_000,
      estado: "ativo",
      createdAt: criado,
    }],
    alocacoes: [{
      id: "alocacao-reserva",
      movimentoId: "movimento-salario",
      caixinhaId: "caixinha-reserva",
      tipo: "credito_receita",
      valorCentavos: 100_000,
      createdAt: criado,
    }],
    regrasDistribuicao: [{
      id: "regra-reserva",
      nome: "Reserva",
      caixinhaId: "caixinha-reserva",
      ordem: 1,
      ativa: true,
      tipoCalculo: "valor_fixo",
      valorFixoCentavos: 100_000,
      createdAt: criado,
      updatedAt: criado,
    }],
    contasPagar: [{
      id: "conta-pagar-internet",
      descricao: "Internet",
      categoria: "Casa",
      valorCentavos: 12_990,
      dataVencimento: "2026-12-20",
      status: "pendente",
      chaveOcorrencia: "internet-2026-12",
      createdAt: criado,
      updatedAt: criado,
    }],
    metas: [{
      id: "meta-reserva",
      nome: "Fundo de emergência",
      valorAlvoCentavos: 500_000,
      modoProgresso: "saldo_atual",
      caixinhaId: "caixinha-reserva",
      ativa: true,
      createdAt: criado,
      updatedAt: criado,
    }],
    aportesMeta: [{
      id: "aporte-reserva",
      metaId: "meta-reserva",
      movimentoId: "movimento-salario",
      valorCentavos: 100_000,
      data: "2026-12-10",
    }],
    auditorias: [{
      id: "auditoria-conta",
      entidadeTipo: "contas",
      entidadeId: "conta-principal",
      acao: "criado",
      createdAt: criado,
    }],
    metadados: [{
      chave: "preferencias",
      valor: { tema: "claro", moeda: "BRL" },
    }],
  };
  return {
    format: "tangerina-backup",
    formatVersion: 1,
    app: "Tangerina Financeiro",
    schemaVersion: 5,
    exportedAt: criado,
    data,
  };
}

test("round-trip de backup preserva as 11 tabelas, os saldos e os vínculos após limpar o IndexedDB", async () => {
  await import("fake-indexeddb/auto");
  globalThis.window = { indexedDB: globalThis.indexedDB };

  const { getDatabase } = await import("../lib/persistence/database.ts");
  const { BACKUP_TABLES, gerarBackup } = await import("../lib/persistence/backup/exportar.ts");
  const { validarBackup, restaurarBackup } = await import("../lib/persistence/backup/importar.ts");
  const { obterSaldoAtualConta } = await import("../lib/persistence/contas/saldo.ts");
  const { calcularEvolucaoCaixinha } = await import("../lib/persistence/caixinhas/evolucao.ts");

  const db = getDatabase();
  await db.open();

  try {
    const origem = dadosFinanceirosDeTeste();
    for (const tabela of BACKUP_TABLES) {
      await db.table(tabela).bulkPut(origem.data[tabela]);
    }

    const backup = await gerarBackup();
    const contagensOriginais = Object.fromEntries(
      BACKUP_TABLES.map((tabela) => [tabela, backup.data[tabela].length]),
    );
    const saldoContaOriginal = await obterSaldoAtualConta(db, "conta-principal");
    const caixinhaOriginal = await db.caixinhas.get("caixinha-reserva");
    const evolucaoOriginal = calcularEvolucaoCaixinha(
      caixinhaOriginal,
      await db.alocacoes.toArray(),
      await db.movimentos.toArray(),
      "2026-12-01",
      "2026-12-31",
      await db.metas.get("meta-reserva"),
      await db.aportesMeta.toArray(),
    );

    assert.equal(saldoContaOriginal, 1_100_000);
    assert.equal(evolucaoOriginal.saldoFinalPeriodoCentavos, 100_000);

    // Simula perda/troca do ambiente local antes da recuperação.
    for (const tabela of BACKUP_TABLES) await db.table(tabela).clear();
    await db.contas.add({
      id: "conta-alheia",
      nome: "Dado que deve ser substituído",
      tipo: "bancaria",
      saldoInicialCentavos: 1,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
      createdAt: criado,
      updatedAt: criado,
    });

    const validacao = validarBackup(backup, db.verno);
    await restaurarBackup(validacao);

    for (const tabela of BACKUP_TABLES) {
      assert.equal(await db.table(tabela).count(), contagensOriginais[tabela], `contagem divergente em ${tabela}`);
      assert.deepEqual(
        await db.table(tabela).toArray(),
        backup.data[tabela],
        `conteúdo divergente em ${tabela}`,
      );
    }

    assert.equal(await db.contas.get("conta-alheia"), undefined);
    assert.equal(await obterSaldoAtualConta(db, "conta-principal"), saldoContaOriginal);

    const caixinhaRestaurada = await db.caixinhas.get("caixinha-reserva");
    const evolucaoRestaurada = calcularEvolucaoCaixinha(
      caixinhaRestaurada,
      await db.alocacoes.toArray(),
      await db.movimentos.toArray(),
      "2026-12-01",
      "2026-12-31",
      await db.metas.get("meta-reserva"),
      await db.aportesMeta.toArray(),
    );
    assert.equal(evolucaoRestaurada.saldoFinalPeriodoCentavos, evolucaoOriginal.saldoFinalPeriodoCentavos);
    assert.equal((await db.metas.get("meta-reserva")).caixinhaId, "caixinha-reserva");
    assert.equal((await db.aportesMeta.get("aporte-reserva")).metaId, "meta-reserva");
    assert.equal((await db.auditorias.get("auditoria-conta")).entidadeId, "conta-principal");
    assert.deepEqual((await db.metadados.get("preferencias")).valor, { tema: "claro", moeda: "BRL" });
  } finally {
    db.close();
    await db.delete();
    delete globalThis.window;
  }
});
