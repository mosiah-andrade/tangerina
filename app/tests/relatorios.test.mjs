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
  assert.equal(resultado.quantidadeMovimentos,5);
  assert.deepEqual(resultado.porCategoria,[{nome:"Moradia",valorCentavos:4000}]);
  assert.deepEqual(resultado.porCaixinha,[{id:"c1",nome:"Reserva",entradasCentavos:4000,saidasCentavos:1000}]);
});
