"use client";

import { useEffect, useState } from "react";
import { getDatabase } from "@/lib/persistence/database";
import type { AporteMeta, Movimento } from "@/lib/persistence/entities";
import { calcularEvolucaoCaixinha, type EvolucaoCaixinha } from "@/lib/persistence/caixinhas/evolucao";
import { formatMoneyFromCents } from "@/lib/format-money";

function dataISO(data: Date): string {
  return [data.getUTCFullYear(), String(data.getUTCMonth() + 1).padStart(2, "0"), String(data.getUTCDate()).padStart(2, "0")].join("-");
}
function deslocarMes(data: Date, quantidade: number): Date {
  return new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + quantidade, 1));
}
function periodoAnterior(inicio: string, fim: string): { inicio: string; fim: string } {
  const primeiro = new Date(inicio + "T00:00:00.000Z");
  const ultimo = new Date(fim + "T00:00:00.000Z");
  const dias = Math.round((ultimo.getTime() - primeiro.getTime()) / 86400000) + 1;
  const fimAnterior = new Date(primeiro.getTime() - 86400000);
  const inicioAnterior = new Date(fimAnterior.getTime() - (dias - 1) * 86400000);
  return { inicio: dataISO(inicioAnterior), fim: dataISO(fimAnterior) };
}
function formatarMes(mes: string): string {
  const [ano, numero] = mes.split("-");
  return new Date(Number(ano), Number(numero) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

export function CaixinhaEvolucao({ caixinhaId }: { caixinhaId: string }) {
  const hoje = new Date();
  const [inicio, setInicio] = useState(() => dataISO(deslocarMes(new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), 1)), -5)));
  const [fim, setFim] = useState(() => dataISO(new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth() + 1, 0))));
  const [evolucao, setEvolucao] = useState<EvolucaoCaixinha | null>(null);
  const [comparacao, setComparacao] = useState<EvolucaoCaixinha | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      try {
        const db = getDatabase();
        await db.open();
        const caixinha = await db.caixinhas.get(caixinhaId);
        if (!caixinha) throw new Error("Caixinha não encontrada.");
        const [alocacoes, meta] = await Promise.all([
          db.alocacoes.where("caixinhaId").equals(caixinhaId).toArray(),
          db.metas.where("caixinhaId").equals(caixinhaId).filter((registro) => registro.ativa).first(),
        ]);
        const movimentos = await db.movimentos.bulkGet([...new Set(alocacoes.map((alocacao) => alocacao.movimentoId))]);
        const validos = movimentos.filter((movimento): movimento is Movimento => Boolean(movimento));
        const aportes: AporteMeta[] = meta ? await db.aportesMeta.where("metaId").equals(meta.id).toArray() : [];
        const atual = calcularEvolucaoCaixinha(caixinha, alocacoes, validos, inicio, fim, meta ?? null, aportes);
        const anterior = periodoAnterior(inicio, fim);
        const passado = calcularEvolucaoCaixinha(caixinha, alocacoes, validos, anterior.inicio, anterior.fim, meta ?? null, aportes);
        if (cancelado) return;
        setEvolucao(atual);
        setComparacao(passado);
        setErro(null);
      } catch (error) {
        if (cancelado) return;
        setErro(error instanceof Error ? error.message : "Não foi possível carregar a evolução desta caixinha.");
        setEvolucao(null);
        setComparacao(null);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }

    void carregar();
    return () => { cancelado = true; };
  }, [caixinhaId, inicio, fim]);

  const variacao = (evolucao?.variacaoPeriodoCentavos ?? 0) - (comparacao?.variacaoPeriodoCentavos ?? 0);
  const percentual = comparacao && comparacao.variacaoPeriodoCentavos !== 0
    ? (variacao / Math.abs(comparacao.variacaoPeriodoCentavos)) * 100
    : null;

  return (
    <section className="caixinha-evolucao" aria-labelledby="caixinha-evolucao-title">
      <div className="caixinhas-section-heading">
        <div><h2 id="caixinha-evolucao-title">Evolução histórica</h2><p className="caixinhas-note">Acompanhe saldo, movimentações e progresso ao longo do tempo.</p></div>
      </div>
      <div className="caixinha-evolucao__filtros">
        <label htmlFor="caixinha-evolucao-inicio"><span>Data inicial</span><input id="caixinha-evolucao-inicio" type="date" value={inicio} max={fim} onChange={(event) => { setCarregando(true); setErro(null); setInicio(event.target.value); }} /></label>
        <label htmlFor="caixinha-evolucao-fim"><span>Data final</span><input id="caixinha-evolucao-fim" type="date" value={fim} min={inicio} onChange={(event) => { setCarregando(true); setErro(null); setFim(event.target.value); }} /></label>
      </div>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{carregando ? "Calculando evolução…" : evolucao && comparacao ? "Evolução atualizada." : ""}</p>
      {carregando ? null : erro ? <p className="caixinhas-error" role="alert">{erro}</p> : evolucao && comparacao ? <>
        <div className="caixinha-evolucao__resumo">
          <article><span>Saldo no início</span><strong>{formatMoneyFromCents(evolucao.saldoInicialPeriodoCentavos)}</strong></article>
          <article><span>Saldo no fim</span><strong>{formatMoneyFromCents(evolucao.saldoFinalPeriodoCentavos)}</strong></article>
          <article><span>Aportes e entradas</span><strong className="positivo">+{formatMoneyFromCents(evolucao.entradasPeriodoCentavos)}</strong></article>
          <article><span>Saídas e retiradas</span><strong>{formatMoneyFromCents(evolucao.saidasPeriodoCentavos)}</strong></article>
        </div>
        <div className="caixinha-evolucao__comparacao">
          <div><span>Variação no período</span><strong>{formatMoneyFromCents(evolucao.variacaoPeriodoCentavos)}</strong></div>
          <div><span>Variação no período anterior</span><strong>{formatMoneyFromCents(comparacao.variacaoPeriodoCentavos)}</strong></div>
          <div><span>Diferença entre períodos</span><strong className={variacao >= 0 ? "positivo" : "negativo"}>{variacao > 0 ? "+" : ""}{formatMoneyFromCents(variacao)}</strong><small>{percentual === null ? "Sem base percentual comparável" : (percentual > 0 ? "+" : "") + percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "% sobre a variação anterior"}</small></div>
        </div>
        {evolucao.meta && <div className="caixinha-evolucao__meta">
          <div><span>Progresso da meta · {evolucao.meta.nome}</span><strong>{formatMoneyFromCents(evolucao.meta.valorAtualCentavos)} de {formatMoneyFromCents(evolucao.meta.valorAlvoCentavos)}</strong></div>
          <div className="meta-progress" role="progressbar" aria-label={"Progresso da meta " + evolucao.meta.nome} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, evolucao.meta.percentualConcluido))}><span style={{ width: Math.min(100, Math.max(0, evolucao.meta.percentualConcluido)) + "%" }} /></div>
          <small>{evolucao.meta.percentualConcluido.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% · {evolucao.meta.modo === "saldo_atual" ? "calculado pelo saldo atual" : "calculado pelos aportes acumulados"}</small>
        </div>}
        <div className="caixinha-evolucao__meses">
          <h3>Histórico mensal</h3>
          {evolucao.meses.map((mes) => <article key={mes.mes}>
            <header><strong>{formatarMes(mes.mes)}</strong><b>{formatMoneyFromCents(mes.saldoFinalCentavos)}</b></header>
            <div><span>Saldo inicial</span><strong>{formatMoneyFromCents(mes.saldoInicialCentavos)}</strong></div>
            <div><span>Entradas</span><strong className="positivo">+{formatMoneyFromCents(mes.entradasCentavos)}</strong></div>
            <div><span>Saídas</span><strong>{formatMoneyFromCents(mes.saidasCentavos)}</strong></div>
            <div><span>Transferências recebidas</span><strong className="positivo">+{formatMoneyFromCents(mes.transferenciasEntradasCentavos)}</strong></div>
            <div><span>Transferências enviadas</span><strong>{formatMoneyFromCents(mes.transferenciasSaidasCentavos)}</strong></div>
            {mes.ajustesCentavos !== 0 && <div><span>Ajustes</span><strong>{formatMoneyFromCents(mes.ajustesCentavos)}</strong></div>}
          </article>)}
        </div>
        <p className="caixinhas-note">Transferências entre caixinhas aparecem separadas e não são contabilizadas como receita ou despesa global. A comparação usa períodos anteriores de mesma duração.</p>
      </> : null}
    </section>
  );
}
