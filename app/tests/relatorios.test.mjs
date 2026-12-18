import assert from "node:assert/strict";
import test from "node:test";

test("relatórios consideram somente movimentos confirmados no período e não duplicam alocações", async () => {
  const { calcularRelatorioFinanceiro } = await import("../lib/persistence/relatorios/calcular.ts");
  const movimento = (id,tipo,status,dataMovimento,valorCentavos,categoria) => ({
    id,tipo,status,dataMovimento,valorCentavos,categoria,descricao:id,idempotencyKey:id,
    createdAt:dataMovimento+"T12:00:00.000Z",updatedAt:dataMovimento+"T12:00:00.000Z",
  });
  const dados = {
    movimentos:[
      movimento("r1","receita","confirmado","2026-12-05",10000),
      movimento("d1","despesa","confirmado","2026-12-10",2500,"Moradia"),
      movimento("d2","despesa","confirmado","2026-12-11",1500,"Moradia"),
      movimento("rascunho","despesa","rascunho","2026-12-12",9000,"Moradia"),
      movimento("fora","despesa","confirmado","2026-11-30",7000,"Transporte"),
      movimento("transf","transferencia_caixinhas","confirmado","2026-12-13",5000),
    ],
    caixinhas:[{id:"c1",nome:"Reserva",saldoInicialCentavos:0,dataSaldoInicial:"2026-01-01",ativa:true,createdAt:"2026-01-01T00:00:00.000Z",updatedAt:"2026-01-01T00:00:00.000Z"}],
    alocacoes:[
      {id:"a1",movimentoId:"r1",caixinhaId:"c1",tipo:"credito_receita",valorCentavos:4000,createdAt:"2026-12-05T12:00:00.000Z"},
      {id:"a2",movimentoId:"d1",caixinhaId:"c1",tipo:"debito_despesa",valorCentavos:1000,createdAt:"2026-12-10T12:00:00.000Z"},
      {id:"a3",movimentoId:"rascunho",caixinhaId:"c1",tipo:"debito_despesa",valorCentavos:9000,createdAt:"2026-12-12T12:00:00.000Z"},
      {id:"a4",movimentoId:"fora",caixinhaId:"c1",tipo:"debito_despesa",valorCentavos:7000,createdAt:"2026-12-12T12:00:00.000Z"},
    ],
  };
  const resultado = calcularRelatorioFinanceiro(dados,"2026-12-01","2026-12-31");
  assert.equal(resultado.receitasCentavos,10000);
  assert.equal(resultado.despesasCentavos,4000);
  assert.equal(resultado.resultadoCentavos,6000);
  assert.equal(resultado.quantidadeMovimentos,4);
  assert.deepEqual(resultado.porCategoria,[{nome:"Moradia",valorCentavos:4000}]);
  assert.deepEqual(resultado.porCaixinha,[{id:"c1",nome:"Reserva",entradasCentavos:4000,saidasCentavos:1000}]);
});


test("comparação de despesas calcula período anterior equivalente e variações por categoria", async () => {
  const { calcularComparacaoDespesas } = await import("../lib/persistence/relatorios/calcular.ts");
  const movimento = (id, dataMovimento, valorCentavos, categoria, tipo = "despesa", status = "confirmado") => ({
    id, tipo, status, dataMovimento, valorCentavos, categoria, descricao: id, idempotencyKey: id,
    createdAt: dataMovimento + "T12:00:00.000Z", updatedAt: dataMovimento + "T12:00:00.000Z",
  });
  const dados = { alocacoes: [], caixinhas: [], movimentos: [
    movimento("old-home", "2026-11-01", 10000, "Moradia"),
    movimento("old-food", "2026-11-02", 5000, "Alimentação"),
    movimento("new-home", "2026-12-01", 12000, "Moradia"),
    movimento("new-transport", "2026-12-02", 3000, "Transporte"),
    movimento("draft", "2026-12-03", 90000, "Moradia", "despesa", "rascunho"),
    movimento("transfer", "2026-12-04", 80000, undefined, "transferencia_caixinhas"),
  ] };
  const result = calcularComparacaoDespesas(dados, "2026-12-01", "2026-12-02");
  assert.deepEqual(result.periodoAnterior, { inicio: "2026-11-29", fim: "2026-11-30" });
  // O período anterior tem exatamente dois dias; despesas fora dele não entram.
  assert.equal(result.atualCentavos, 15000);
  assert.equal(result.anteriorCentavos, 0);
  assert.equal(result.variacaoPercentual, null);
  assert.equal(result.tendencia, "sem_base");
  assert.deepEqual(result.porCategoria.map(c => c.nome), ["Moradia", "Transporte"]);
});

