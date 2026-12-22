"use client";

import { formatLocalDateISO } from "@/lib/dates";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  FiArchive,
  FiRepeat,
  FiBox,
  FiEdit3,
  FiPlus,
  FiX,
  FiArrowUpRight,
  FiCheckCircle,
} from "react-icons/fi";
import { BottomNavigation } from "@/components/bottom-navigation";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { formatMoneyFromCents } from "@/lib/format-money";
import { parseMoneyToCents } from "@/domain/finance/money";
import { getDatabase } from "@/lib/persistence/database";
import { arquivarCaixinha } from "@/lib/persistence/caixinhas/arquivar";
import { criarCaixinha } from "@/lib/persistence/caixinhas/criar";
import { editarCaixinha } from "@/lib/persistence/caixinhas/editar";
import {
  listarCaixinhasComSaldo,
  type CaixinhaComSaldo,
} from "@/lib/persistence/caixinhas/listar";
import { transferirEntreCaixinhas } from "@/lib/persistence/caixinhas/transferir";
import type { Meta } from "@/lib/persistence/entities";
import { criarMeta } from "@/lib/persistence/metas/criar";
import { editarMeta } from "@/lib/persistence/metas/editar";
import { arquivarMeta } from "@/lib/persistence/metas/arquivar";
import {
  obterProgressoMeta,
  type ProgressoMeta,
} from "@/lib/persistence/metas/progresso";

type FormState = {
  nome: string;
  descricao: string;
  saldo: string;
  metaAtiva: boolean;
  metaNome: string;
  metaAlvo: string;
  metaPrazo: string;
  metaModo: Meta["modoProgresso"];
};
type CaixinhaTela = CaixinhaComSaldo & {
  meta?: Meta;
  progressoMeta?: ProgressoMeta;
};

const initialForm: FormState = {
  nome: "",
  descricao: "",
  saldo: "0,00",
  metaAtiva: false,
  metaNome: "",
  metaAlvo: "",
  metaPrazo: "",
  metaModo: "saldo_atual",
};

