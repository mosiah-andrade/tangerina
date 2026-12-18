import type { Alocacao, Caixinha, Movimento } from "../entities.ts";

type DadosRelatorio = {
  movimentos: readonly Movimento[];
  alocacoes: readonly Alocacao[];
  caixinhas: readonly Caixinha[];
};

export interface RelatorioFinanceiro {
  receitasCentavos: number;
  despesasCentavos: number;
  resultadoCentavos: number;
  quantidadeMovimentos: number;
  porCategoria: Array<{ nome: string; valorCentavos: number }>;
  porCaixinha: Array<{ id: string; nome: string; entradasCentavos: number; saidasCentavos: number }>;
}

export type TendenciaValor = "aumento" | "reducao" | "estavel" | "sem_base";

export interface ComparacaoCategoria {
  nome: string;
  atualCentavos: number;
  anteriorCentavos: number;
  variacaoCentavos: number;
  variacaoPercentual: number | null;
  tendencia: TendenciaValor;
}

export interface ComparacaoDespesas {
  periodoAnterior: { inicio: string; fim: string };
  atualCentavos: number;
  anteriorCentavos: number;
  variacaoCentavos: number;
  variacaoPercentual: number | null;
  tendencia: TendenciaValor;
  porCategoria: ComparacaoCategoria[];
}

export interface MaiorDespesa {
  id: string;
  descricao: string;
  categoria: string;
  dataMovimento: string;
  valorCentavos: number;
}

export interface HistoricoMensal {
  mes: string;
  receitasCentavos: number;
  despesasCentavos: number;
  resultadoCentavos: number;
  quantidadeMovimentos: number;
}