test("comparação identifica aumentos, reduções, estabilidade e categorias novas", async () => {
  const { calcularComparacaoDespesas } = await import("../lib/persistence/relatorios/calcular.ts");
  const movimento = (id, dataMovimento, valorCentavos, categoria) => ({
    id, tipo: "despesa", status: "confirmado", dataMovimento, valorCentavos, categoria,
    descricao: id, idempotencyKey: id, createdAt: dataMovimento, updatedAt: dataMovimento,
  });
  const dados = { alocacoes: [], caixinhas: [], movimentos: [
    movimento("a1", "2026-11-30", 10000, "Aumento"),
    movimento("r1", "2026-11-30", 10000, "Redução"),
    movimento("s1", "2026-11-30", 5000, "Estável"),
    movimento("a2", "2026-12-01", 15000, "Aumento"),
    movimento("r2", "2026-12-01", 5000, "Redução"),
    movimento("s2", "2026-12-01", 5000, "Estável"),
    movimento("n1", "2026-12-01", 2000, "Nova"),
  ] };
  const result = calcularComparacaoDespesas(dados, "2026-12-01", "2026-12-01");
  const categorias = Object.fromEntries(result.porCategoria.map(c => [c.nome, c]));
  assert.equal(categorias.Aumento.variacaoCentavos, 5000);
  assert.equal(categorias.Aumento.variacaoPercentual, 50);
  assert.equal(categorias.Aumento.tendencia, "aumento");
  assert.equal(categorias.Redução.variacaoCentavos, -5000);
  assert.equal(categorias.Redução.variacaoPercentual, -50);
  assert.equal(categorias.Redução.tendencia, "reducao");
  assert.equal(categorias.Estável.tendencia, "estavel");
  assert.equal(categorias.Nova.anteriorCentavos, 0);
  assert.equal(categorias.Nova.variacaoPercentual, null);
  assert.equal(categorias.Nova.tendencia, "sem_base");
});

test("comparação de períodos vazios e bases zeradas não divide por zero", async () => {
  const { calcularComparacaoDespesas } = await import("../lib/persistence/relatorios/calcular.ts");
  const result = calcularComparacaoDespesas({ movimentos: [], alocacoes: [], caixinhas: [] }, "2026-12-01", "2026-12-31");
  assert.equal(result.atualCentavos, 0);
  assert.equal(result.anteriorCentavos, 0);
  assert.equal(result.variacaoCentavos, 0);
  assert.equal(result.variacaoPercentual, null);
  assert.equal(result.tendencia, "sem_base");
  assert.deepEqual(result.porCategoria, []);
});

test("maiores despesas lista apenas despesas confirmadas e respeita limite", async () => {
  const { calcularMaioresDespesas } = await import("../lib/persistence/relatorios/calcular.ts");
  const movimento = (id, tipo, status, valorCentavos) => ({
    id, tipo, status, dataMovimento: "2026-12-10", valorCentavos, categoria: "Geral",
    descricao: id, idempotencyKey: id, createdAt: "2026-12-10", updatedAt: "2026-12-10",
  });
  const dados = { movimentos: [
    movimento("menor", "despesa", "confirmado", 1000),
    movimento("maior", "despesa", "confirmado", 9000),
    movimento("medio", "despesa", "confirmado", 5000),
    movimento("rascunho", "despesa", "rascunho", 99000),
    movimento("receita", "receita", "confirmado", 80000),
  ] };
  assert.deepEqual(calcularMaioresDespesas(dados, "2026-12-01", "2026-12-31", 2).map(item => item.id), ["maior", "medio"]);
  assert.deepEqual(calcularMaioresDespesas(dados, "2026-12-01", "2026-12-31", 0), []);
});

test("histórico mensal agrega receitas e despesas e inclui meses sem movimentação", async () => {
  const { calcularHistoricoMensal } = await import("../lib/persistence/relatorios/calcular.ts");
  const movimento = (id, tipo, dataMovimento, valorCentavos, status = "confirmado") => ({
    id, tipo, status, dataMovimento, valorCentavos, descricao: id, idempotencyKey: id,
    createdAt: dataMovimento, updatedAt: dataMovimento,
  });
  const dados = { movimentos: [
    movimento("r1", "receita", "2026-01-05", 20000),
    movimento("d1", "despesa", "2026-01-10", 5000),
    movimento("d2", "despesa", "2026-03-15", 3000),
    movimento("draft", "despesa", "2026-02-10", 90000, "rascunho"),
    movimento("transfer", "transferencia_contas", "2026-03-20", 70000),
  ] };
  const result = calcularHistoricoMensal(dados, "2026-01-01", "2026-03-31");
  assert.deepEqual(result, [
    { mes: "2026-01", receitasCentavos: 20000, despesasCentavos: 5000, resultadoCentavos: 15000, quantidadeMovimentos: 2 },
    { mes: "2026-02", receitasCentavos: 0, despesasCentavos: 0, resultadoCentavos: 0, quantidadeMovimentos: 0 },
    { mes: "2026-03", receitasCentavos: 0, despesasCentavos: 3000, resultadoCentavos: -3000, quantidadeMovimentos: 1 },
  ]);
  assert.deepEqual(calcularHistoricoMensal(dados, "2026-04-10", "2026-04-01"), []);
});
