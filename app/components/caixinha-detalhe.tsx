"use client";

import { formatLocalDateISO } from "@/lib/dates";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  FiArrowLeft,
  FiCheck,
  FiEdit3,
  FiPlus,
  FiClock,
  FiArrowDownLeft,
  FiArrowUpRight,
  FiRepeat,
} from "react-icons/fi";
import { BottomNavigation } from "@/components/bottom-navigation";
import { getDatabase } from "@/lib/persistence/database";
import {
  listarCaixinhasComSaldo,
  type CaixinhaComSaldo,
} from "@/lib/persistence/caixinhas/listar";
import {
  atualizarRegraDistribuicao,
  criarRegraDistribuicao,
  listarRegrasDistribuicao,
} from "@/lib/persistence/distribuicao/regras";
import type {
  Alocacao,
  Auditoria,
  Movimento,
  RegraDistribuicao,
  TipoCalculoDistribuicao,
} from "@/lib/persistence/entities";
import { formatMoneyFromCents } from "@/lib/format-money";
import { parseMoneyToCents } from "@/domain/finance/money";
import { retirarDaCaixinha } from "@/lib/persistence/caixinhas/retirar";
import type { Meta } from "@/lib/persistence/entities";
import { criarMeta } from "@/lib/persistence/metas/criar";
import { editarMeta } from "@/lib/persistence/metas/editar";
import { arquivarMeta } from "@/lib/persistence/metas/arquivar";
import {
  obterProgressoMeta,
  type ProgressoMeta,
} from "@/lib/persistence/metas/progresso";
import { CaixinhaEvolucao } from "@/components/caixinha-evolucao";
import { useDialogFocus } from "@/hooks/use-dialog-focus";

type FormState = {
  id?: string;
  nome: string;
  tipoCalculo: TipoCalculoDistribuicao;
  valor: string;
};
const vazio: FormState = {
  nome: "",
  tipoCalculo: "percentual_receita_bruta",
  valor: "",
};

function descricao(regra: RegraDistribuicao) {
  if (regra.tipoCalculo === "valor_fixo")
    return "Valor fixo: " + formatMoneyFromCents(regra.valorFixoCentavos);
  const percentual = (regra.percentual / 100).toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
  });
  return regra.tipoCalculo === "percentual_receita_bruta"
    ? percentual + "% da receita bruta"
    : percentual + "% do saldo restante";
}