export function Caixinhas({
  embedded = false,
  headerAddon,
}: {
  embedded?: boolean;
  headerAddon?: React.ReactNode;
}) {
  const [itens, setItens] = useState<CaixinhaTela[] | null>(null);
  const [form, setForm] = useState<FormState>(initialForm);
  const [editando, setEditando] = useState<string | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [mostrarTransferencia, setMostrarTransferencia] = useState(false);
  const [origemId, setOrigemId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [valorTransferencia, setValorTransferencia] = useState("0,00");
  const [dataTransferencia, setDataTransferencia] =
    useState(formatLocalDateISO());
  const [erroTransferencia, setErroTransferencia] = useState<string | null>(
    null,
  );
  const [transferindo, setTransferindo] = useState(false);

  const formularioDialogRef = useDialogFocus<HTMLElement>(mostrarForm, () => {
    if (!salvando) setMostrarForm(false);
  });
  const transferenciaDialogRef = useDialogFocus<HTMLElement>(
    mostrarTransferencia,
    () => {
      if (!transferindo) setMostrarTransferencia(false);
    },
  );

  async function carregar() {
    const db = getDatabase();
    await db.open();
    const caixinhas = await listarCaixinhasComSaldo(db);
    const enriquecidas = await Promise.all(
      caixinhas.map(async (item): Promise<CaixinhaTela> => {
        const meta = await db.metas
          .where("caixinhaId")
          .equals(item.caixinha.id)
          .filter((m) => m.ativa)
          .first();
        return meta
          ? {
              ...item,
              meta,
              progressoMeta: await obterProgressoMeta(db, meta.id),
            }
          : item;
      }),
    );
    setItens(enriquecidas);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("transferir") === "1") {
      abrirTransferencia();
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    async function carregarInicial() {
      try {
        const db = getDatabase();
        await db.open();
        const caixinhas = await listarCaixinhasComSaldo(db);
        const enriquecidas = await Promise.all(
          caixinhas.map(async (item): Promise<CaixinhaTela> => {
            const meta = await db.metas
              .where("caixinhaId")
              .equals(item.caixinha.id)
              .filter((m) => m.ativa)
              .first();
            return meta
              ? {
                  ...item,
                  meta,
                  progressoMeta: await obterProgressoMeta(db, meta.id),
                }
              : item;
          }),
        );
        if (ativo) setItens(enriquecidas);
      } catch {
        if (ativo) {
          setErro("Não foi possível carregar suas caixinhas.");
        }
      }
    }

    void carregarInicial();

    return () => {
      ativo = false;
    };
  }, []);

  const totalAlocado = useMemo(
    () =>
      itens
        ?.filter(({ caixinha }) => caixinha.ativa)
        .reduce((t, item) => t + item.saldoAtualCentavos, 0) ?? 0,
    [itens],
  );

  function abrirNova() {
    setForm(initialForm);
    setEditando(null);
    setErro(null);
    setMostrarForm(true);
  }

  function abrirEdicao(item: CaixinhaTela) {
    setForm({
      nome: item.caixinha.nome,
      descricao: item.caixinha.descricao ?? "",
      saldo: formatMoneyFromCents(item.caixinha.saldoInicialCentavos).replace(
        "R$ ",
        "",
      ),
      metaAtiva: Boolean(item.meta),
      metaNome: item.meta?.nome ?? "",
      metaAlvo: item.meta
        ? (item.meta.valorAlvoCentavos / 100).toFixed(2).replace(".", ",")
        : "",
      metaPrazo: item.meta?.dataAlvo ?? "",
      metaModo: item.meta?.modoProgresso ?? "saldo_atual",
    });
    setEditando(item.caixinha.id);
    setErro(null);
    setMostrarForm(true);
  }

  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.nome.trim()) {
      setErro("Informe um nome para a caixinha.");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const db = getDatabase();
      await db.open();
      let caixinhaId = editando;
      if (editando) {
        await editarCaixinha(db, editando, {
          nome: form.nome.trim(),
          descricao: form.descricao.trim() || null,
        });
      } else {
        const saldoInicialCentavos = parseMoneyToCents(form.saldo.trim());
        const criada = await criarCaixinha(db, {
          nome: form.nome.trim(),
          descricao: form.descricao.trim() || undefined,
          saldoInicialCentavos,
          dataSaldoInicial: formatLocalDateISO(),
        });
        caixinhaId = criada.id;
      }
      const metaExistente = caixinhaId
        ? await db.metas
            .where("caixinhaId")
            .equals(caixinhaId)
            .filter((m) => m.ativa)
            .first()
        : undefined;
      if (form.metaAtiva) {
        const valorAlvoCentavos = parseMoneyToCents(form.metaAlvo.trim());
        if (
          !form.metaNome.trim() ||
          !Number.isSafeInteger(valorAlvoCentavos) ||
          valorAlvoCentavos <= 0
        )
          throw new Error("Informe o nome e o valor-alvo da meta.");
        const dados = {
          nome: form.metaNome.trim(),
          valorAlvoCentavos,
          ...(form.metaPrazo ? { dataAlvo: form.metaPrazo } : {}),
          modoProgresso: form.metaModo,
          caixinhaId: caixinhaId!,
        };
        if (metaExistente) await editarMeta(db, metaExistente.id, dados);
        else await criarMeta(db, dados);
      } else if (metaExistente) {
        await arquivarMeta(db, metaExistente.id);
      }
      setMostrarForm(false);
      await carregar();
    } catch {
      setErro(
        "Não foi possível salvar a caixinha. Confira os dados e tente novamente.",
      );
    } finally {
      setSalvando(false);
    }
  }

  function abrirTransferencia() {
    setOrigemId("");
    setDestinoId("");
    setValorTransferencia("0,00");
    setDataTransferencia(formatLocalDateISO());
    setErroTransferencia(null);
    setMostrarTransferencia(true);
  }

  const origemSelecionada = itens?.find(
    (item) => item.caixinha.id === origemId,
  );
  const destinosDisponiveis =
    itens?.filter(
      (item) => item.caixinha.ativa && item.caixinha.id !== origemId,
    ) ?? [];

  async function confirmarTransferencia(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setErroTransferencia(null);
    try {
      const valorCentavos = parseMoneyToCents(valorTransferencia.trim());
      const db = getDatabase();
      await db.open();
      setTransferindo(true);
      await transferirEntreCaixinhas(db, {
        caixinhaOrigemId: origemId,
        caixinhaDestinoId: destinoId,
        valorCentavos,
        dataMovimento: dataTransferencia,
        idempotencyKey: crypto.randomUUID(),
      });
      setMostrarTransferencia(false);
      await carregar();
    } catch (error) {
      setErroTransferencia(
        error instanceof Error
          ? error.message
          : "Não foi possível realizar a transferência.",
      );
    } finally {
      setTransferindo(false);
    }
  }

  async function arquivar(id: string) {
    if (!window.confirm("Arquivar esta caixinha? Os dados serão preservados."))
      return;
    try {
      const db = getDatabase();
      await db.open();
      await arquivarCaixinha(db, id);
      await carregar();
    } catch {
      setErro("Não foi possível arquivar a caixinha.");
    }
  }

  return (
    <>
      <main className="app-shell caixinhas-page">
        <header className="welcome-brand" aria-label="Tangerina Financeiro">
          <Image
            src="/favicon.svg"
            alt=""
            width={56}
            height={56}
            priority
            className="welcome-brand__icon"
            unoptimized
          />
          <span className="welcome-brand__name">Tangerina</span>
        </header>
        {headerAddon}
        <section className="dashboard-greeting caixinhas-intro">
          <p>ORGANIZAÇÃO</p>
          <h1>
            Suas <em>caixinhas</em>
          </h1>
          <span>Organize seu dinheiro sem duplicar seu patrimônio.</span>
        </section>
        <section className="balance-card caixinhas-total">
          <div className="balance-topline">
            <p className="balance-label">Total alocado</p>
            <FiBox className="balance-eye" aria-hidden="true" />
          </div>
          <strong className="balance-value">
            {formatMoneyFromCents(totalAlocado)}
          </strong>
          <p className="balance-caption">
            Alocações virtuais dentro do seu patrimônio, não um novo saldo
            bancário.
          </p>
        </section>

        {erro && (
          <p className="caixinhas-error" role="alert">
            {erro}
          </p>
        )}
        <div className="caixinhas-section-heading">
          <h2>Suas caixinhas</h2>
          <div className="caixinhas-heading-actions">
            <button
              className="button-secondary"
              type="button"
              onClick={abrirTransferencia}
            >
              <FiRepeat /> Transferir
            </button>
            <button
              className="button-secondary caixinhas-add-small"
              onClick={abrirNova}
            >
              <FiPlus /> Adicionar
            </button>
          </div>
        </div>

        {itens === null && !erro ? (
          <section
            className="caixinhas-state"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="field-hint">Carregando suas caixinhas...</p>
          </section>
        ) : itens === null ? null : itens.length === 0 ? (
          <section className="caixinhas-empty surface-card">
            <span className="caixinhas-empty__icon">
              <FiBox size={22} />
            </span>
            <strong>Você ainda não criou uma caixinha.</strong>
            <p>
              Crie caixinhas para organizar partes do seu dinheiro por objetivo,
              sem duplicar seu saldo real.
            </p>
          </section>
        ) : (
          <section
            className="caixinhas-lista caixinhas-bento"
            aria-label="Caixinhas"
          >
            {itens.map((item) => (
              <article
                className={
                  item.caixinha.ativa
                    ? "caixinha-card"
                    : "caixinha-card caixinha-card--inactive"
                }
                key={item.caixinha.id}
              >
                <Link
                  className="caixinha-card__main"
                  href={`/caixinhas/${item.caixinha.id}`}
                >
                  <span className="caixinha-card__icon">
                    <FiBox size={19} />
                  </span>
                  <div>
                    <strong>{item.caixinha.nome}</strong>
                    {item.caixinha.descricao && (
                      <p>{item.caixinha.descricao}</p>
                    )}
                    <span className="caixinha-card__value">
                      {formatMoneyFromCents(item.saldoAtualCentavos)}
                    </span>
                    {item.meta && item.progressoMeta && (
                      <span
                        className={
                          item.progressoMeta.concluida
                            ? "caixinha-card__meta caixinha-card__meta--achieved"
                            : "caixinha-card__meta"
                        }
                      >
                        <strong>{item.meta.nome}</strong>
                        {item.progressoMeta.concluida && (
                          <span className="caixinha-card__meta-achieved">
                            <FiCheckCircle aria-hidden="true" /> Objetivo
                            alcançado
                          </span>
                        )}
                        <span>
                          {formatMoneyFromCents(
                            item.progressoMeta.valorAtualCentavos,
                          )}{" "}
                          de {formatMoneyFromCents(item.meta.valorAlvoCentavos)}
                        </span>
                        <span
                          className="meta-progress"
                          role="progressbar"
                          aria-label={"Progresso da meta " + item.meta.nome}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(
                            Math.min(
                              100,
                              item.progressoMeta.percentualConcluido,
                            ),
                          )}
                        >
                          <span
                            style={{
                              width:
                                Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    item.progressoMeta.percentualConcluido,
                                  ),
                                ) + "%",
                            }}
                          />
                        </span>
                      </span>
                    )}
                    <span
                      className={
                        item.caixinha.ativa
                          ? "caixinha-card__status"
                          : "caixinha-card__status caixinha-card__status--inactive"
                      }
                    >
                      {item.caixinha.ativa ? "Ativa" : "Arquivada"}
                    </span>
                    <span className="caixinha-card__hint">
                      Ver detalhes <FiArrowUpRight aria-hidden="true" />
                    </span>
                  </div>
                </Link>
                <div className="caixinha-card__actions">
                  <button
                    type="button"
                    onClick={() => abrirEdicao(item)}
                    aria-label={`Editar ${item.caixinha.nome}`}
                  >
                    <FiEdit3 />
                  </button>
                  {item.caixinha.ativa && (
                    <button
                      type="button"
                      onClick={() => void arquivar(item.caixinha.id)}
                      aria-label={`Arquivar ${item.caixinha.nome}`}
                    >
                      <FiArchive />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

        <button
          className="button-primary caixinhas-add"
          type="button"
          onClick={abrirNova}
        >
          <span>Adicionar caixinha</span>
          <FiPlus size={19} />
        </button>
      </main>

      {mostrarForm && (
        <div className="caixinhas-modal-backdrop" role="presentation">
          <section
            ref={formularioDialogRef}
            tabIndex={-1}
            className="caixinhas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="caixinha-form-title"
          >
            <button
              className="caixinhas-modal__close"
              type="button"
              onClick={() => setMostrarForm(false)}
              aria-label="Fechar"
            >
              <FiX />
            </button>
            <p className="caixinhas-modal__eyebrow">ORGANIZAÇÃO</p>
            <h2 id="caixinha-form-title">
              {editando ? "Editar caixinha" : "Nova caixinha"}
            </h2>
            <form onSubmit={salvar}>
              <label className="field-group">
                <span className="field-label">Nome</span>
                <input
                  className="text-input"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  placeholder="Ex.: Reserva de emergência"
                />
              </label>
              <label className="field-group">
                <span className="field-label">
                  Descrição <span className="field-hint">(opcional)</span>
                </span>
                <textarea
                  className="text-area"
                  value={form.descricao}
                  onChange={(e) =>
                    setForm({ ...form, descricao: e.target.value })
                  }
                  placeholder="Para que você está organizando este valor?"
                />
              </label>
              <section className="caixinha-meta-config">
                <label className="caixinha-meta-config__toggle">
                  <input
                    type="checkbox"
                    checked={form.metaAtiva}
                    onChange={(e) =>
                      setForm({ ...form, metaAtiva: e.target.checked })
                    }
                  />
                  <span>
                    <strong>Definir uma meta para esta caixinha</strong>
                    <small>
                      Acompanhe o valor-alvo diretamente no resumo da caixinha.
                    </small>
                  </span>
                </label>
                {form.metaAtiva && (
                  <div className="caixinha-meta-config__fields">
                    <label className="field-group">
                      <span className="field-label">Nome do objetivo</span>
                      <input
                        className="text-input"
                        value={form.metaNome}
                        onChange={(e) =>
                          setForm({ ...form, metaNome: e.target.value })
                        }
                        required
                        placeholder="Ex.: Reserva de emergência"
                      />
                    </label>
                    <label className="field-group">
                      <span className="field-label">Valor-alvo</span>
                      <input
                        className="text-input"
                        inputMode="decimal"
                        value={form.metaAlvo}
                        onChange={(e) =>
                          setForm({ ...form, metaAlvo: e.target.value })
                        }
                        required
                        placeholder="0,00"
                      />
                    </label>
                    <label className="field-group">
                      <span className="field-label">Prazo (opcional)</span>
                      <input
                        className="text-input"
                        type="date"
                        value={form.metaPrazo}
                        onChange={(e) =>
                          setForm({ ...form, metaPrazo: e.target.value })
                        }
                      />
                    </label>
                    <label className="field-group">
                      <span className="field-label">
                        Como acompanhar o progresso
                      </span>
                      <select
                        className="text-input"
                        value={form.metaModo}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            metaModo: e.target.value as Meta["modoProgresso"],
                          })
                        }
                      >
                        <option value="saldo_atual">
                          Saldo atual da caixinha
                        </option>
                        <option value="aportes_acumulados">
                          Total de aportes acumulados
                        </option>
                      </select>
                    </label>
                    <p className="caixinhas-note">
                      {form.metaModo === "saldo_atual"
                        ? "O progresso acompanha o saldo atual, incluindo entradas, saídas e transferências."
                        : "O progresso soma os aportes registrados para esta meta, sem diminuir quando houver retiradas."}
                    </p>
                  </div>
                )}
              </section>
              {!editando && (
                <label className="field-group">
                  <span className="field-label">Saldo inicial</span>
                  <input
                    className="text-input"
                    inputMode="decimal"
                    value={form.saldo}
                    onChange={(e) =>
                      setForm({ ...form, saldo: e.target.value })
                    }
                  />
                  <span className="field-hint">
                    Use vírgula para os centavos.
                  </span>
                </label>
              )}
              <p className="caixinhas-note">
                Caixinhas organizam seu patrimônio. O valor alocado não é somado
                novamente ao saldo das contas.
              </p>
              <div className="caixinhas-modal__actions">
                <button
                  className="button-secondary"
                  type="button"
                  onClick={() => setMostrarForm(false)}
                  disabled={salvando}
                >
                  Cancelar
                </button>
                <button
                  className="button-primary"
                  type="submit"
                  disabled={salvando}
                >
                  {salvando ? "Salvando..." : "Salvar caixinha"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {mostrarTransferencia && (
        <div className="caixinhas-modal-backdrop" role="presentation">
          <section
            ref={transferenciaDialogRef}
            tabIndex={-1}
            className="caixinhas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transferencia-title"
          >
            <button
              className="caixinhas-modal__close"
              type="button"
              onClick={() => setMostrarTransferencia(false)}
              aria-label="Fechar"
            >
              <FiX />
            </button>
            <p className="caixinhas-modal__eyebrow">MOVIMENTAÇÃO INTERNA</p>
            <h2 id="transferencia-title">Transferir entre caixinhas</h2>
            <form onSubmit={confirmarTransferencia}>
              <label className="field-group">
                <span className="field-label">1. De qual caixinha?</span>
                <select
                  className="text-input"
                  value={origemId}
                  onChange={(event) => {
                    setOrigemId(event.target.value);
                    setDestinoId("");
                    setErroTransferencia(null);
                  }}
                  required
                >
                  <option value="">Selecione a origem</option>
                  {(itens ?? [])
                    .filter((item) => item.caixinha.ativa)
                    .map((item) => (
                      <option
                        key={item.caixinha.id}
                        value={item.caixinha.id}
                        disabled={item.saldoAtualCentavos <= 0}
                      >
                        {item.caixinha.nome} —{" "}
                        {formatMoneyFromCents(item.saldoAtualCentavos)}
                        {item.saldoAtualCentavos <= 0
                          ? " (sem saldo disponível)"
                          : ""}
                      </option>
                    ))}
                </select>
                {origemSelecionada && (
                  <span className="field-hint">
                    Disponível para transferência:{" "}
                    {formatMoneyFromCents(
                      Math.max(0, origemSelecionada.saldoAtualCentavos),
                    )}
                  </span>
                )}
              </label>
              <label className="field-group">
                <span className="field-label">2. Para qual caixinha?</span>
                <select
                  className="text-input"
                  value={destinoId}
                  onChange={(event) => setDestinoId(event.target.value)}
                  required
                  disabled={!origemId}
                >
                  <option value="">
                    {origemId
                      ? "Selecione o destino"
                      : "Escolha primeiro a origem"}
                  </option>
                  {destinosDisponiveis.map((item) => (
                    <option key={item.caixinha.id} value={item.caixinha.id}>
                      {item.caixinha.nome} —{" "}
                      {formatMoneyFromCents(item.saldoAtualCentavos)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-group">
                <span className="field-label">Valor da transferência</span>
                <input
                  className="text-input transferencia-valor"
                  inputMode="decimal"
                  value={valorTransferencia}
                  onChange={(event) =>
                    setValorTransferencia(event.target.value)
                  }
                  required
                />
                {origemSelecionada &&
                  origemSelecionada.saldoAtualCentavos > 0 && (
                    <button
                      className="transferencia-tudo"
                      type="button"
                      aria-label="Preencher o valor com todo o saldo disponível"
                      onClick={() =>
                        setValorTransferencia(
                          (origemSelecionada.saldoAtualCentavos / 100)
                            .toFixed(2)
                            .replace(".", ","),
                        )
                      }
                    >
                      <span>Usar todo o saldo disponível</span>
                      <span aria-hidden="true">↗</span>
                    </button>
                  )}
              </label>
              <label className="field-group">
                <span className="field-label">Data</span>
                <input
                  className="text-input"
                  type="date"
                  value={dataTransferencia}
                  onChange={(event) => setDataTransferencia(event.target.value)}
                  required
                />
              </label>
              <p className="caixinhas-note">
                A transferência altera somente os saldos virtuais das caixinhas.
                Não movimenta suas contas bancárias nem altera seu patrimônio
                total.
              </p>
              {erroTransferencia && (
                <p className="caixinhas-error" role="alert">
                  {erroTransferencia}
                </p>
              )}
              <div className="caixinhas-modal__actions">
                <button
                  className="button-secondary"
                  type="button"
                  onClick={() => setMostrarTransferencia(false)}
                  disabled={transferindo}
                >
                  Cancelar
                </button>
                <button
                  className="button-primary"
                  type="submit"
                  disabled={transferindo || !origemId || !destinoId}
                >
                  {transferindo ? "Transferindo..." : "Confirmar transferência"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {!embedded && <BottomNavigation active="/caixinhas" />}
    </>
  );
}