function dataUtc(valor: string): Date {
  const [ano, mes, dia] = valor.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function formatarDataUtc(data: Date): string {
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}-${String(data.getUTCDate()).padStart(2, "0")}`;
}

function diferencaEmDias(inicio: string, fim: string): number {
  return Math.round((dataUtc(fim).getTime() - dataUtc(inicio).getTime()) / 86_400_000) + 1;
}

function movimentosConfirmadosNoPeriodo(dados: Pick<DadosRelatorio, "movimentos">, inicio: string, fim: string): Movimento[] {
  if (!inicio || !fim || inicio > fim) return [];
  return dados.movimentos.filter(m =>
    m.status === "confirmado" && m.dataMovimento >= inicio && m.dataMovimento <= fim
  );
}

function tendencia(variacaoCentavos: number, anteriorCentavos: number): TendenciaValor {
  if (anteriorCentavos === 0) return "sem_base";
  if (variacaoCentavos > 0) return "aumento";
  if (variacaoCentavos < 0) return "reducao";
  return "estavel";
}

function percentual(variacaoCentavos: number, anteriorCentavos: number): number | null {
  return anteriorCentavos === 0 ? null : (variacaoCentavos / anteriorCentavos) * 100;
}

export function calcularRelatorioFinanceiro(
  dados: DadosRelatorio,
  dataInicio: string,
  dataFim: string,
): RelatorioFinanceiro {
  const movimentos = movimentosConfirmadosNoPeriodo(dados, dataInicio, dataFim);
  const receitasCentavos = movimentos.filter(m => m.tipo === "receita").reduce((s,m)=>s+m.valorCentavos,0);
  const despesasCentavos = movimentos.filter(m => m.tipo === "despesa").reduce((s,m)=>s+m.valorCentavos,0);
  const categorias = new Map<string,number>();
  for (const m of movimentos) {
    if (m.tipo !== "despesa") continue;
    const nome = m.categoria?.trim() || "Sem categoria";
    categorias.set(nome,(categorias.get(nome) ?? 0)+m.valorCentavos);
  }

  const movimentosPorId = new Map(movimentos.map(m=>[m.id,m]));
  const nomesCaixinhas = new Map(dados.caixinhas.map(c=>[c.id,c.nome]));
  const caixinhas = new Map<string,{id:string;nome:string;entradasCentavos:number;saidasCentavos:number}>();
  for (const alocacao of dados.alocacoes) {
    const movimento = movimentosPorId.get(alocacao.movimentoId);
    if (!movimento) continue;
    const nome = nomesCaixinhas.get(alocacao.caixinhaId) ?? "Caixinha indisponível";
    const item = caixinhas.get(alocacao.caixinhaId) ?? {id:alocacao.caixinhaId,nome,entradasCentavos:0,saidasCentavos:0};
    if (alocacao.tipo === "credito_receita" || alocacao.tipo === "transferencia_entrada") item.entradasCentavos += alocacao.valorCentavos;
    if (alocacao.tipo === "debito_despesa" || alocacao.tipo === "transferencia_saida" || alocacao.tipo === "retirada_manual") item.saidasCentavos += alocacao.valorCentavos;
    caixinhas.set(alocacao.caixinhaId,item);
  }

  return {
    receitasCentavos, despesasCentavos, resultadoCentavos:receitasCentavos-despesasCentavos,
    quantidadeMovimentos:movimentos.length,
    porCategoria:[...categorias.entries()].map(([nome,valorCentavos])=>({nome,valorCentavos})).sort((a,b)=>b.valorCentavos-a.valorCentavos),
    porCaixinha:[...caixinhas.values()].sort((a,b)=>(b.entradasCentavos+b.saidasCentavos)-(a.entradasCentavos+a.saidasCentavos)),
  };
}

/** Compara o intervalo informado com o intervalo imediatamente anterior, de igual duração inclusiva. */
export function calcularComparacaoDespesas(
  dados: DadosRelatorio,
  dataInicio: string,
  dataFim: string,
): ComparacaoDespesas {
  const duracao = diferencaEmDias(dataInicio, dataFim);
  const fimAnteriorDate = new Date(dataUtc(dataInicio).getTime() - 86_400_000);
  const inicioAnteriorDate = new Date(fimAnteriorDate.getTime() - (duracao - 1) * 86_400_000);
  const periodoAnterior = { inicio: formatarDataUtc(inicioAnteriorDate), fim: formatarDataUtc(fimAnteriorDate) };
  const atual = movimentosConfirmadosNoPeriodo(dados, dataInicio, dataFim)
    .filter(m => m.tipo === "despesa");
  const anterior = movimentosConfirmadosNoPeriodo(dados, periodoAnterior.inicio, periodoAnterior.fim)
    .filter(m => m.tipo === "despesa");
  const totalAtual = atual.reduce((s, m) => s + m.valorCentavos, 0);
  const totalAnterior = anterior.reduce((s, m) => s + m.valorCentavos, 0);
  const categorias = new Set([
    ...atual.map(m => m.categoria?.trim() || "Sem categoria"),
    ...anterior.map(m => m.categoria?.trim() || "Sem categoria"),
  ]);
  const porCategoria = [...categorias].map(nome => {
    const atualCentavos = atual.filter(m => (m.categoria?.trim() || "Sem categoria") === nome).reduce((s, m) => s + m.valorCentavos, 0);
    const anteriorCentavos = anterior.filter(m => (m.categoria?.trim() || "Sem categoria") === nome).reduce((s, m) => s + m.valorCentavos, 0);
    const variacaoCentavos = atualCentavos - anteriorCentavos;
    return {
      nome, atualCentavos, anteriorCentavos, variacaoCentavos,
      variacaoPercentual: percentual(variacaoCentavos, anteriorCentavos),
      tendencia: tendencia(variacaoCentavos, anteriorCentavos),
    };
  }).sort((a, b) => Math.abs(b.variacaoCentavos) - Math.abs(a.variacaoCentavos));

  const variacaoCentavos = totalAtual - totalAnterior;
  return {
    periodoAnterior, atualCentavos: totalAtual, anteriorCentavos: totalAnterior,
    variacaoCentavos, variacaoPercentual: percentual(variacaoCentavos, totalAnterior),
    tendencia: tendencia(variacaoCentavos, totalAnterior), porCategoria,
  };
}

/** Retorna as maiores despesas confirmadas do intervalo, da maior para a menor. */
export function calcularMaioresDespesas(
  dados: Pick<DadosRelatorio, "movimentos">,
  dataInicio: string,
  dataFim: string,
  limite = 5,
): MaiorDespesa[] {
  if (!Number.isFinite(limite) || limite <= 0) return [];
  return movimentosConfirmadosNoPeriodo(dados, dataInicio, dataFim)
    .filter(m => m.tipo === "despesa")
    .sort((a, b) => b.valorCentavos - a.valorCentavos || a.dataMovimento.localeCompare(b.dataMovimento))
    .slice(0, Math.floor(limite))
    .map(m => ({
      id: m.id,
      descricao: m.descricao,
      categoria: m.categoria?.trim() || "Sem categoria",
      dataMovimento: m.dataMovimento,
      valorCentavos: m.valorCentavos,
    }));
}

/** Agrupa receitas e despesas confirmadas por mês, incluindo meses sem movimentação. */
export function calcularHistoricoMensal(
  dados: Pick<DadosRelatorio, "movimentos">,
  dataInicio: string,
  dataFim: string,
): HistoricoMensal[] {
  if (!dataInicio || !dataFim || dataInicio > dataFim) return [];
  const inicio = dataUtc(dataInicio);
  const fim = dataUtc(dataFim);
  const cursor = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), 1));
  const meses: HistoricoMensal[] = [];
  while (cursor <= fim) {
    const mes = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
    meses.push({ mes, receitasCentavos: 0, despesasCentavos: 0, resultadoCentavos: 0, quantidadeMovimentos: 0 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  const porMes = new Map(meses.map(item => [item.mes, item]));
  for (const movimento of movimentosConfirmadosNoPeriodo(dados, dataInicio, dataFim)) {
    if (movimento.tipo !== "receita" && movimento.tipo !== "despesa") continue;
    const mes = movimento.dataMovimento.slice(0, 7);
    const item = porMes.get(mes);
    if (!item) continue;
    if (movimento.tipo === "receita") item.receitasCentavos += movimento.valorCentavos;
    if (movimento.tipo === "despesa") item.despesasCentavos += movimento.valorCentavos;
    item.quantidadeMovimentos += 1;
  }
  for (const item of meses) item.resultadoCentavos = item.receitasCentavos - item.despesasCentavos;
  return meses;
}
