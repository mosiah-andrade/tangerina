import assert from "node:assert/strict";
import test from "node:test";

test("calcula o resumo financeiro do cenário de demonstração", async () => {
  const { criarDadosDemonstracao } =
    await import("../lib/persistence/demo/seed.ts");

  const { calcularResumoDashboard } =
    await import("../lib/persistence/dashboard/resumo.ts");

  const dados = criarDadosDemonstracao();

  const resumo = calcularResumoDashboard(dados);

  assert.deepEqual(resumo, {
    patrimonioCentavos: 1451000,
    saldoBancarioCentavos: 1451000,
    emCaixinhasCentavos: 751000,
    naoAlocadoCentavos: 700000,
    entradasPeriodoCentavos: 1895000,
    saidasPeriodoCentavos: 1144000,
  });
});


test("calcula saldo consolidado e não alocado sem dupla contagem das caixinhas", async () => {
  const { calcularResumoDashboard } =
    await import("../lib/persistence/dashboard/resumo.ts");

  const resumo = calcularResumoDashboard({
    contas: [
      {
        id: "conta-1",
        nome: "Principal",
        tipo: "bancaria",
        saldoInicialCentavos: 100_000,
        dataSaldoInicial: "2026-11-11",
        ativa: true,
        createdAt: "2026-11-11T00:00:00.000Z",
        updatedAt: "2026-11-11T00:00:00.000Z",
      },
      {
        id: "conta-2",
        nome: "Arquivada",
        tipo: "bancaria",
        saldoInicialCentavos: 50_000,
        dataSaldoInicial: "2026-11-11",
        ativa: false,
        createdAt: "2026-11-11T00:00:00.000Z",
        updatedAt: "2026-11-11T00:00:00.000Z",
      },
    ],
    caixinhas: [
      {
        id: "caixinha-1",
        nome: "Reserva",
        saldoInicialCentavos: 30_000,
        dataSaldoInicial: "2026-11-11",
        ativa: true,
        createdAt: "2026-11-11T00:00:00.000Z",
        updatedAt: "2026-11-11T00:00:00.000Z",
      },
      {
        id: "caixinha-2",
        nome: "Arquivada",
        saldoInicialCentavos: 10_000,
        dataSaldoInicial: "2026-11-11",
        ativa: false,
        createdAt: "2026-11-11T00:00:00.000Z",
        updatedAt: "2026-11-11T00:00:00.000Z",
      },
    ],
    efeitosSaldo: [
      {
        id: "efeito-1",
        movimentoId: "movimento-1",
        tipoAlvo: "conta",
        alvoId: "conta-1",
        valorCentavosAssinado: 5_000,
        estado: "ativo",
        createdAt: "2026-11-11T00:00:00.000Z",
      },
      {
        id: "efeito-2",
        movimentoId: "movimento-2",
        tipoAlvo: "conta",
        alvoId: "conta-1",
        valorCentavosAssinado: 9_999,
        estado: "revertido",
        createdAt: "2026-11-11T00:00:00.000Z",
      },
    ],
    alocacoes: [
      {
        id: "alocacao-1",
        movimentoId: "movimento-3",
        caixinhaId: "caixinha-1",
        tipo: "credito_receita",
        valorCentavos: 2_500,
        createdAt: "2026-11-11T00:00:00.000Z",
      },
      {
        id: "alocacao-2",
        movimentoId: "movimento-4",
        caixinhaId: "caixinha-1",
        tipo: "debito_despesa",
        valorCentavos: 500,
        createdAt: "2026-11-11T00:00:00.000Z",
      },
    ],
  });

  assert.deepEqual(resumo, {
    patrimonioCentavos: 105_000,
    saldoBancarioCentavos: 105_000,
    emCaixinhasCentavos: 32_000,
    naoAlocadoCentavos: 73_000,
    entradasPeriodoCentavos: 0,
    saidasPeriodoCentavos: 0,
  });
});


test("soma somente receitas e despesas confirmadas dentro do período", async () => {
  const { calcularResumoDashboard } = await import("../lib/persistence/dashboard/resumo.ts");
  const movimento = (id, tipo, status, dataMovimento, valorCentavos) => ({
    id, tipo, status, descricao: id, valorCentavos, dataMovimento, idempotencyKey: id,
    createdAt: dataMovimento + "T12:00:00.000Z", updatedAt: dataMovimento + "T12:00:00.000Z",
  });
  const resumo = calcularResumoDashboard({
    contas: [], caixinhas: [], efeitosSaldo: [], alocacoes: [],
    dataInicio: "2026-12-01", dataFim: "2026-12-31",
    movimentos: [
      movimento("receita", "receita", "confirmado", "2026-12-10", 10000),
      movimento("despesa", "despesa", "confirmado", "2026-12-20", 2500),
      movimento("fora", "receita", "confirmado", "2026-11-30", 90000),
      movimento("rascunho", "receita", "rascunho", "2026-12-12", 80000),
      movimento("transferencia", "transferencia_contas", "confirmado", "2026-12-15", 70000),
    ],
  });
  assert.equal(resumo.entradasPeriodoCentavos, 10000);
  assert.equal(resumo.saidasPeriodoCentavos, 2500);
});
