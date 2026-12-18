import type { Conta, EfeitoSaldo, Movimento } from "../entities.ts";

export interface EvolucaoPatrimonioMensal {
  mes: string;
  patrimonioCentavos: number;
}

export interface IndicadoresSaudeFinanceira {
  inicio: string;
  fim: string;
  receitasCentavos: number;
  despesasCentavos: number;
  resultadoCentavos: number;
  comprometimentoRendaPercentual: number | null;
  poupancaPercentual: number | null;
  relacaoEntradasSaidas: number | null;
  evolucaoPatrimonio: EvolucaoPatrimonioMensal[];
}

function validarData(data: string, campo: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw new Error(`A data ${campo} é inválida.`);
  }
  const valor = new Date(`${data}T00:00:00.000Z`);
  if (Number.isNaN(valor.getTime()) || valor.toISOString().slice(0, 10) !== data) {
    throw new Error(`A data ${campo} é inválida.`);
  }
}

function mesesEntre(inicio: string, fim: string): string[] {
  const cursor = new Date(`${inicio.slice(0, 7)}-01T00:00:00.000Z`);
  const limite = new Date(`${fim.slice(0, 7)}-01T00:00:00.000Z`);
  const meses: string[] = [];
  while (cursor <= limite) {
    meses.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return meses;
}

function patrimonioNaData(
  contas: readonly Conta[],
  efeitos: readonly EfeitoSaldo[],
  movimentosPorId: ReadonlyMap<string, Movimento>,
  data: string,
): number {
  return contas.filter((conta) => conta.ativa && conta.dataSaldoInicial <= data)
    .reduce((total, conta) => {
      const variacao = efeitos.filter((efeito) => {
        if (efeito.tipoAlvo !== "conta" || efeito.alvoId !== conta.id || efeito.estado !== "ativo") return false;
        const movimento = movimentosPorId.get(efeito.movimentoId);
        return Boolean(movimento && movimento.status === "confirmado" &&
          movimento.dataMovimento >= conta.dataSaldoInicial && movimento.dataMovimento <= data);
      }).reduce((soma, efeito) => soma + efeito.valorCentavosAssinado, 0);
      return total + conta.saldoInicialCentavos + variacao;
    }, 0);
}

/**
 * Calcula indicadores de fluxo e reconstrói o patrimônio mensal a partir
 * dos saldos iniciais e efeitos de saldo vinculados a movimentos confirmados.
 * Caixinhas não são somadas novamente: são divisões virtuais do dinheiro das contas.
 */
export function calcularIndicadoresSaudeFinanceira(
  dados: {
    contas: readonly Conta[];
    efeitosSaldo: readonly EfeitoSaldo[];
    movimentos: readonly Movimento[];
  },
  inicio: string,
  fim: string,
  inicioHistorico = inicio,
): IndicadoresSaudeFinanceira {
  validarData(inicio, "inicial");
  validarData(fim, "final");
  validarData(inicioHistorico, "inicial do histórico");
  if (inicio > fim) throw new Error("O período inicial não pode ser posterior ao período final.");
  if (inicioHistorico > fim) throw new Error("O início do histórico não pode ser posterior ao fim do período.");

  const confirmados = dados.movimentos.filter((movimento) =>
    movimento.status === "confirmado" && movimento.dataMovimento >= inicio && movimento.dataMovimento <= fim
  );
  const receitasCentavos = confirmados.filter((movimento) => movimento.tipo === "receita")
    .reduce((total, movimento) => total + movimento.valorCentavos, 0);
  const despesasCentavos = confirmados.filter((movimento) => movimento.tipo === "despesa")
    .reduce((total, movimento) => total + movimento.valorCentavos, 0);
  const resultadoCentavos = receitasCentavos - despesasCentavos;

  const movimentosPorId = new Map(dados.movimentos.map((movimento) => [movimento.id, movimento]));
  const evolucaoPatrimonio = mesesEntre(inicioHistorico, fim).map((mes) => {
    const ultimoDia = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0))
      .toISOString().slice(0, 10);
    const dataReferencia = ultimoDia > fim ? fim : ultimoDia;
    return {
      mes,
      patrimonioCentavos: patrimonioNaData(dados.contas, dados.efeitosSaldo, movimentosPorId, dataReferencia),
    };
  });

  return {
    inicio,
    fim,
    receitasCentavos,
    despesasCentavos,
    resultadoCentavos,
    comprometimentoRendaPercentual: receitasCentavos > 0
      ? despesasCentavos / receitasCentavos * 100
      : null,
    poupancaPercentual: receitasCentavos > 0
      ? resultadoCentavos / receitasCentavos * 100
      : null,
    relacaoEntradasSaidas: despesasCentavos > 0
      ? receitasCentavos / despesasCentavos
      : null,
    evolucaoPatrimonio,
  };
}