export function CaixinhaDetalhe() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [item, setItem] = useState<CaixinhaComSaldo | null>(null);
  const [regras, setRegras] = useState<RegraDistribuicao[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [progressoMeta, setProgressoMeta] = useState<ProgressoMeta | null>(
    null,
  );
  const [metaAberta, setMetaAberta] = useState(false);
  const [metaNome, setMetaNome] = useState("");
  const [metaAlvo, setMetaAlvo] = useState("");
  const [metaPrazo, setMetaPrazo] = useState("");
  const [metaModo, setMetaModo] =
    useState<Meta["modoProgresso"]>("saldo_atual");
  const [historico, setHistorico] = useState<
    Array<{ alocacao: Alocacao; movimento: Movimento; auditorias: Auditoria[] }>
  >([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [retiradaAberta, setRetiradaAberta] = useState(false);
  const [valorRetirada, setValorRetirada] = useState("");
  const [dataRetirada, setDataRetirada] = useState(formatLocalDateISO());
  const [retirando, setRetirando] = useState(false);
  const [erroRetirada, setErroRetirada] = useState<string | null>(null);

  const metaDialogRef = useDialogFocus<HTMLElement>(metaAberta, () => {
    if (!salvando) setMetaAberta(false);
  });
  const retiradaDialogRef = useDialogFocus<HTMLElement>(retiradaAberta, () => {
    if (!retirando) setRetiradaAberta(false);
  });
  const regraDialogRef = useDialogFocus<HTMLElement>(Boolean(form), () => {
    if (!salvando) setForm(null);
  });

  const carregar = useCallback(async () => {
    const db = getDatabase();
    await db.open();
    const [caixinhas, todasRegras, alocacoes] = await Promise.all([
      listarCaixinhasComSaldo(db),
      listarRegrasDistribuicao(db),
      db.alocacoes.where("caixinhaId").equals(id).toArray(),
    ]);
    setItem(caixinhas.find((atual) => atual.caixinha.id === id) ?? null);
    setRegras(todasRegras.filter((regra) => regra.caixinhaId === id));
    const metaAtual =
      (await db.metas
        .where("caixinhaId")
        .equals(id)
        .filter((m) => m.ativa)
        .first()) ?? null;
    setMeta(metaAtual);
    setProgressoMeta(
      metaAtual ? await obterProgressoMeta(db, metaAtual.id) : null,
    );
    const movimentos = await db.movimentos.bulkGet([
      ...new Set(alocacoes.map((a) => a.movimentoId)),
    ]);
    const ids = movimentos
      .filter((m): m is Movimento => Boolean(m))
      .map((m) => m.id);
    const auditorias = ids.length
      ? (await db.auditorias.toArray()).filter((a) =>
          ids.includes(a.entidadeId),
        )
      : [];
    setHistorico(
      alocacoes
        .flatMap((alocacao) => {
          const movimento = movimentos.find(
            (m) => m?.id === alocacao.movimentoId,
          );
          if (
            !movimento ||
            (movimento.tipo === "transferencia_caixinhas" &&
              alocacao.tipo === "ajuste")
          )
            return [];
          return [
            {
              alocacao,
              movimento,
              auditorias: auditorias.filter(
                (a) => a.entidadeId === movimento.id,
              ),
            },
          ];
        })
        .sort(
          (a, b) =>
            b.movimento.dataMovimento.localeCompare(
              a.movimento.dataMovimento,
            ) || b.alocacao.createdAt.localeCompare(a.alocacao.createdAt),
        ),
    );
  }, [id]);
  useEffect(() => {
    let ativo = true;
    async function iniciar() {
      try {
        await carregar();
      } catch {
        if (ativo) setErro("Não foi possível carregar esta caixinha.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void iniciar();
    return () => {
      ativo = false;
    };
  }, [carregar]);

  async function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form) return;
    setErro(null);
    if (!form.nome.trim() || !form.valor.trim()) {
      setErro("Preencha o nome e o valor da regra.");
      return;
    }
    try {
      setSalvando(true);
      const db = getDatabase();
      await db.open();
      const ordem = form.id
        ? undefined
        : regras.length
          ? Math.max(...regras.map((r) => r.ordem)) + 1
          : 1;
      const base =
        form.tipoCalculo === "valor_fixo"
          ? {
              nome: form.nome.trim(),
              tipoCalculo: form.tipoCalculo,
              valorFixoCentavos: parseMoneyToCents(form.valor),
            }
          : {
              nome: form.nome.trim(),
              tipoCalculo: form.tipoCalculo,
              percentual: Math.round(
                Number(form.valor.replace(",", ".")) * 100,
              ),
            };
      if (
        form.tipoCalculo !== "valor_fixo" &&
        (!Number.isFinite((base as { percentual?: number }).percentual) ||
          ((base as { percentual?: number }).percentual ?? 0) <= 0)
      ) {
        setErro("Informe um percentual válido.");
        return;
      }
      if (form.id) {
        await atualizarRegraDistribuicao(db, form.id, base);
      } else {
        await criarRegraDistribuicao(db, {
          ...base,
          caixinhaId: id,
          ordem: ordem!,
        });
      }
      setForm(null);
      await carregar();
    } catch {
      setErro("Não foi possível salvar a regra.");
    } finally {
      setSalvando(false);
    }
  }
  async function confirmarRetirada(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!item) return;
    setErroRetirada(null);
    try {
      const valorCentavos = parseMoneyToCents(valorRetirada.trim());
      if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) {
        setErroRetirada("Informe um valor maior que zero.");
        return;
      }
      if (valorCentavos > item.saldoAtualCentavos) {
        setErroRetirada(
          "O valor não pode superar o saldo disponível desta caixinha.",
        );
        return;
      }
      setRetirando(true);
      const db = getDatabase();
      await db.open();
      await retirarDaCaixinha(db, {
        caixinhaId: id,
        valorCentavos,
        dataMovimento: dataRetirada,
        idempotencyKey: crypto.randomUUID(),
      });
      setRetiradaAberta(false);
      setValorRetirada("");
      await carregar();
    } catch (error) {
      setErroRetirada(
        error instanceof Error
          ? error.message
          : "Não foi possível retirar o valor da caixinha.",
      );
    } finally {
      setRetirando(false);
    }
  }
  function abrirConfiguracaoMeta() {
    setMetaNome(meta?.nome ?? "");
    setMetaAlvo(
      meta ? (meta.valorAlvoCentavos / 100).toFixed(2).replace(".", ",") : "",
    );
    setMetaPrazo(meta?.dataAlvo ?? "");
    setMetaModo(meta?.modoProgresso ?? "saldo_atual");
    setErro(null);
    setMetaAberta(true);
  }
  async function salvarConfiguracaoMeta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    try {
      const alvo = parseMoneyToCents(metaAlvo);
      if (!metaNome.trim() || !Number.isSafeInteger(alvo) || alvo <= 0) {
        setErro("Informe o nome e um valor-alvo válido.");
        return;
      }
      setSalvando(true);
      const db = getDatabase();
      await db.open();
      const dados = {
        nome: metaNome.trim(),
        valorAlvoCentavos: alvo,
        ...(metaPrazo ? { dataAlvo: metaPrazo } : {}),
        modoProgresso: metaModo,
        caixinhaId: id,
      };
      if (meta) await editarMeta(db, meta.id, dados);
      else await criarMeta(db, dados);
      setMetaAberta(false);
      await carregar();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar a meta.",
      );
    } finally {
      setSalvando(false);
    }
  }
  async function removerMeta() {
    if (
      !meta ||
      !window.confirm(
        "Remover a meta desta caixinha? O histórico de aportes será preservado.",
      )
    )
      return;
    try {
      const db = getDatabase();
      await db.open();
      await arquivarMeta(db, meta.id);
      await carregar();
    } catch {
      setErro("Não foi possível remover a meta.");
    }
  }
  async function alternar(regra: RegraDistribuicao) {
    try {
      const db = getDatabase();
      await db.open();
      await atualizarRegraDistribuicao(db, regra.id, { ativa: !regra.ativa });
      await carregar();
    } catch {
      setErro("Não foi possível atualizar a regra.");
    }
  }

  if (carregando)
    return (
      <main className="app-shell caixinhas-page">
        <p className="receita-loading">Carregando caixinha…</p>
      </main>
    );
  if (!item)
    return (
      <main className="app-shell caixinhas-page">
        <Link href="/caixinhas">Voltar para caixinhas</Link>
        <p className="caixinhas-error">{erro ?? "Caixinha não encontrada."}</p>
      </main>
    );

  return (
    <>
      <main className="app-shell caixinhas-page">
        <header className="app-header">
          <Link href="/caixinhas" aria-label="Voltar para caixinhas">
            <FiArrowLeft />
          </Link>
        </header>
        <section className="dashboard-greeting caixinhas-intro">
          <p>CAIXINHA</p>
          <h1>{item.caixinha.nome}</h1>
          <span>
            {item.caixinha.descricao ??
              "Organize suas regras e acompanhe este valor."}
          </span>
        </section>
        <section className="balance-card caixinhas-total">
          <div className="balance-topline">
            <p className="balance-label">Saldo atual</p>
          </div>
          <strong className="balance-value">
            {formatMoneyFromCents(item.saldoAtualCentavos)}
          </strong>
        </section>
        <CaixinhaEvolucao caixinhaId={id} />
        <section
          className="caixinha-meta-summary"
          aria-labelledby="caixinha-meta-title"
        >
          <div className="caixinhas-section-heading">
            <h2 id="caixinha-meta-title">Meta da caixinha</h2>
            <button
              className="button-secondary"
              type="button"
              onClick={abrirConfiguracaoMeta}
            >
              {meta ? "Configurar meta" : "Definir meta"}
            </button>
          </div>
          {meta && progressoMeta ? (
            <>
              <div className="caixinha-meta-summary__top">
                <strong>{meta.nome}</strong>
                <span>
                  {formatMoneyFromCents(progressoMeta.valorAtualCentavos)} de{" "}
                  {formatMoneyFromCents(meta.valorAlvoCentavos)}
                </span>
              </div>
              <div
                className="meta-progress"
                role="progressbar"
                aria-label={"Progresso da meta " + meta.nome}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(
                  Math.min(100, progressoMeta.percentualConcluido),
                )}
              >
                <span
                  style={{
                    width:
                      Math.min(
                        100,
                        Math.max(0, progressoMeta.percentualConcluido),
                      ) + "%",
                  }}
                />
              </div>
              <div className="caixinha-meta-summary__foot">
                <strong>
                  {progressoMeta.percentualConcluido.toLocaleString("pt-BR", {
                    maximumFractionDigits: 1,
                  })}
                  % concluído
                </strong>
                <span>
                  {progressoMeta.concluida
                    ? "Objetivo alcançado"
                    : meta.dataAlvo
                      ? "Prazo: " +
                        new Date(
                          meta.dataAlvo + "T12:00:00",
                        ).toLocaleDateString("pt-BR")
                      : "Sem prazo definido"}
                </span>
              </div>
              <p className="caixinhas-note">
                Progresso calculado por{" "}
                {meta.modoProgresso === "saldo_atual"
                  ? "saldo atual da caixinha"
                  : "aportes acumulados"}
                .
              </p>
              <button
                className="caixinha-meta-summary__remove"
                type="button"
                onClick={() => void removerMeta()}
              >
                Remover meta
              </button>
            </>
          ) : (
            <p className="caixinha-historico__empty">
              Esta caixinha ainda não possui uma meta. Defina um objetivo para
              acompanhar o progresso aqui.
            </p>
          )}
        </section>
        {erro && (
          <p className="caixinhas-error" role="alert">
            {erro}
          </p>
        )}
        <section
          className="caixinha-historico"
          aria-labelledby="caixinha-historico-title"
        >
          <div className="caixinhas-section-heading">
            <h2 id="caixinha-historico-title">
              <FiClock /> Histórico
            </h2>
            <button
              className="button-secondary caixinhas-retirar-button"
              type="button"
              onClick={() => {
                setErroRetirada(null);
                setValorRetirada("");
                setDataRetirada(formatLocalDateISO());
                setRetiradaAberta(true);
              }}
              disabled={!item.caixinha.ativa || item.saldoAtualCentavos <= 0}
            >
              Retirar valor
            </button>
          </div>
          {historico.length === 0 ? (
            <p className="caixinha-historico__empty">
              As movimentações desta caixinha aparecerão aqui.
            </p>
          ) : (
            <ol className="caixinha-historico__lista">
              {historico.map(({ alocacao, movimento, auditorias: logs }) => {
                const entrada =
                  alocacao.tipo === "credito_receita" ||
                  alocacao.tipo === "transferencia_entrada" ||
                  (alocacao.tipo === "ajuste" && alocacao.valorCentavos > 0);
                const transferencia =
                  movimento.tipo === "transferencia_caixinhas";
                const titulo =
                  movimento.tipo === "retirada_caixinha"
                    ? "Retirada para saldo não alocado"
                    : transferencia
                      ? entrada
                        ? "Transferência recebida"
                        : "Transferência enviada"
                      : alocacao.tipo === "credito_receita"
                        ? "Entrada de receita"
                        : alocacao.tipo === "debito_despesa"
                          ? "Saída para despesa"
                          : alocacao.tipo === "ajuste"
                            ? "Ajuste de saldo"
                            : entrada
                              ? "Entrada"
                              : "Saída";
                const cancelado = movimento.status === "cancelado";
                return (
                  <li className="caixinha-historico__item" key={alocacao.id}>
                    <span
                      className={
                        cancelado
                          ? "caixinha-historico__icone caixinha-historico__icone--cancelado"
                          : entrada
                            ? "caixinha-historico__icone caixinha-historico__icone--entrada"
                            : "caixinha-historico__icone"
                      }
                    >
                      {transferencia ? (
                        <FiRepeat />
                      ) : entrada ? (
                        <FiArrowDownLeft />
                      ) : (
                        <FiArrowUpRight />
                      )}
                    </span>
                    <div className="caixinha-historico__conteudo">
                      <strong>{titulo}</strong>
                      <span>{movimento.descricao}</span>
                      <small>
                        {new Date(
                          movimento.dataMovimento + "T12:00:00",
                        ).toLocaleDateString("pt-BR")}{" "}
                        ·{" "}
                        {new Date(alocacao.createdAt).toLocaleString("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </small>
                      {logs
                        .filter(
                          (log) =>
                            log.acao === "editado" || log.acao === "cancelado",
                        )
                        .map((log) => (
                          <small
                            className="caixinha-historico__alteracao"
                            key={log.id}
                          >
                            {log.acao === "editado"
                              ? "Movimentação editada"
                              : "Movimentação cancelada"}{" "}
                            ·{" "}
                            {new Date(log.createdAt).toLocaleString("pt-BR", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </small>
                        ))}
                      {cancelado && <em>Cancelada</em>}
                    </div>
                    <strong
                      className={
                        entrada
                          ? "caixinha-historico__valor caixinha-historico__valor--entrada"
                          : "caixinha-historico__valor"
                      }
                    >
                      {entrada ? "+" : "−"}
                      {formatMoneyFromCents(Math.abs(alocacao.valorCentavos))}
                    </strong>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        <div className="caixinhas-section-heading">
          <h2>Regras de distribuição</h2>
          <button
            className="button-secondary caixinhas-add-small"
            type="button"
            onClick={() => setForm(vazio)}
          >
            <FiPlus /> Adicionar
          </button>
        </div>
        <p className="caixinhas-note">
          As regras criadas aqui já pertencem a esta caixinha e serão usadas
          como sugestões nas próximas receitas.
        </p>
        {regras.length === 0 ? (
          <section className="caixinhas-empty surface-card">
            <strong>Nenhuma regra nesta caixinha.</strong>
            <p>
              Adicione uma regra para automatizar sugestões de distribuição.
            </p>
          </section>
        ) : (
          <section className="caixinhas-lista caixinhas-bento">
            {regras.map((regra) => (
              <article
                className={
                  regra.ativa
                    ? "caixinha-card"
                    : "caixinha-card caixinha-card--inactive"
                }
                key={regra.id}
              >
                <div className="caixinha-card__main">
                  <div>
                    <strong>
                      {regra.ordem}. {regra.nome}
                    </strong>
                    <span className="caixinha-card__value">
                      {descricao(regra)}
                    </span>
                    <span
                      className={
                        regra.ativa
                          ? "caixinha-card__status"
                          : "caixinha-card__status caixinha-card__status--inactive"
                      }
                    >
                      {regra.ativa ? "Ativa" : "Inativa"}
                    </span>
                  </div>
                </div>
                <div className="caixinha-card__actions">
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        id: regra.id,
                        nome: regra.nome,
                        tipoCalculo: regra.tipoCalculo,
                        valor:
                          regra.tipoCalculo === "valor_fixo"
                            ? (regra.valorFixoCentavos / 100)
                                .toFixed(2)
                                .replace(".", ",")
                            : (regra.percentual / 100)
                                .toString()
                                .replace(".", ","),
                      })
                    }
                    aria-label={"Editar " + regra.nome}
                  >
                    <FiEdit3 />
                  </button>
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() => void alternar(regra)}
                  >
                    {regra.ativa ? "Desativar" : "Ativar"}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
      {metaAberta && (
        <div className="caixinhas-modal-backdrop">
          <section
            ref={metaDialogRef}
            tabIndex={-1}
            className="caixinhas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="meta-caixinha-title"
          >
            <button
              className="caixinhas-modal__close"
              type="button"
              onClick={() => setMetaAberta(false)}
              disabled={salvando}
              aria-label="Fechar"
            >
              ×
            </button>
            <p className="caixinhas-modal__eyebrow">CONFIGURAÇÃO DA CAIXINHA</p>
            <h2 id="meta-caixinha-title">
              {meta ? "Editar meta" : "Definir meta"}
            </h2>
            <form onSubmit={salvarConfiguracaoMeta}>
              <label className="field-group">
                <span className="field-label">Nome do objetivo</span>
                <input
                  className="text-input"
                  value={metaNome}
                  onChange={(e) => setMetaNome(e.target.value)}
                  required
                  placeholder="Ex.: Reserva de emergência"
                />
              </label>
              <label className="field-group">
                <span className="field-label">Valor-alvo</span>
                <input
                  className="text-input"
                  inputMode="decimal"
                  value={metaAlvo}
                  onChange={(e) => setMetaAlvo(e.target.value)}
                  required
                  placeholder="0,00"
                />
              </label>
              <label className="field-group">
                <span className="field-label">Prazo (opcional)</span>
                <input
                  className="text-input"
                  type="date"
                  value={metaPrazo}
                  onChange={(e) => setMetaPrazo(e.target.value)}
                />
              </label>
              <label className="field-group">
                <span className="field-label">Como acompanhar o progresso</span>
                <select
                  className="text-input"
                  value={metaModo}
                  onChange={(e) =>
                    setMetaModo(e.target.value as Meta["modoProgresso"])
                  }
                >
                  <option value="saldo_atual">Saldo atual da caixinha</option>
                  <option value="aportes_acumulados">
                    Total de aportes acumulados
                  </option>
                </select>
              </label>
              <p className="caixinhas-note">
                {metaModo === "saldo_atual"
                  ? "O progresso acompanha o saldo atual, incluindo entradas, saídas e transferências."
                  : "O progresso soma os aportes registrados para esta meta, sem diminuir quando houver retiradas."}
              </p>
              {erro && (
                <p className="caixinhas-error" role="alert">
                  {erro}
                </p>
              )}
              <div className="caixinhas-modal__actions">
                <button
                  className="button-secondary"
                  type="button"
                  onClick={() => setMetaAberta(false)}
                  disabled={salvando}
                >
                  Cancelar
                </button>
                <button
                  className="button-primary"
                  type="submit"
                  disabled={salvando}
                >
                  {salvando ? "Salvando..." : "Salvar meta"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {retiradaAberta && (
        <div className="caixinhas-modal-backdrop">
          <section
            ref={retiradaDialogRef}
            tabIndex={-1}
            className="caixinhas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="retirada-caixinha-title"
          >
            <p className="caixinhas-modal__eyebrow">LIBERAÇÃO DE SALDO</p>
            <h2 id="retirada-caixinha-title">Retirar da caixinha</h2>
            <p className="caixinhas-note">
              O valor será devolvido ao saldo não alocado. O saldo bancário e as
              regras de distribuição não serão alterados.
            </p>
            <form onSubmit={confirmarRetirada}>
              <div className="caixinhas-note">
                <strong>Saldo disponível</strong>
                <br />
                {formatMoneyFromCents(item.saldoAtualCentavos)}
              </div>
              <label className="field-group">
                <span className="field-label">Valor da retirada</span>
                <input
                  className="text-input"
                  inputMode="decimal"
                  value={valorRetirada}
                  onChange={(e) => setValorRetirada(e.target.value)}
                  placeholder="0,00"
                  required
                />
              </label>
              <label className="field-group">
                <span className="field-label">Data</span>
                <input
                  className="text-input"
                  type="date"
                  value={dataRetirada}
                  onChange={(e) => setDataRetirada(e.target.value)}
                  required
                />
              </label>
              {erroRetirada && (
                <p className="caixinhas-error" role="alert">
                  {erroRetirada}
                </p>
              )}
              <div className="caixinhas-modal__actions">
                <button
                  className="button-secondary"
                  type="button"
                  onClick={() => setRetiradaAberta(false)}
                  disabled={retirando}
                >
                  Cancelar
                </button>
                <button
                  className="button-primary"
                  type="submit"
                  disabled={retirando}
                >
                  {retirando ? "Retirando..." : "Confirmar retirada"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {form && (
        <div className="caixinhas-modal-backdrop">
          <section
            ref={regraDialogRef}
            tabIndex={-1}
            className="caixinhas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="regra-caixinha-title"
          >
            <p className="caixinhas-modal__eyebrow">DISTRIBUIÇÃO</p>
            <h2 id="regra-caixinha-title">
              {form.id ? "Editar regra" : "Nova regra"}
            </h2>
            <form onSubmit={salvar}>
              <label className="field-group">
                <span className="field-label">Nome</span>
                <input
                  className="text-input"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </label>
              <label className="field-group">
                <span className="field-label">Como calcular</span>
                <select
                  className="text-input"
                  value={form.tipoCalculo}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      tipoCalculo: e.target.value as TipoCalculoDistribuicao,
                    })
                  }
                >
                  <option value="valor_fixo">Valor fixo</option>
                  <option value="percentual_receita_bruta">
                    % da receita bruta
                  </option>
                  <option value="percentual_saldo_restante">
                    % do saldo restante
                  </option>
                </select>
              </label>
              <label className="field-group">
                <span className="field-label">
                  {form.tipoCalculo === "valor_fixo" ? "Valor" : "Percentual"}
                </span>
                <input
                  className="text-input"
                  inputMode="decimal"
                  value={form.valor}
                  onChange={(e) => setForm({ ...form, valor: e.target.value })}
                  placeholder={form.tipoCalculo === "valor_fixo" ? "0,00" : "0"}
                />
              </label>
              <div className="caixinhas-modal__actions">
                <button
                  className="button-secondary"
                  type="button"
                  onClick={() => setForm(null)}
                  disabled={salvando}
                >
                  Cancelar
                </button>
                <button
                  className="button-primary"
                  type="submit"
                  disabled={salvando}
                >
                  <FiCheck /> {salvando ? "Salvando..." : "Salvar regra"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      <BottomNavigation active="/caixinhas" />
    </>
  );
}
