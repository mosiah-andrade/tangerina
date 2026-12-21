"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowLeft, FiArrowRight, FiCalendar, FiDollarSign, FiFileText, FiTag } from "react-icons/fi";
import { BottomNavigation } from "@/components/bottom-navigation";
import { parseMoneyToCents } from "@/domain/finance/money";
import { getDatabase } from "@/lib/persistence/database";
import type { Conta } from "@/lib/persistence/entities";

function formatarValorDigitado(valor: string): string {
  const digitos = valor.replace(/\D/g, "");
  if (!digitos) return "";

  const centavos = Number(digitos);
  if (!Number.isSafeInteger(centavos)) return valor;

  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100);
}

function obterDataLocalHoje(): string {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

export type DespesaRascunho = {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  dataMovimento: string;
  contaOrigemId: string;
  idempotencyKey: string;
  contaPagarId?: string;
};

export function RegistrarDespesa() {
  const router = useRouter();
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");
  const [valor, setValor] = useState("");
  const [data, setData] = useState("");
  const [contas, setContas] = useState<Conta[]>([]);
  const [contaOrigemId, setContaOrigemId] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [campoComErro, setCampoComErro] = useState<"descricao" | "categoria" | "valor" | "conta" | null>(null);
  const erroRef = useRef<HTMLParagraphElement>(null);
  const [contaPagarId, setContaPagarId] = useState<string | undefined>();

  useEffect(() => {
    if (erro) erroRef.current?.focus();
  }, [erro]);

  useEffect(() => {
    let ativo = true;
    queueMicrotask(() => {
      if (ativo) setData(obterDataLocalHoje());
    });
    async function carregar() {
      try {
        const db = getDatabase();
        await db.open();
        const contasAtivas = await db.contas.filter((item) => item.ativa).toArray();
        if (!ativo) return;
        setContas(contasAtivas);
        const idPagamento = new URLSearchParams(window.location.search).get("contaPagarId");
        if (idPagamento) {
          const contaPagar = await db.contasPagar.get(idPagamento);
          if (!contaPagar || contaPagar.status !== "pendente") throw new Error("Esta conta não está mais pendente para pagamento.");
          setContaPagarId(contaPagar.id);
          setDescricao(contaPagar.descricao);
          setCategoria(contaPagar.categoria);
          setValor(formatarValorDigitado(String(contaPagar.valorCentavos)));
          setData(obterDataLocalHoje());
        }
        if (contasAtivas.length === 1) setContaOrigemId(contasAtivas[0].id);
      } catch {
        if (ativo) setErro("Não foi possível carregar as contas e caixinhas.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  function continuar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    setCampoComErro(null);
    let campoInvalido: "descricao" | "categoria" | "valor" | "conta" = "valor";
    try {
      const valorCentavos = parseMoneyToCents(valor.trim());
      if (!descricao.trim()) { campoInvalido = "descricao"; throw new Error("Informe uma descrição para a despesa."); }
      if (!categoria.trim()) { campoInvalido = "categoria"; throw new Error("Informe uma categoria para a despesa."); }
      if (valorCentavos <= 0) { campoInvalido = "valor"; throw new Error("Informe um valor maior que zero."); }
      if (!contaOrigemId) { campoInvalido = "conta"; throw new Error(contas.length ? "Selecione a origem do pagamento." : "Cadastre uma conta bancária ou carteira física ativa antes de registrar uma despesa."); }
      const rascunho: DespesaRascunho = {
        descricao: descricao.trim(),
        categoria: categoria.trim(),
        valorCentavos,
        dataMovimento: data,
        contaOrigemId,
        idempotencyKey: crypto.randomUUID(),
        ...(contaPagarId ? { contaPagarId } : {}),
      };
      sessionStorage.setItem("tangerina.despesa.rascunho", JSON.stringify(rascunho));
      router.push("/despesas/revisar");
    } catch (error) {
      setCampoComErro(campoInvalido);
      setErro(error instanceof Error ? error.message : "Informe os dados corretamente.");
    }
  }

  return <><main className="app-shell receita-page" data-testid={carregando ? undefined : "page-ready"}>
    <header className="receita-header"><Link className="receita-back" href="/dashboard" aria-label="Voltar ao início"><FiArrowLeft aria-hidden="true" /></Link><div><p className="receita-eyebrow">{contaPagarId ? "PAGAMENTO DE COMPROMISSO" : "NOVA MOVIMENTAÇÃO"}</p><h1>Registrar <em>despesa</em></h1></div></header>
    <div className="receita-layout">
      <section className="receita-hero"><span className="receita-hero__icon" aria-hidden="true"><FiDollarSign /></span><div><strong>Uma saída de dinheiro.</strong><p>Informe de onde o dinheiro saiu e confira tudo antes de confirmar.</p></div></section>
      <form className="receita-form" onSubmit={continuar}>
        <label className="field-group"><span className="field-label"><FiFileText aria-hidden="true" /> Descrição</span><input id="despesa-descricao" className="text-input" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Supermercado" aria-describedby={erro && campoComErro === "descricao" ? "despesa-erro" : undefined} aria-invalid={campoComErro === "descricao"} aria-errormessage={campoComErro === "descricao" && erro ? "despesa-erro" : undefined} required /></label>
        <label className="field-group"><span className="field-label"><FiTag aria-hidden="true" /> Categoria</span><input id="despesa-categoria" className="text-input" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ex.: Alimentação" aria-describedby={erro && campoComErro === "categoria" ? "despesa-erro" : undefined} aria-invalid={campoComErro === "categoria"} aria-errormessage={campoComErro === "categoria" && erro ? "despesa-erro" : undefined} required /></label>
        <label className="field-group"><span className="field-label"><FiDollarSign aria-hidden="true" /> Valor gasto</span><input id="despesa-valor" className="text-input receita-value-input" inputMode="numeric" value={valor} onChange={(e) => setValor(formatarValorDigitado(e.target.value))} placeholder="0,00" aria-describedby={erro && campoComErro === "valor" ? "despesa-valor-ajuda despesa-erro" : "despesa-valor-ajuda"} aria-invalid={campoComErro === "valor"} aria-errormessage={campoComErro === "valor" && erro ? "despesa-erro" : undefined} required /><span className="field-hint" id="despesa-valor-ajuda">Digite os números; os centavos são formatados automaticamente.</span></label>
        <label className="field-group"><span className="field-label">Conta ou carteira de origem</span><select id="despesa-conta" className="text-input" value={contaOrigemId} onChange={(e) => setContaOrigemId(e.target.value)} aria-describedby={erro && campoComErro === "conta" ? "despesa-erro" : undefined} aria-invalid={campoComErro === "conta"} aria-errormessage={campoComErro === "conta" && erro ? "despesa-erro" : undefined} disabled={carregando || contas.length === 0} required><option value="">{carregando ? "Carregando contas..." : contas.length === 0 ? "Nenhuma conta ou carteira ativa disponível" : "Selecione a origem do pagamento"}</option>{contas.map((item) => <option key={item.id} value={item.id}>{item.nome}{item.instituicao ? ` — ${item.instituicao}` : ""}{item.tipo === "carteira_fisica" ? " (Carteira física)" : " (Conta bancária)"}</option>)}</select></label>
        <label className="field-group"><span className="field-label"><FiCalendar aria-hidden="true" /> Data da despesa</span><input id="despesa-data" className="text-input" type="date" value={data} onChange={(e) => setData(e.target.value)} required /></label>
        {erro ? <p ref={erroRef} id="despesa-erro" className="modal-form-error" role="alert" aria-live="assertive" aria-atomic="true" tabIndex={-1}>{erro}</p> : null}
        <button className="button-primary receita-submit" type="submit">Continuar para confirmação <FiArrowRight /></button>
      </form>
      <aside className="receita-side"><section className="receita-side-card"><p className="receita-side-card__label">PRÓXIMA ETAPA</p><p className="receita-side-card__value">Confirmar</p><p className="receita-side-card__hint">Nada será alterado até a confirmação final.</p></section><p className="receita-note">Na próxima etapa, escolha quais caixinhas participarão da despesa e revise a distribuição antes de confirmar.</p></aside>
    </div>
  </main><BottomNavigation active="/movimentacoes" /></>;
}
