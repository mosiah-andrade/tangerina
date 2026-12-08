"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { FiArchive, FiCalendar, FiEdit2, FiPlus, FiTarget, FiX } from "react-icons/fi";
import { BottomNavigation } from "@/components/bottom-navigation";
import { formatMoneyFromCents } from "@/lib/format-money";
import { parseMoneyToCents } from "@/domain/finance/money";
import { getDatabase } from "@/lib/persistence/database";
import type { Meta, Caixinha } from "@/lib/persistence/entities";
import { criarMeta } from "@/lib/persistence/metas/criar";
import { editarMeta } from "@/lib/persistence/metas/editar";
import { registrarAporteMeta } from "@/lib/persistence/metas/aportar";
import { arquivarMeta } from "@/lib/persistence/metas/arquivar";
import { listarMetasComProgresso, type MetaComProgresso } from "@/lib/persistence/metas/listar";
import { listarCaixinhasComSaldo } from "@/lib/persistence/caixinhas/listar";

type Formulario = { nome: string; alvo: string; dataAlvo: string; caixinhaId: string; modo: Meta["modoProgresso"] };
const inicial: Formulario = { nome: "", alvo: "", dataAlvo: "", caixinhaId: "", modo: "saldo_atual" };
function hojeLocal() { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); }
function dinheiroDigitado(valor: string) { const digitos=valor.replace(/\\D/g,""); return digitos ? (Number(digitos)/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}) : ""; }

