import type { Alocacao, AporteMeta, Caixinha, Centavos, DataISO, Meta, Movimento } from "../entities.ts";

export interface EvolucaoMensalCaixinha {
  mes: string;
  saldoInicialCentavos: Centavos;
  entradasCentavos: Centavos;
  saidasCentavos: Centavos;
  transferenciasEntradasCentavos: Centavos;
  transferenciasSaidasCentavos: Centavos;
  ajustesCentavos: Centavos;
  saldoFinalCentavos: Centavos;
}

export interface EvolucaoCaixinha {
  caixinhaId: string;
  inicio: DataISO;
  fim: DataISO;
  saldoInicialPeriodoCentavos: Centavos;
  saldoFinalPeriodoCentavos: Centavos;
  entradasPeriodoCentavos: Centavos;
  saidasPeriodoCentavos: Centavos;
  transferenciasEntradasPeriodoCentavos: Centavos;
  transferenciasSaidasPeriodoCentavos: Centavos;
  variacaoPeriodoCentavos: Centavos;
  meses: EvolucaoMensalCaixinha[];
  meta: {
    nome: string;
    valorAlvoCentavos: Centavos;
    valorAtualCentavos: Centavos;
    percentualConcluido: number;
    concluida: boolean;
    modo: Meta["modoProgresso"];
  } | null;
}

function validarData(data: string, campo: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error(`A data ${campo} é inválida.`);
  const parsed = new Date(`${data}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== data) throw new Error(`A data ${campo} é inválida.`);
}

function chaveMes(data: string): string { return data.slice(0, 7); }

function mesesEntre(inicio: string, fim: string): string[] {
  const atual = new Date(`${inicio.slice(0, 7)}-01T00:00:00.000Z`);
  const limite = new Date(`${fim.slice(0, 7)}-01T00:00:00.000Z`);
  const meses: string[] = [];
  while (atual <= limite) { meses.push(atual.toISOString().slice(0, 7)); atual.setUTCMonth(atual.getUTCMonth() + 1); }
  return meses;
}

function variacaoAlocacao(alocacao: Alocacao): number {
  switch (alocacao.tipo) {
    case "credito_receita":
    case "transferencia_entrada": return alocacao.valorCentavos;
    case "debito_despesa":
    case "transferencia_saida":
    case "retirada_manual": return -alocacao.valorCentavos;
    case "ajuste": return alocacao.valorCentavos;
  }
}

/** Reconstrói saldo e fluxos mensais pelo livro de alocações; transferências ficam separadas de receitas/despesas. */
export function calcularEvolucaoCaixinha(
  caixinha: Caixinha,
  alocacoes: readonly Alocacao[],
  movimentos: readonly Movimento[],
  inicio: DataISO,
  fim: DataISO,
  meta?: Meta | null,
  aportesMeta: readonly AporteMeta[] = [],
): EvolucaoCaixinha {
  validarData(inicio, "inicial");
  validarData(fim, "final");
  if (inicio > fim) throw new Error("O período inicial não pode ser posterior ao período final.");

  const movimentosPorId = new Map(movimentos.map((movimento) => [movimento.id, movimento]));
  const eventos = alocacoes.flatMap((alocacao) => {
    if (alocacao.caixinhaId !== caixinha.id) return [];
    const movimento = movimentosPorId.get(alocacao.movimentoId);
    if (!movimento || movimento.status !== "confirmado" || movimento.dataMovimento < caixinha.dataSaldoInicial) return [];
    return [{ alocacao, movimento, variacao: variacaoAlocacao(alocacao) }];
  }).sort((a, b) => a.movimento.dataMovimento.localeCompare(b.movimento.dataMovimento) ||
    a.alocacao.createdAt.localeCompare(b.alocacao.createdAt) || a.alocacao.id.localeCompare(b.alocacao.id));

  const saldoAteInicio = eventos.filter((evento) => evento.movimento.dataMovimento < inicio)
    .reduce((total, evento) => total + evento.variacao, caixinha.saldoInicialCentavos);
  const meses = mesesEntre(inicio, fim);
  let saldo = saldoAteInicio;
  const eventosPorMes = new Map<string, typeof eventos>();
  for (const mes of meses) eventosPorMes.set(mes, []);
  for (const evento of eventos) {
    const data = evento.movimento.dataMovimento;
    if (data < inicio || data > fim) continue;
    const grupo = eventosPorMes.get(chaveMes(data));
    if (grupo) grupo.push(evento);
  }

  const listaMeses: EvolucaoMensalCaixinha[] = [];
  for (const mes of meses) {
    const resumo: EvolucaoMensalCaixinha = {
      mes, saldoInicialCentavos: saldo, entradasCentavos: 0, saidasCentavos: 0,
      transferenciasEntradasCentavos: 0, transferenciasSaidasCentavos: 0,
      ajustesCentavos: 0, saldoFinalCentavos: saldo,
    };
    for (const evento of eventosPorMes.get(mes) ?? []) {
      const tipo = evento.alocacao.tipo;
      if (tipo === "transferencia_entrada") resumo.transferenciasEntradasCentavos += evento.alocacao.valorCentavos;
      else if (tipo === "transferencia_saida") resumo.transferenciasSaidasCentavos += evento.alocacao.valorCentavos;
      else if (tipo === "ajuste") resumo.ajustesCentavos += evento.alocacao.valorCentavos;
      else if (evento.variacao > 0) resumo.entradasCentavos += evento.variacao;
      else resumo.saidasCentavos += Math.abs(evento.variacao);
      saldo += evento.variacao;
    }
    resumo.saldoFinalCentavos = saldo;
    listaMeses.push(resumo);
  }

  const listaMeses = [...porMes.values()];
  const somar = (seletor: (mes: EvolucaoMensalCaixinha) => number) => listaMeses.reduce((total, mes) => total + seletor(mes), 0);
  let metaResumo: EvolucaoCaixinha["meta"] = null;
  if (meta && meta.caixinhaId === caixinha.id) {
    const valorAtualCentavos = meta.modoProgresso === "saldo_atual"
      ? (listaMeses.at(-1)?.saldoFinalCentavos ?? saldoAteInicio)
      : aportesMeta.filter((aporte) => aporte.metaId === meta.id && aporte.data <= fim)
          .reduce((total, aporte) => total + aporte.valorCentavos, 0);
    const percentualConcluido = meta.valorAlvoCentavos > 0 ? valorAtualCentavos / meta.valorAlvoCentavos * 100 : 0;
    metaResumo = { nome: meta.nome, valorAlvoCentavos: meta.valorAlvoCentavos, valorAtualCentavos,
      percentualConcluido, concluida: valorAtualCentavos >= meta.valorAlvoCentavos, modo: meta.modoProgresso };
  }

  return {
    caixinhaId: caixinha.id, inicio, fim,
    saldoInicialPeriodoCentavos: listaMeses[0]?.saldoInicialCentavos ?? saldoAteInicio,
    saldoFinalPeriodoCentavos: listaMeses.at(-1)?.saldoFinalCentavos ?? saldoAteInicio,
    entradasPeriodoCentavos: somar((mes) => mes.entradasCentavos),
    saidasPeriodoCentavos: somar((mes) => mes.saidasCentavos),
    transferenciasEntradasPeriodoCentavos: somar((mes) => mes.transferenciasEntradasCentavos),
    transferenciasSaidasPeriodoCentavos: somar((mes) => mes.transferenciasSaidasCentavos),
    variacaoPeriodoCentavos: saldo - saldoAteInicio, meses: listaMeses, meta: metaResumo,
  };
}
