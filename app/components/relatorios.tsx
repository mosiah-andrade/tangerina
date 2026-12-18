"use client";

import { useEffect, useMemo, useState } from "react";
import { FiBarChart2, FiCalendar, FiTrendingDown, FiTrendingUp } from "react-icons/fi";
import { AppBrand } from "@/components/app-brand";
import { BottomNavigation } from "@/components/bottom-navigation";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import type { Alocacao, Caixinha, Movimento } from "@/lib/persistence/entities";

type Dados = { movimentos: Movimento[]; alocacoes: Alocacao[]; caixinhas: Caixinha[] };
type Periodo = "mes-atual" | "mes-anterior" | "personalizado";

function iso(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,"0")}-${String(data.getDate()).padStart(2,"0")}`;
}
function dataLegivel(valor: string) {
  if (!valor) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(valor+"T12:00:00"));
}

export function Relatorios() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [periodo, setPeriodo] = useState<Periodo>("mes-atual");
  const hoje = new Date();
  const [inicioCustom, setInicioCustom] = useState(iso(new Date(hoje.getFullYear(),hoje.getMonth(),1)));
  const [fimCustom, setFimCustom] = useState(iso(hoje));
  const inicioAtual = iso(new Date(hoje.getFullYear(),hoje.getMonth(),1));
  const fimAtual = iso(hoje);
  const inicioAnterior = iso(new Date(hoje.getFullYear(),hoje.getMonth()-1,1));
  const fimAnterior = iso(new Date(hoje.getFullYear(),hoje.getMonth(),0));
  const inicio = periodo === "mes-atual" ? inicioAtual : periodo === "mes-anterior" ? inicioAnterior : inicioCustom;
  const fim = periodo === "mes-atual" ? fimAtual : periodo === "mes-anterior" ? fimAnterior : fimCustom;

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const db = getDatabase();
      await db.open();
      const [movimentos, alocacoes, caixinhas] = await Promise.all([
        db.movimentos.toArray(), db.alocacoes.toArray(), db.caixinhas.toArray(),
      ]);
      if (ativo) setDados({ movimentos, alocacoes, caixinhas });
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  const relatorio = useMemo(() => {
    const movimentos = (dados?.movimentos ?? []).filter(m => m.status === "confirmado" && m.dataMovimento >= inicio && m.dataMovimento <= fim);
    const receitas = movimentos.filter(m => m.tipo === "receita").reduce((s,m)=>s+m.valorCentavos,0);
    const despesas = movimentos.filter(m => m.tipo === "despesa").reduce((s,m)=>s+m.valorCentavos,0);
    const categorias = new Map<string,number>();
    for (const m of movimentos) if (m.tipo === "despesa") {
      const nome = m.categoria?.trim() || "Sem categoria";
      categorias.set(nome,(categorias.get(nome) ?? 0)+m.valorCentavos);
    }
    const porCategoria = [...categorias.entries()].map(([nome,valor])=>({nome,valor})).sort((a,b)=>b.valor-a.valor);
    const caixinhas = new Map<string,{nome:string;entradas:number;saidas:number}>();
    const nomes = new Map((dados?.caixinhas ?? []).map(c=>[c.id,c.nome]));
    for (const a of dados?.alocacoes ?? []) {
      if (a.createdAt.slice(0,10) < inicio || a.createdAt.slice(0,10) > fim) continue;
      const nome = nomes.get(a.caixinhaId) ?? "Caixinha indisponível";
      const item = caixinhas.get(a.caixinhaId) ?? {nome,entradas:0,saidas:0};
      if (a.tipo === "credito_receita" || a.tipo === "transferencia_entrada") item.entradas += a.valorCentavos;
      if (a.tipo === "debito_despesa" || a.tipo === "transferencia_saida" || a.tipo === "retirada_manual") item.saidas += a.valorCentavos;
      caixinhas.set(a.caixinhaId,item);
    }
    return { receitas, despesas, resultado: receitas-despesas, porCategoria, porCaixinha:[...caixinhas.values()].sort((a,b)=>(b.entradas+b.saidas)-(a.entradas+a.saidas)), quantidade:movimentos.length };
  },[dados,inicio,fim]);

  const maiorCategoria = Math.max(1,...relatorio.porCategoria.map(c=>c.valor));
  const caixinhasOrdenadas = relatorio.porCaixinha;
  const periodoInvalido = !inicio || !fim || inicio > fim;

  return <>
    <main className="app-shell relatorios-page">
      <header className="app-header"><AppBrand /></header>
      <section className="dashboard-greeting">
        <p>ANÁLISE FINANCEIRA</p>
        <h1>Seus <em>relatórios</em></h1>
        <span>Entenda para onde seu dinheiro está indo.</span>
      </section>

      <section className="relatorios-periodo" aria-label="Período dos relatórios">
        <div className="relatorios-periodo__heading"><FiCalendar size={17}/><strong>Período analisado</strong></div>
        <select aria-label="Selecionar período" value={periodo} onChange={e=>setPeriodo(e.target.value as Periodo)}>
          <option value="mes-atual">Mês atual</option><option value="mes-anterior">Mês anterior</option><option value="personalizado">Personalizado</option>
        </select>
        {periodo === "personalizado" && <div className="relatorios-datas">
          <label>De<input type="date" value={inicioCustom} max={fimCustom} onChange={e=>setInicioCustom(e.target.value)}/></label>
          <label>Até<input type="date" value={fimCustom} min={inicioCustom} onChange={e=>setFimCustom(e.target.value)}/></label>
        </div>}
        <small>{dataLegivel(inicio)} até {dataLegivel(fim)}</small>
      </section>

      {periodoInvalido ? <p className="relatorios-vazio">Selecione um intervalo válido para consultar os relatórios.</p> : !dados ? <p className="relatorios-vazio">Carregando seus dados financeiros...</p> : <>
        <section className="relatorios-resumo" aria-label="Resumo financeiro do período">
          <article className="relatorio-total relatorio-total--entrada"><span><FiTrendingUp/> Entradas</span><strong>{formatMoneyFromCents(relatorio.receitas)}</strong></article>
          <article className="relatorio-total relatorio-total--saida"><span><FiTrendingDown/> Saídas</span><strong>{formatMoneyFromCents(relatorio.despesas)}</strong></article>
          <article className="relatorio-resultado"><span>Resultado do período</span><strong>{formatMoneyFromCents(relatorio.resultado)}</strong><small>{relatorio.quantidade} movimentações confirmadas consideradas</small></article>
        </section>

        <section className="relatorio-secao">
          <div className="relatorio-secao__titulo"><div><span>DETALHAMENTO</span><h2>Despesas por categoria</h2></div><FiBarChart2 size={20}/></div>
          {relatorio.porCategoria.length ? <div className="relatorio-lista">
            {relatorio.porCategoria.map(c=><div className="relatorio-categoria" key={c.nome}>
              <div className="relatorio-linha"><strong>{c.nome}</strong><span>{formatMoneyFromCents(c.valor)}</span></div>
              <div className="relatorio-barra"><span style={{width:`${c.valor/maiorCategoria*100}%`}}/></div>
              <small>{relatorio.despesas ? (c.valor/relatorio.despesas*100).toLocaleString("pt-BR",{maximumFractionDigits:1}) : "0"}% das despesas</small>
            </div>)}
          </div> : <p className="relatorio-vazio">Nenhuma despesa confirmada neste período.</p>}
        </section>

        <section className="relatorio-secao">
          <div className="relatorio-secao__titulo"><div><span>ALOCAÇÕES</span><h2>Movimentações por caixinha</h2></div><FiBarChart2 size={20}/></div>
          {caixinhasOrdenadas.length ? <div className="relatorio-lista">
            {caixinhasOrdenadas.map((c,i)=><div className="relatorio-caixinha" key={c.nome+"-"+i}>
              <strong>{c.nome}</strong><div className="relatorio-linha"><small>Entradas</small><span className="relatorio-valor-positivo">{formatMoneyFromCents(c.entradas)}</span></div>
              <div className="relatorio-linha"><small>Saídas</small><span>{formatMoneyFromCents(c.saidas)}</span></div>
              <div className="relatorio-linha relatorio-linha--saldo"><small>Variação líquida</small><strong>{formatMoneyFromCents(c.entradas-c.saidas)}</strong></div>
            </div>)}
          </div> : <p className="relatorio-vazio">Nenhuma movimentação de caixinha neste período.</p>}
        </section>
      </>}
    </main>
    <BottomNavigation active="/mais"/>
  </>;
}
