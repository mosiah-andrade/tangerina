import type { Alocacao, Caixinha, Movimento } from "../entities.ts";

export interface RelatorioFinanceiro {
  receitasCentavos: number;
  despesasCentavos: number;
  resultadoCentavos: number;
  quantidadeMovimentos: number;
  porCategoria: Array<{ nome: string; valorCentavos: number }>;
  porCaixinha: Array<{ id: string; nome: string; entradasCentavos: number; saidasCentavos: number }>;
}

export function calcularRelatorioFinanceiro(
  dados: { movimentos: readonly Movimento[]; alocacoes: readonly Alocacao[]; caixinhas: readonly Caixinha[] },
  dataInicio: string,
  dataFim: string,
): RelatorioFinanceiro {
  const movimentos = dados.movimentos.filter(m =>
    m.status === "confirmado" && m.dataMovimento >= dataInicio && m.dataMovimento <= dataFim
  );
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
