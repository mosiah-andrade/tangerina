import type { Alocacao, Caixinha, Movimento } from "../entities";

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
  for (const a of dados.alocacoes) {
    if (!movimentosPorId.has(a.movimentoId)) continue;
    const nome = nomesCaixinhas.get(a.caixinhaId) ?? "Caixinha indisponível";
    const item = caixinhas.get(a.caixinhaId) ?? {id:a.caixinhaId,nome,entradasCentavos:0,saidasCentavos:0};
    if (a.tipo === "credito_receita" || a.tipo === "transferencia_entrada") item.entradasCentavos += a.valorCentavos;
    if (a.tipo === "debito_despesa" || a.tipo === "transferencia_saida" || a.tipo === "retirada_manual") item.saidasCentavos += a.valorCentavos;
    caixinhas.set(a.caixinhaId,item);
  }
  return {
    receitasCentavos, despesasCentavos, resultadoCentavos:receitasCentavos-despesasCentavos,
    quantidadeMovimentos:movimentos.length,
    porCategoria:[...categorias.entries()].map(([nome,valorCentavos])=>({nome,valorCentavos})).sort((a,b)=>b.valorCentavos-a.valorCentavos),
    porCaixinha:[...caixinhas.values()].sort((a,b)=>(b.entradasCentavos+b.saidasCentavos)-(a.entradasCentavos+a.saidasCentavos)),
  };
}
