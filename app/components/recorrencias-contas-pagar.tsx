"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FiCalendar, FiEdit2, FiRepeat, FiXCircle } from "react-icons/fi";
import { formatMoneyFromCents } from "@/lib/format-money";
import { parseMoneyToCents } from "@/domain/finance/money";
import { getDatabase } from "@/lib/persistence/database";
import type { DataISO, Recorrencia } from "@/lib/persistence/entities";
import {
  cancelarRecorrenciaContaPagar,
  criarRecorrenciaContaPagar,
  editarRecorrenciaContaPagar,
  type DadosNovaRecorrencia,
} from "@/lib/persistence/contas-pagar/recorrencias-crud";
import { sincronizarRecorrenciasContasPagar } from "@/lib/persistence/contas-pagar/recorrencias-crud";

type Frequencia = Recorrencia["frequencia"];
type Unidade = NonNullable<Recorrencia["unidadePersonalizada"]>;

function hoje(): DataISO {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function valorFormatado(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(digits) / 100);
}
function dataBr(data: string): string {
  const [a,m,d] = data.split("-");
  return `${d}/${m}/${a}`;
}
function frequenciaBr(r: Recorrencia): string {
  if (r.frequencia === "semanal") return "Toda semana";
  if (r.frequencia === "mensal") return "Todo mês";
  if (r.frequencia === "anual") return "Todo ano";
  const unidade: Record<Unidade,string> = { dias: "dia(s)", semanas: "semana(s)", meses: "mês(es)", anos: "ano(s)" };
  return `A cada ${r.intervaloPersonalizado} ${unidade[r.unidadePersonalizada ?? "dias"]}`;
}