export function MetasFinanceiras({ embedded = false }: { embedded?: boolean }) {
  const [metas,setMetas]=useState<MetaComProgresso[]|null>(null);
  const [caixinhas,setCaixinhas]=useState<Caixinha[]>([]);
  const [modal,setModal]=useState(false);
  const [aporteMeta,setAporteMeta]=useState<MetaComProgresso|null>(null);
  const [editando,setEditando]=useState<string|null>(null);
  const [form,setForm]=useState<Formulario>(inicial);
  const [valorAporte,setValorAporte]=useState("");
  const [dataAporte,setDataAporte]=useState(hojeLocal());
  const [erro,setErro]=useState<string|null>(null);
  const [salvando,setSalvando]=useState(false);

  const carregar=useCallback(async()=>{
    const db=getDatabase(); await db.open();
    const [lista, caixas]=await Promise.all([listarMetasComProgresso(db),listarCaixinhasComSaldo(db)]);
    setMetas(lista); setCaixinhas(caixas.filter(x=>x.caixinha.ativa).map(x=>x.caixinha));
  },[]);
  useEffect(()=>{let ativo=true; void carregar().catch(()=>{if(ativo)setErro("Não foi possível carregar suas metas.");});return()=>{ativo=false;};},[carregar]);

  const totalAlvo=useMemo(()=>metas?.reduce((t,x)=>t+x.meta.valorAlvoCentavos,0)??0,[metas]);
  function nova(){setEditando(null);setForm({...inicial,caixinhaId:caixinhas[0]?.id??""});setErro(null);setModal(true);}
  function editar(item:MetaComProgresso){setEditando(item.meta.id);setForm({nome:item.meta.nome,alvo:dinheiroDigitado(String(item.meta.valorAlvoCentavos)),dataAlvo:item.meta.dataAlvo??"",caixinhaId:item.meta.caixinhaId,modo:item.meta.modoProgresso});setErro(null);setModal(true);}
  async function salvar(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setSalvando(true);setErro(null);try{const db=getDatabase();await db.open();const dados={nome:form.nome,valorAlvoCentavos:parseMoneyToCents(form.alvo),...(form.dataAlvo?{dataAlvo:form.dataAlvo}:{}),caixinhaId:form.caixinhaId,modoProgresso:form.modo};if(editando)await editarMeta(db,editando,dados);else await criarMeta(db,dados);setModal(false);await carregar();}catch(e){setErro(e instanceof Error?e.message:"Não foi possível salvar a meta.");}finally{setSalvando(false);}}
  async function salvarAporte(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(!aporteMeta)return;setSalvando(true);setErro(null);try{const db=getDatabase();await db.open();await registrarAporteMeta(db,{metaId:aporteMeta.meta.id,valorCentavos:parseMoneyToCents(valorAporte),data:dataAporte});setAporteMeta(null);setValorAporte("");await carregar();}catch(e){setErro(e instanceof Error?e.message:"Não foi possível registrar o aporte.");}finally{setSalvando(false);}}
  async function arquivar(item:MetaComProgresso){if(!window.confirm(`Arquivar a meta "${item.meta.nome}"? O histórico será preservado.`))return;try{const db=getDatabase();await db.open();await arquivarMeta(db,item.meta.id);await carregar();}catch{setErro("Não foi possível arquivar a meta.");}}

  return <>
    <main className="app-shell metas-page">
      {!embedded && <header className="welcome-brand" aria-label="Tangerina Financeiro"><Image src="/favicon.svg" alt="" width={56} height={56} priority className="welcome-brand__icon" unoptimized/><span className="welcome-brand__name">Tangerina</span></header>}
      {embedded && <div className="metas-embedded-heading">{!embedded && <section className="dashboard-greeting metas-intro"><p>PLANEJAMENTO</p><h1>Suas <em>metas</em></h1><span>Transforme seus planos em objetivos acompanháveis.</span></section>}</div>}
      <section className="dashboard-greeting metas-intro"><p>PLANEJAMENTO</p><h1>Suas <em>metas</em></h1><span>Transforme seus planos em objetivos acompanháveis.</span></section>
      <section className="metas-summary"><span>Valor total dos objetivos</span><strong>{formatMoneyFromCents(totalAlvo)}</strong><small>{metas?.length??0} {(metas?.length??0)===1?"meta ativa":"metas ativas"}</small></section>
      {erro&&<p className="metas-error" role="alert">{erro}</p>}
      <div className="metas-heading"><h2>Objetivos financeiros</h2><button className="button-secondary" type="button" onClick={nova} disabled={!caixinhas.length}><FiPlus/> Nova meta</button></div>
      {metas===null?<section className="metas-empty">Carregando metas...</section>:metas.length===0?<section className="metas-empty"><FiTarget size={28}/><strong>Seu próximo objetivo começa aqui.</strong><p>Crie uma meta, escolha uma caixinha e acompanhe seu progresso.</p><button className="button-primary" type="button" onClick={nova} disabled={!caixinhas.length}>Criar primeira meta</button>{!caixinhas.length&&<small>Você precisa criar uma caixinha antes de cadastrar uma meta.</small>}</section>:<section className="metas-grid" aria-label="Metas financeiras">
        {metas.map(item=>{const percentual=Math.max(0,item.progresso.percentualConcluido);const exibido=Math.min(100,percentual);return <article className="meta-card" key={item.meta.id}>
          <div className="meta-card__top"><span className="meta-card__icon"><FiTarget/></span><div className="meta-card__actions"><button type="button" onClick={()=>editar(item)} aria-label={`Editar meta ${item.meta.nome}`}><FiEdit2/></button><button type="button" onClick={()=>void arquivar(item)} aria-label={`Arquivar meta ${item.meta.nome}`}><FiArchive/></button></div></div>
          <h3>{item.meta.nome}</h3><p className="meta-card__caixinha">Caixinha: <strong>{item.caixinhaNome}</strong></p>
          <div className="meta-card__values"><strong>{formatMoneyFromCents(item.progresso.valorAtualCentavos)}</strong><span>de {formatMoneyFromCents(item.meta.valorAlvoCentavos)}</span></div>
          <div className="meta-progress" role="progressbar" aria-label={`Progresso da meta ${item.meta.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(exibido)}><span style={{width:`${exibido}%`}}/></div>
          <div className="meta-card__foot"><strong>{percentual.toLocaleString("pt-BR",{maximumFractionDigits:1})}%</strong><span>{item.progresso.concluida?"Objetivo alcançado":item.meta.dataAlvo?`Prazo: ${new Date(item.meta.dataAlvo+"T12:00:00").toLocaleDateString("pt-BR")}`:"Sem prazo definido"}</span></div>
          <p className="meta-card__mode">{item.meta.modoProgresso==="saldo_atual"?"Progresso pelo saldo atual":"Progresso pelos aportes acumulados"}</p>
          {item.meta.modoProgresso==="aportes_acumulados"&&<button className="meta-card__aporte" type="button" onClick={()=>{setAporteMeta(item);setValorAporte("");setDataAporte(hojeLocal());setErro(null);}}>Registrar aporte</button>}
        </article>;})}
      </section>}
    </main>
    {modal&&<div className="caixinhas-modal-backdrop" role="presentation"><section className="caixinhas-modal" role="dialog" aria-modal="true" aria-labelledby="meta-form-title"><button className="caixinhas-modal__close" type="button" onClick={()=>setModal(false)} aria-label="Fechar"><FiX/></button><p className="caixinhas-modal__eyebrow">PLANEJAMENTO</p><h2 id="meta-form-title">{editando?"Editar meta":"Nova meta"}</h2><form onSubmit={salvar}>
      <label className="field-group"><span className="field-label">Nome da meta</span><input className="text-input" value={form.nome} onChange={e=>setForm({...form,nome:e.target.value})} required placeholder="Ex.: Viagem dos sonhos"/></label>
      <label className="field-group"><span className="field-label">Valor-alvo</span><input className="text-input" inputMode="decimal" value={form.alvo} onChange={e=>setForm({...form,alvo:dinheiroDigitado(e.target.value)})} required placeholder="0,00"/></label>
      <label className="field-group"><span className="field-label">Caixinha vinculada</span><select className="text-input" value={form.caixinhaId} onChange={e=>setForm({...form,caixinhaId:e.target.value})} required><option value="">Selecione uma caixinha</option>{caixinhas.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
      <label className="field-group"><span className="field-label">Como acompanhar o progresso?</span><select className="text-input" value={form.modo} onChange={e=>setForm({...form,modo:e.target.value as Meta["modoProgresso"]})}><option value="saldo_atual">Saldo atual da caixinha</option><option value="aportes_acumulados">Aportes acumulados para a meta</option></select></label>
      <label className="field-group"><span className="field-label">Prazo <small>(opcional)</small></span><input className="text-input" type="date" min={hojeLocal()} value={form.dataAlvo} onChange={e=>setForm({...form,dataAlvo:e.target.value})}/></label>
      <p className="caixinhas-note">A meta acompanha a caixinha selecionada. Registrar um aporte nesta tela é apenas um registro de acompanhamento e não movimenta automaticamente o saldo bancário ou da caixinha.</p>
      {erro&&<p className="metas-error" role="alert">{erro}</p>}<div className="caixinhas-modal__actions"><button className="button-secondary" type="button" onClick={()=>setModal(false)} disabled={salvando}>Cancelar</button><button className="button-primary" type="submit" disabled={salvando||!caixinhas.length}>{salvando?"Salvando...":"Salvar meta"}</button></div>
    </form></section></div>}
    {aporteMeta&&<div className="caixinhas-modal-backdrop" role="presentation"><section className="caixinhas-modal" role="dialog" aria-modal="true" aria-labelledby="aporte-title"><button className="caixinhas-modal__close" type="button" onClick={()=>setAporteMeta(null)} aria-label="Fechar"><FiX/></button><p className="caixinhas-modal__eyebrow">ACOMPANHAMENTO</p><h2 id="aporte-title">Registrar aporte</h2><p>Meta: <strong>{aporteMeta.meta.nome}</strong></p><form onSubmit={salvarAporte}><label className="field-group"><span className="field-label">Valor do aporte</span><input className="text-input" inputMode="decimal" value={valorAporte} onChange={e=>setValorAporte(dinheiroDigitado(e.target.value))} required placeholder="0,00"/></label><label className="field-group"><span className="field-label">Data</span><input className="text-input" type="date" max={hojeLocal()} value={dataAporte} onChange={e=>setDataAporte(e.target.value)} required/></label><p className="caixinhas-note">Este registro atualiza somente o progresso de aportes da meta. Para alterar o saldo da caixinha, registre a movimentação financeira correspondente.</p>{erro&&<p className="metas-error" role="alert">{erro}</p>}<div className="caixinhas-modal__actions"><button className="button-secondary" type="button" onClick={()=>setAporteMeta(null)} disabled={salvando}>Cancelar</button><button className="button-primary" type="submit" disabled={salvando}>{salvando?"Salvando...":"Registrar aporte"}</button></div></form></section></div>}
    {!embedded && <BottomNavigation active="/caixinhas"/>}
  </>;
}
