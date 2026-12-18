import assert from "node:assert/strict";
import test from "node:test";

const data = (id, tipo, status, dataMovimento, valorCentavos) => ({
  id, tipo, status, dataMovimento, valorCentavos, descricao: id, idempotencyKey: id,
  createdAt: dataMovimento + "T12:00:00.000Z", updatedAt: dataMovimento + "T12:00:00.000Z",
});
const conta = (id, saldoInicialCentavos, dataSaldoInicial = "2026-01-01", ativa = true) => ({
  id, nome: id, tipo: "bancaria", saldoInicialCentavos, dataSaldoInicial, ativa,
  createdAt: dataSaldoInicial + "T00:00:00.000Z", updatedAt: dataSaldoInicial + "T00:00:00.000Z",
});
const efeito = (id, movimentoId, alvoId, valorCentavosAssinado, estado = "ativo") => ({
  id, movimentoId, tipoAlvo: "conta", alvoId, valorCentavosAssinado, estado,
  createdAt: "2026-01-01T12:00:00.000Z",
});

test("calcula comprometimento, poupança e relação entradas/saídas somente com fluxos confirmados", async () => {
  const { calcularIndicadoresSaudeFinanceira } = await import("../lib/persistence/saude-financeira/calcular.ts");
  const resultado = calcularIndicadoresSaudeFinanceira({
    contas: [], efeitosSaldo: [],
    movimentos: [
      data("r1", "receita", "confirmado", "2026-12-05", 100_000),
      data("d1", "despesa", "confirmado", "2026-12-10", 35_000),
      data("draft", "despesa", "rascunho", "2026-12-11", 90_000),
      data("transfer", "transferencia_contas", "confirmado", "2026-12-12", 80_000),
    ],
  }, "2026-12-01", "2026-12-31");
  assert.equal(resultado.receitasCentavos, 100_000);
  assert.equal(resultado.despesasCentavos, 35_000);
  assert.equal(resultado.resultadoCentavos, 65_000);
  assert.equal(resultado.comprometimentoRendaPercentual, 35);
  assert.equal(resultado.poupancaPercentual, 65);
  assert.equal(resultado.relacaoEntradasSaidas, 100_000 / 35_000);
});

test("não inventa percentuais quando não há renda ou despesas para a relação", async () => {
  const { calcularIndicadoresSaudeFinanceira } = await import("../lib/persistence/saude-financeira/calcular.ts");
  const resultado = calcularIndicadoresSaudeFinanceira({
    contas: [], efeitosSaldo: [],
    movimentos: [data("d1", "despesa", "confirmado", "2026-12-10", 1_000)],
  }, "2026-12-01", "2026-12-31");
  assert.equal(resultado.comprometimentoRendaPercentual, null);
  assert.equal(resultado.poupancaPercentual, null);
  assert.equal(resultado.relacaoEntradasSaidas, 0);
});

test("retorna relação entradas/saídas indisponível quando não existem despesas", async () => {
  const { calcularIndicadoresSaudeFinanceira } = await import("../lib/persistence/saude-financeira/calcular.ts");
  const resultado = calcularIndicadoresSaudeFinanceira({
    contas: [], efeitosSaldo: [],
    movimentos: [data("r1", "receita", "confirmado", "2026-12-10", 10_000)],
  }, "2026-12-01", "2026-12-31");
  assert.equal(resultado.comprometimentoRendaPercentual, 0);
  assert.equal(resultado.poupancaPercentual, 100);
  assert.equal(resultado.relacaoEntradasSaidas, null);
});

test("reconstrói patrimônio mensal sem somar caixinhas novamente e ignora efeitos não confirmados", async () => {
  const { calcularIndicadoresSaudeFinanceira } = await import("../lib/persistence/saude-financeira/calcular.ts");
  const movimentos = [
    data("r1", "receita", "confirmado", "2026-01-10", 20_000),
    data("d1", "despesa", "confirmado", "2026-02-10", 5_000),
    data("draft", "receita", "rascunho", "2026-03-10", 90_000),
    data("transfer", "transferencia_contas", "confirmado", "2026-03-15", 50_000),
  ];
  const resultado = calcularIndicadoresSaudeFinanceira({
    contas: [conta("c1", 100_000)],
    efeitosSaldo: [
      efeito("e1", "r1", "c1", 20_000),
      efeito("e2", "d1", "c1", -5_000),
      efeito("e3", "draft", "c1", 90_000),
    ],
    movimentos,
  }, "2026-03-01", "2026-03-31", "2026-01-01");
  assert.deepEqual(resultado.evolucaoPatrimonio, [
    { mes: "2026-01", patrimonioCentavos: 120_000 },
    { mes: "2026-02", patrimonioCentavos: 115_000 },
    { mes: "2026-03", patrimonioCentavos: 115_000 },
  ]);
});

test("respeita a data do saldo inicial e ignora contas arquivadas", async () => {
  const { calcularIndicadoresSaudeFinanceira } = await import("../lib/persistence/saude-financeira/calcular.ts");
  const resultado = calcularIndicadoresSaudeFinanceira({
    contas: [conta("ativa", 50_000, "2026-02-01"), conta("arquivada", 90_000, "2026-01-01", false)],
    efeitosSaldo: [],
    movimentos: [],
  }, "2026-01-01", "2026-03-31", "2026-01-01");
  assert.deepEqual(resultado.evolucaoPatrimonio, [
    { mes: "2026-01", patrimonioCentavos: 0 },
    { mes: "2026-02", patrimonioCentavos: 50_000 },
    { mes: "2026-03", patrimonioCentavos: 50_000 },
  ]);
});

test("rejeita datas inválidas e intervalos invertidos", async () => {
  const { calcularIndicadoresSaudeFinanceira } = await import("../lib/persistence/saude-financeira/calcular.ts");
  const dados = { contas: [], efeitosSaldo: [], movimentos: [] };
  assert.throws(() => calcularIndicadoresSaudeFinanceira(dados, "2026-02-30", "2026-03-01"));
  assert.throws(() => calcularIndicadoresSaudeFinanceira(dados, "2026-03-01", "2026-02-01"));
  assert.throws(() => calcularIndicadoresSaudeFinanceira(dados, "2026-01-01", "2026-03-01", "2026-04-01"));
});