export function RecorrenciasContasPagar() {
  const [itens, setItens] = useState<Recorrencia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");
  const [valor, setValor] = useState("");
  const [inicio, setInicio] = useState(hoje);
  const [fim, setFim] = useState("");
  const [frequencia, setFrequencia] = useState<Frequencia>("mensal");
  const [intervalo, setIntervalo] = useState("2");
  const [unidade, setUnidade] = useState<Unidade>("meses");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const db = getDatabase();
    await db.open();
    await sincronizarRecorrenciasContasPagar(db, hoje());
    const registros = await db.recorrencias.toArray();
    registros.sort((a,b) => Number(b.ativa) - Number(a.ativa) || a.dataInicio.localeCompare(b.dataInicio));
    setItens(registros);
    setCarregando(false);
  }, []);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        await carregar();
      } catch {
        if (ativo) setErro("Não foi possível carregar as recorrências.");
      } finally {
        if (ativo) setCarregando(false);
      }
    })();
    return () => { ativo = false; };
  }, [carregar]);

  function limpar() {
    setEditando(null); setDescricao(""); setCategoria(""); setValor("");
    setInicio(hoje()); setFim(""); setFrequencia("mensal");
    setIntervalo("2"); setUnidade("meses"); setErro(null);
  }
  function abrirNova() { limpar(); setModal(true); }
  function abrirEdicao(item: Recorrencia) {
    setEditando(item.id); setDescricao(item.descricao); setCategoria(item.categoria);
    setValor(valorFormatado(String(item.valorCentavos))); setInicio(item.dataInicio);
    setFim(item.dataFim ?? ""); setFrequencia(item.frequencia);
    setIntervalo(String(item.intervaloPersonalizado ?? 2));
    setUnidade(item.unidadePersonalizada ?? "meses"); setErro(null); setModal(true);
  }
  const dados = useMemo((): DadosNovaRecorrencia | null => {
    try {
      const valorCentavos = parseMoneyToCents(valor.trim());
      if (!descricao.trim() || !categoria.trim() || valorCentavos <= 0 || !inicio) return null;
      if (fim && fim < inicio) return null;
      return {
        descricao: descricao.trim(), categoria: categoria.trim(), valorCentavos,
        diaVencimento: Number(inicio.slice(8,10)), dataInicio: inicio,
        ...(fim ? { dataFim: fim } : {}), frequencia,
        ...(frequencia === "personalizada" ? { intervaloPersonalizado: Number(intervalo), unidadePersonalizada: unidade } : {}),
      };
    } catch { return null; }
  }, [descricao,categoria,valor,inicio,fim,frequencia,intervalo,unidade]);

  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dados) { setErro("Confira descrição, categoria, valor e datas."); return; }
    setErro(null); setSalvando(true);
    try {
      const db = getDatabase(); await db.open();
      if (editando) {
        const atualizado = await editarRecorrenciaContaPagar(db, editando, dados, hoje());
        if (!atualizado) throw new Error("Esta recorrência não está mais ativa.");
      } else {
        await criarRecorrenciaContaPagar(db, dados, hoje());
      }
      setModal(false); await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar a recorrência.");
    } finally { setSalvando(false); }
  }

  async function cancelar(item: Recorrencia) {
    if (!window.confirm(`Cancelar a recorrência de "${item.descricao}"? As ocorrências futuras pendentes serão canceladas. Pagas e vencidas serão preservadas.`)) return;
    try {
      const db = getDatabase(); await db.open();
      await cancelarRecorrenciaContaPagar(db, item.id, hoje());
      await carregar();
    } catch {
      setErro("Não foi possível cancelar a recorrência.");
    }
  }

  return (
    <section className="recorrencias-pagar">
      <div className="recorrencias-pagar__heading">
        <div><p>CONTAS AUTOMÁTICAS</p><h2>Recorrências</h2></div>
        <button type="button" className="button-secondary" onClick={abrirNova}><FiRepeat /> Nova recorrência</button>
      </div>
      {erro && !modal ? <p className="contas-pagar-form-error" role="alert">{erro}</p> : null}
      {carregando ? <p className="recorrencias-pagar__empty">Carregando recorrências…</p> : itens.length === 0 ? (
        <p className="recorrencias-pagar__empty">Você ainda não tem contas recorrentes. Crie uma para gerar automaticamente os próximos vencimentos.</p>
      ) : (
        <div className="recorrencias-pagar__list">
          {itens.map(item => (
            <article className={item.ativa ? "recorrencia-pagar-card" : "recorrencia-pagar-card is-inactive"} key={item.id}>
              <div className="recorrencia-pagar-card__main">
                <span><FiRepeat /></span>
                <div><strong>{item.descricao}</strong><small>{item.categoria} · {frequenciaBr(item)}</small><small><FiCalendar /> Início: {dataBr(item.dataInicio)}{item.dataFim ? ` · Até ${dataBr(item.dataFim)}` : " · Sem data final"}</small></div>
              </div>
              <div className="recorrencia-pagar-card__side">
                <strong>{formatMoneyFromCents(item.valorCentavos)}</strong>
                <span className={item.ativa ? "recorrencia-pagar-status is-active" : "recorrencia-pagar-status"}>{item.ativa ? "Ativa" : "Encerrada"}</span>
                {item.ativa ? <div><button type="button" className="button-secondary" onClick={() => abrirEdicao(item)}><FiEdit2 /> Editar</button><button type="button" className="contas-pagar-cancel" onClick={() => void cancelar(item)}><FiXCircle /> Cancelar</button></div> : null}
              </div>
            </article>
          ))}
        </div>
      )}
      {modal ? <div className="contas-pagar-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !salvando) setModal(false); }}>
        <section className="contas-pagar-modal" role="dialog" aria-modal="true" aria-labelledby="recorrencia-modal-title">
          <header className="contas-pagar-modal__header"><div><p>CONTAS AUTOMÁTICAS</p><h2 id="recorrencia-modal-title">{editando ? "Editar recorrência" : "Nova recorrência"}</h2></div><button type="button" className="contas-pagar-modal__close" onClick={() => setModal(false)} aria-label="Fechar">×</button></header>
          <form className="contas-pagar-form" onSubmit={salvar}>
            <label className="field-group"><span className="field-label">Descrição</span><input className="text-input" value={descricao} onChange={e=>setDescricao(e.target.value)} maxLength={100} required placeholder="Ex.: Aluguel" /></label>
            <label className="field-group"><span className="field-label">Categoria</span><input className="text-input" value={categoria} onChange={e=>setCategoria(e.target.value)} maxLength={60} required placeholder="Ex.: Moradia" /></label>
            <label className="field-group"><span className="field-label">Valor</span><input className="text-input" inputMode="numeric" value={valor} onChange={e=>setValor(valorFormatado(e.target.value))} required placeholder="0,00" /></label>
            <label className="field-group"><span className="field-label">Primeiro vencimento</span><input className="text-input" type="date" value={inicio} onChange={e=>setInicio(e.target.value)} required /></label>
            <label className="field-group"><span className="field-label">Último vencimento (opcional)</span><input className="text-input" type="date" min={inicio} value={fim} onChange={e=>setFim(e.target.value)} /></label>
            <label className="field-group"><span className="field-label">Frequência</span><select className="text-input" value={frequencia} onChange={e=>setFrequencia(e.target.value as Frequencia)}><option value="semanal">Semanal</option><option value="mensal">Mensal</option><option value="anual">Anual</option><option value="personalizada">Personalizada</option></select></label>
            {frequencia === "personalizada" ? <div className="recorrencias-pagar__custom"><label className="field-group"><span className="field-label">Repetir a cada</span><input className="text-input" type="number" min="1" max="365" value={intervalo} onChange={e=>setIntervalo(e.target.value)} required /></label><label className="field-group"><span className="field-label">Unidade</span><select className="text-input" value={unidade} onChange={e=>setUnidade(e.target.value as Unidade)}><option value="dias">Dias</option><option value="semanas">Semanas</option><option value="meses">Meses</option><option value="anos">Anos</option></select></label></div> : null}
            {erro ? <p className="contas-pagar-form-error" role="alert">{erro}</p> : null}
            <p className="recorrencias-pagar__hint">Geraremos automaticamente até 12 meses de ocorrências futuras. Cada vencimento será uma conta independente e não altera o saldo até a confirmação de pagamento.</p>
            <div className="contas-pagar-form__actions"><button type="button" className="button-secondary" onClick={()=>setModal(false)} disabled={salvando}>Cancelar</button><button type="submit" className="button-primary" disabled={salvando || !dados}>{salvando ? "Salvando…" : "Salvar recorrência"}</button></div>
          </form>
        </section>
      </div> : null}
    </section>
  );
}
