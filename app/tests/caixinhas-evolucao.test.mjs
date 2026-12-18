import test from "node:test";
import assert from "node:assert/strict";
import { calcularEvolucaoCaixinha } from "../lib/persistence/caixinhas/evolucao.ts";

const caixinha = {
  id: "cx-1", nome: "Reserva", saldoInicialCentavos: 10_000,
  dataSaldoInicial: "2026-01-01", ativa: true,
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
};

function movimento(id, dataMovimento, tipo = "receita", status = "confirmado") {
  return {
    id, createdAt: dataMovimento + "T12:00:00.000Z", updatedAt: dataMovimento + "T12:00:00.000Z",
    tipo, status, descricao: id, valorCentavos: 100, dataMovimento, idempotencyKey: id,
  };
}

function alocacao(id, movimentoId, tipo, valorCentavos, caixinhaId = caixinha.id) {
  return { id, movimentoId, caixinhaId, tipo, valorCentavos, createdAt: "2026-01-01T12:00:00.000Z" };
}

test("reconstrói saldo inicial do período e fluxos sem misturar transferências", () => {
  const movimentos = [
    movimento("anterior", "2025-12-20"),
    movimento("entrada", "2026-01-05"),
    movimento("saida", "2026-01-10", "despesa"),
    movimento("transf-in", "2026-01-12", "transferencia_caixinhas"),
    movimento("transf-out", "2026-02-02", "transferencia_caixinhas"),
    movimento("retirada", "2026-02-03", "retirada_caixinha"),
    movimento("ajuste", "2026-02-04", "ajuste_conciliacao"),
    movimento("rascunho", "2026-01-15", "receita", "rascunho"),
    movimento("cancelado", "2026-01-16", "receita", "cancelado"),
  ];
  const alocacoes = [
    alocacao("a0", "anterior", "credito_receita", 2_000),
    alocacao("a1", "entrada", "credito_receita", 3_000),
    alocacao("a2", "saida", "debito_despesa", 1_000),
    alocacao("a3", "transf-in", "transferencia_entrada", 500),
    alocacao("a4", "transf-out", "transferencia_saida", 200),
    alocacao("a5", "retirada", "retirada_manual", 300),
    alocacao("a6", "ajuste", "ajuste", 100),
    alocacao("a7", "rascunho", "credito_receita", 9_000),
    alocacao("a8", "cancelado", "credito_receita", 8_000),
    alocacao("a9", "entrada", "credito_receita", 7_000, "outra-caixinha"),
  ];

  const resultado = calcularEvolucaoCaixinha(caixinha, alocacoes, movimentos, "2026-01-01", "2026-02-28");
  assert.equal(resultado.saldoInicialPeriodoCentavos, 10_000);
  assert.equal(resultado.saldoFinalPeriodoCentavos, 12_100);
  assert.equal(resultado.entradasPeriodoCentavos, 3_000);
  assert.equal(resultado.saidasPeriodoCentavos, 1_300);
  assert.equal(resultado.transferenciasEntradasPeriodoCentavos, 500);
  assert.equal(resultado.transferenciasSaidasPeriodoCentavos, 200);
  assert.equal(resultado.variacaoPeriodoCentavos, 2_100);
  assert.equal(resultado.meses.length, 2);
  assert.equal(resultado.meses[0].saldoInicialCentavos, 10_000);
  assert.equal(resultado.meses[0].saldoFinalCentavos, 12_500);
  assert.equal(resultado.meses[1].saldoInicialCentavos, 12_500);
  assert.equal(resultado.meses[1].saldoFinalCentavos, 12_100);
});

test("mantém meses sem movimentação no histórico", () => {
  const resultado = calcularEvolucaoCaixinha(caixinha, [], [], "2026-01-01", "2026-03-31");
  assert.deepEqual(resultado.meses.map((mes) => mes.mes), ["2026-01", "2026-02", "2026-03"]);
  assert.ok(resultado.meses.every((mes) => mes.entradasCentavos === 0 && mes.saidasCentavos === 0));
  assert.equal(resultado.saldoFinalPeriodoCentavos, 10_000);
});

test("calcula progresso por saldo atual ou aportes acumulados até o fim do período", () => {
  const meta = {
    id: "meta-1", nome: "Reserva", valorAlvoCentavos: 20_000, modoProgresso: "saldo_atual",
    caixinhaId: caixinha.id, ativa: true, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const saldo = calcularEvolucaoCaixinha(caixinha, [], [], "2026-01-01", "2026-01-31", meta);
  assert.equal(saldo.meta.valorAtualCentavos, 10_000);
  assert.equal(saldo.meta.percentualConcluido, 50);
  const aportes = calcularEvolucaoCaixinha(caixinha, [], [], "2026-01-01", "2026-01-31",
    { ...meta, modoProgresso: "aportes_acumulados" },
    [
      { id: "ap1", metaId: meta.id, valorCentavos: 4_000, data: "2026-01-15" },
      { id: "ap2", metaId: meta.id, valorCentavos: 9_000, data: "2026-02-01" },
    ]);
  assert.equal(aportes.meta.valorAtualCentavos, 4_000);
  assert.equal(aportes.meta.percentualConcluido, 20);
});

test("ignora movimentos anteriores à data do saldo inicial da caixinha", () => {
  const movimentos = [movimento("antes", "2025-12-31")];
  const alocacoes = [alocacao("a", "antes", "credito_receita", 5_000)];
  const resultado = calcularEvolucaoCaixinha(caixinha, alocacoes, movimentos, "2026-01-01", "2026-01-31");
  assert.equal(resultado.saldoInicialPeriodoCentavos, 10_000);
  assert.equal(resultado.saldoFinalPeriodoCentavos, 10_000);
});

test("rejeita datas inválidas e período invertido", () => {
  assert.throws(() => calcularEvolucaoCaixinha(caixinha, [], [], "2026-02-30", "2026-03-01"), /data inicial é inválida/);
  assert.throws(() => calcularEvolucaoCaixinha(caixinha, [], [], "2026-03-01", "2026-02-28"), /não pode ser posterior/);
});
