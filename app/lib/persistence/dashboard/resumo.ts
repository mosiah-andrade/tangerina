import type { Alocacao, Caixinha, Conta, EfeitoSaldo, Movimento } from "../entities.ts";
import { calcularSaldoConta } from "../contas/saldo.ts";
import { calcularSaldoCaixinhaPorAlocacoes } from "../caixinhas/saldo.ts";

export interface ResumoDashboard {
  patrimonioCentavos: number;
  saldoBancarioCentavos: number;
  emCaixinhasCentavos: number;
  naoAlocadoCentavos: number;
  entradasPeriodoCentavos: number;
  saidasPeriodoCentavos: number;
}

function somarValores(valores: number[]): number {
  return valores.reduce((total, valor) => total + valor, 0);
}

export function calcularResumoDashboard({
  contas,
  caixinhas,
  efeitosSaldo,
  alocacoes,
  movimentos = [],
  dataInicio,
  dataFim,
}: {
  contas: Conta[];
  caixinhas: Caixinha[];
  efeitosSaldo: EfeitoSaldo[];
  alocacoes: Alocacao[];
  movimentos?: Movimento[];
  dataInicio?: string;
  dataFim?: string;
}): ResumoDashboard {
  const contasAtivas = contas.filter((conta) => conta.ativa);
  const contasBancariasAtivas = contasAtivas.filter((conta) => conta.tipo === "bancaria");
  const caixinhasAtivas = caixinhas.filter((caixinha) => caixinha.ativa);

  const patrimonioCentavos = somarValores(
    contasAtivas.map((conta) => calcularSaldoConta(conta, efeitosSaldo)),
  );
  const saldoBancarioCentavos = somarValores(
    contasBancariasAtivas.map((conta) => calcularSaldoConta(conta, efeitosSaldo)),
  );
  const emCaixinhasCentavos = somarValores(
    caixinhasAtivas.map((caixinha) =>
      calcularSaldoCaixinhaPorAlocacoes(caixinha, alocacoes),
    ),
  );

  const movimentosDoPeriodo = movimentos.filter(
    (movimento) =>
      movimento.status === "confirmado" &&
      (!dataInicio || movimento.dataMovimento >= dataInicio) &&
      (!dataFim || movimento.dataMovimento <= dataFim),
  );
  const entradasPeriodoCentavos = somarValores(
    movimentosDoPeriodo
      .filter((movimento) => movimento.tipo === "receita")
      .map((movimento) => movimento.valorCentavos),
  );
  const saidasPeriodoCentavos = somarValores(
    movimentosDoPeriodo
      .filter((movimento) => movimento.tipo === "despesa")
      .map((movimento) => movimento.valorCentavos),
  );

  return {
    patrimonioCentavos,
    saldoBancarioCentavos,
    emCaixinhasCentavos,
    naoAlocadoCentavos: patrimonioCentavos - emCaixinhasCentavos,
    entradasPeriodoCentavos,
    saidasPeriodoCentavos,
  };
}
