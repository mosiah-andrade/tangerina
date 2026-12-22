"use client";

import { useEffect, useMemo, useState } from "react";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { BottomNavigation } from "@/components/bottom-navigation";
import { BackNavigation } from "@/components/back-navigation";
import { AppBrand } from "@/components/app-brand";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import type {
  Alocacao,
  Auditoria,
  Caixinha,
  Conta,
  EfeitoSaldo,
  Movimento,
  TipoMovimento,
} from "@/lib/persistence/entities";
import {
  construirHistoricoMovimentos,
  type MovimentoDetalhado,
} from "@/lib/persistence/movimentos/historico";
import {
  FiActivity,
  FiArrowDownLeft,
  FiArrowUpRight,
  FiClock,
  FiFilter,
  FiEye,
  FiRepeat,
  FiSearch,
  FiTarget,
  FiX,
} from "react-icons/fi";

type FiltroTipo = "todos" | TipoMovimento;
type FiltroStatus = "todos" | Movimento["status"];

const tipos: Array<{ value: FiltroTipo; label: string }> = [
  { value: "todos", label: "Todos os tipos" },
  { value: "receita", label: "Receitas" },
  { value: "despesa", label: "Despesas" },
  { value: "transferencia_contas", label: "Transferências bancárias" },
  { value: "transferencia_caixinhas", label: "Transferências entre caixinhas" },
  { value: "retirada_caixinha", label: "Retiradas de caixinha" },
  { value: "saque_carteira", label: "Saques" },
  { value: "ajuste_conciliacao", label: "Ajustes de conciliação" },
];

function formatarData(data: string) {
  const [ano, mes, dia] = data.split("-").map(Number);
  if (!ano || !mes || !dia) return data;
  return new Intl.DateTimeFormat("pt-BR").format(new Date(ano, mes - 1, dia));
}

function rotuloTipo(tipo: TipoMovimento) {
  const item = tipos.find((opcao) => opcao.value === tipo);
  return item?.label.replace(/s$/, "") ?? "Movimentação";
}

function rotuloStatus(status: Movimento["status"]) {
  if (status === "confirmado") return "Concluída";
  if (status === "cancelado") return "Cancelada";
  return "Rascunho";
}

function descricaoMovimento(item: MovimentoDetalhado) {
  const { movimento, contaOrigem, contaDestino, caixinha } = item;
  if (movimento.tipo === "transferencia_contas") {
    return [
      contaOrigem ?? "Conta de origem",
      contaDestino ?? "Conta de destino",
    ].join(" → ");
  }
  if (movimento.tipo === "transferencia_caixinhas") {
    const saida = item.alocacoes.find(
      (alocacao) => alocacao.tipo === "transferencia_saida",
    );
    const entrada = item.alocacoes.find(
      (alocacao) => alocacao.tipo === "transferencia_entrada",
    );
    return `${saida?.nome ?? "Caixinha de origem"} → ${entrada?.nome ?? "Caixinha de destino"}`;
  }
  if (movimento.tipo === "retirada_caixinha") return caixinha ?? "Caixinha";
  if (movimento.tipo === "receita")
    return contaDestino ? `Entrada em ${contaDestino}` : "Entrada";
  if (movimento.tipo === "despesa")
    return contaOrigem ? `Saída de ${contaOrigem}` : "Saída";
  return contaOrigem ?? contaDestino ?? caixinha ?? "Movimentação financeira";
}

function iconeTipo(tipo: TipoMovimento) {
  if (tipo === "receita") return <FiArrowDownLeft aria-hidden="true" />;
  if (tipo === "despesa") return <FiArrowUpRight aria-hidden="true" />;
  if (tipo === "transferencia_contas" || tipo === "transferencia_caixinhas")
    return <FiRepeat aria-hidden="true" />;
  if (tipo === "retirada_caixinha") return <FiTarget aria-hidden="true" />;
  return <FiActivity aria-hidden="true" />;
}

function sinalValor(tipo: TipoMovimento) {
  if (tipo === "receita") return "+";
  if (tipo === "despesa") return "−";
  return "";
}

export function MovimentacoesHistorico() {
  const [itens, setItens] = useState<MovimentoDetalhado[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<FiltroTipo>("todos");
  const [conta, setConta] = useState("todas");
  const [caixinha, setCaixinha] = useState("todas");
  const [status, setStatus] = useState<FiltroStatus>("todos");
  const [dataInicial, setDataInicial] = useState("");
  const [dataFinal, setDataFinal] = useState("");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [selecionado, setSelecionado] = useState<MovimentoDetalhado | null>(
    null,
  );
  const detalheDialogRef = useDialogFocus<HTMLElement>(
    Boolean(selecionado),
    () => setSelecionado(null),
  );

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const db = getDatabase();
        await db.open();
        const [movimentos, contas, caixinhas, alocacoes, efeitos, auditorias] =
          await Promise.all([
            db.movimentos.toArray(),
            db.contas.toArray(),
            db.caixinhas.toArray(),
            db.alocacoes.toArray(),
            db.efeitosSaldo.toArray(),
            db.auditorias.toArray(),
          ]);
        const resultado = construirHistoricoMovimentos({
          movimentos: movimentos as Movimento[],
          contas: contas as Conta[],
          caixinhas: caixinhas as Caixinha[],
          alocacoes: alocacoes as Alocacao[],
          efeitos: efeitos as EfeitoSaldo[],
          auditorias: auditorias as Auditoria[],
        });
        if (ativo) setItens(resultado);
      } catch {
        if (ativo)
          setErro(
            "Não foi possível carregar seu histórico. Tente atualizar a página.",
          );
      }
    }
    void carregar();
    return () => {
      ativo = false;
    };
  }, []);

  const contasDisponiveis = useMemo(
    () =>
      [
        ...new Set(
          (itens ?? [])
            .flatMap((item) => [item.contaOrigem, item.contaDestino])
            .filter((nome): nome is string => Boolean(nome)),
        ),
      ].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [itens],
  );
  const caixinhasDisponiveis = useMemo(
    () =>
      [
        ...new Set(
          (itens ?? [])
            .flatMap((item) => [
              item.caixinha,
              ...item.alocacoes.map((alocacao) => alocacao.nome),
            ])
            .filter((nome): nome is string => Boolean(nome)),
        ),
      ].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [itens],
  );

  const filtrados = useMemo(() => {
    if (!itens) return [];
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return itens.filter((item) => {
      const movimento = item.movimento;
      if (tipo !== "todos" && movimento.tipo !== tipo) return false;
      if (status !== "todos" && movimento.status !== status) return false;
      if (
        conta !== "todas" &&
        item.contaOrigem !== conta &&
        item.contaDestino !== conta
      )
        return false;
      if (
        caixinha !== "todas" &&
        item.caixinha !== caixinha &&
        !item.alocacoes.some((alocacao) => alocacao.nome === caixinha)
      )
        return false;
      if (dataInicial && movimento.dataMovimento < dataInicial) return false;
      if (dataFinal && movimento.dataMovimento > dataFinal) return false;
      if (!termo) return true;
      const texto = [
        movimento.descricao,
        item.contaOrigem,
        item.contaDestino,
        item.caixinha,
        ...item.alocacoes.map((alocacao) => alocacao.nome),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return texto.includes(termo);
    });
  }, [itens, busca, tipo, status, conta, caixinha, dataInicial, dataFinal]);

  const temFiltros =
    tipo !== "todos" ||
    status !== "todos" ||
    conta !== "todas" ||
    caixinha !== "todas" ||
    Boolean(dataInicial || dataFinal || busca);
  function limparFiltros() {
    setBusca("");
    setTipo("todos");
    setStatus("todos");
    setConta("todas");
    setCaixinha("todas");
    setDataInicial("");
    setDataFinal("");
  }

  return (
    <>
      <main className="app-shell movimentacoes-page">
        <header className="app-header movimentacoes-header">
          <BackNavigation />
          <div className="movimentacoes-header-copy">
            <p className="movimentacoes-eyebrow">
              VISÃO COMPLETA DO SEU DINHEIRO
            </p>
            <h1>Movimentações</h1>
            <p className="movimentacoes-subtitle">
              Receitas, despesas e transferências em um só lugar.
            </p>
          </div>
          <AppBrand />
        </header>

        <section
          className="movimentacoes-toolbar"
          aria-label="Buscar movimentações"
        >
          <label className="movimentacoes-search">
            <FiSearch aria-hidden="true" />
            <input
              aria-label="Buscar por descrição, conta ou caixinha"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar por descrição, conta ou caixinha"
            />
          </label>
          <button
            className="movimentacoes-filter-toggle"
            type="button"
            onClick={() => setFiltrosAbertos((aberto) => !aberto)}
            aria-expanded={filtrosAbertos}
          >
            <FiFilter aria-hidden="true" /> Filtros
            {temFiltros ? <span className="movimentacoes-filter-dot" /> : null}
          </button>
        </section>

        {filtrosAbertos ? (
          <section
            className="movimentacoes-filters"
            aria-label="Filtros avançados"
          >
            <label>
              Tipo
              <select
                value={tipo}
                onChange={(event) => setTipo(event.target.value as FiltroTipo)}
              >
                {tipos.map((opcao) => (
                  <option key={opcao.value} value={opcao.value}>
                    {opcao.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as FiltroStatus)
                }
              >
                <option value="todos">Todos os status</option>
                <option value="confirmado">Concluídas</option>
                <option value="rascunho">Rascunhos</option>
                <option value="cancelado">Canceladas</option>
              </select>
            </label>
            <label>
              Conta
              <select
                value={conta}
                onChange={(event) => setConta(event.target.value)}
              >
                <option value="todas">Todas as contas</option>
                {contasDisponiveis.map((nome) => (
                  <option key={nome} value={nome}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Caixinha
              <select
                value={caixinha}
                onChange={(event) => setCaixinha(event.target.value)}
              >
                <option value="todas">Todas as caixinhas</option>
                {caixinhasDisponiveis.map((nome) => (
                  <option key={nome} value={nome}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              De
              <input
                type="date"
                value={dataInicial}
                max={dataFinal || undefined}
                onChange={(event) => setDataInicial(event.target.value)}
              />
            </label>
            <label>
              Até
              <input
                type="date"
                value={dataFinal}
                min={dataInicial || undefined}
                onChange={(event) => setDataFinal(event.target.value)}
              />
            </label>
            {temFiltros ? (
              <button
                type="button"
                className="movimentacoes-clear"
                onClick={limparFiltros}
              >
                Limpar filtros
              </button>
            ) : null}
          </section>
        ) : null}

        <section
          className="movimentacoes-results"
          aria-labelledby="movimentacoes-results-title"
        >
          <div className="movimentacoes-results-heading">
            <div>
              <p>HISTÓRICO FINANCEIRO</p>
              <h2 id="movimentacoes-results-title">Todas as movimentações</h2>
            </div>
            <span>
              {itens === null ? "…" : `${filtrados.length} de ${itens.length}`}
            </span>
          </div>

          {erro ? (
            <div className="movimentacoes-state" role="alert">
              {erro}
            </div>
          ) : itens === null ? (
            <div
              className="movimentacoes-state"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              Carregando movimentações…
            </div>
          ) : filtrados.length === 0 ? (
            <div className="movimentacoes-empty">
              <span>
                <FiClock size={23} />
              </span>
              <strong>
                {itens.length === 0
                  ? "Seu histórico começará aqui."
                  : "Nenhuma movimentação encontrada."}
              </strong>
              <p>
                {itens.length === 0
                  ? "Quando você registrar receitas, despesas ou transferências, elas aparecerão nesta tela."
                  : "Experimente alterar os filtros ou limpar a busca."}
              </p>
              {temFiltros ? (
                <button type="button" onClick={limparFiltros}>
                  Limpar filtros
                </button>
              ) : null}
            </div>
          ) : (
            <div className="movimentacoes-list">
              {filtrados.map((item) => {
                const movimento = item.movimento;
                const tipoClass =
                  movimento.tipo === "receita"
                    ? "income"
                    : movimento.tipo === "despesa"
                      ? "expense"
                      : "neutral";
                return (
                  <article className="movimentacao-card" key={movimento.id}>
                    <span className={`movimentacao-icon is-${tipoClass}`}>
                      {iconeTipo(movimento.tipo)}
                    </span>
                    <div className="movimentacao-main">
                      <div className="movimentacao-title-line">
                        <strong>{movimento.descricao}</strong>
                        <span
                          className={`movimentacao-status is-${movimento.status}`}
                        >
                          {rotuloStatus(movimento.status)}
                        </span>
                      </div>
                      <span className="movimentacao-meta">
                        {rotuloTipo(movimento.tipo)} ·{" "}
                        {formatarData(movimento.dataMovimento)} ·{" "}
                        {descricaoMovimento(item)}
                      </span>
                    </div>
                    <strong className={`movimentacao-value is-${tipoClass}`}>
                      {sinalValor(movimento.tipo)}
                      {formatMoneyFromCents(movimento.valorCentavos)}
                    </strong>
                    <button
                      type="button"
                      className="button-secondary movimentacao-details-button"
                      onClick={() => setSelecionado(item)}
                    >
                      <FiEye size={14} aria-hidden="true" /> Detalhes
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {selecionado ? (
        <div
          className="movimentacoes-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelecionado(null);
          }}
        >
          <section
            ref={detalheDialogRef}
            tabIndex={-1}
            className="movimentacoes-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="movimentacoes-modal-title"
          >
            <button
              className="movimentacoes-modal-close"
              type="button"
              onClick={() => setSelecionado(null)}
              aria-label="Fechar detalhes"
            >
              <FiX size={17} />
            </button>
            <p className="movimentacoes-modal-eyebrow">DETALHES DO REGISTRO</p>
            <h2 id="movimentacoes-modal-title">
              {selecionado.movimento.descricao}
            </h2>
            <div className="movimentacoes-detail-total">
              <span>
                {rotuloTipo(selecionado.movimento.tipo)} ·{" "}
                {formatarData(selecionado.movimento.dataMovimento)}
              </span>
              <strong>
                {sinalValor(selecionado.movimento.tipo)}
                {formatMoneyFromCents(selecionado.movimento.valorCentavos)}
              </strong>
              <small
                className={`movimentacao-status is-${selecionado.movimento.status}`}
              >
                {rotuloStatus(selecionado.movimento.status)}
              </small>
            </div>
            <dl className="movimentacoes-detail-grid">
              <div>
                <dt>Origem</dt>
                <dd>
                  {selecionado.contaOrigem ??
                    selecionado.alocacoes.find(
                      (a) => a.tipo === "transferencia_saida",
                    )?.nome ??
                    "—"}
                </dd>
              </div>
              <div>
                <dt>Destino</dt>
                <dd>
                  {selecionado.contaDestino ??
                    selecionado.alocacoes.find(
                      (a) => a.tipo === "transferencia_entrada",
                    )?.nome ??
                    selecionado.caixinha ??
                    "—"}
                </dd>
              </div>
              <div>
                <dt>Registrada em</dt>
                <dd>
                  {new Intl.DateTimeFormat("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(selecionado.movimento.createdAt))}
                </dd>
              </div>
              <div>
                <dt>Identificador</dt>
                <dd className="movimentacoes-id">{selecionado.movimento.id}</dd>
              </div>
              {selecionado.movimento.categoria ? (
                <div>
                  <dt>Categoria</dt>
                  <dd>{selecionado.movimento.categoria}</dd>
                </div>
              ) : null}
              {selecionado.movimento.motivoCancelamento ? (
                <div>
                  <dt>Motivo do cancelamento</dt>
                  <dd>{selecionado.movimento.motivoCancelamento}</dd>
                </div>
              ) : null}
            </dl>

            {selecionado.alocacoes.length ? (
              <div className="movimentacoes-detail-section">
                <h3>Caixinhas envolvidas</h3>
                {selecionado.alocacoes.map((alocacao, index) => (
                  <div
                    className="movimentacoes-detail-row"
                    key={`${alocacao.nome}-${alocacao.tipo}-${index}`}
                  >
                    <span>
                      {alocacao.nome}{" "}
                      <small>{alocacao.tipo.replaceAll("_", " ")}</small>
                    </span>
                    <strong>
                      {formatMoneyFromCents(alocacao.valorCentavos)}
                    </strong>
                  </div>
                ))}
              </div>
            ) : null}

            {selecionado.efeitos.length ? (
              <div className="movimentacoes-detail-section">
                <h3>Efeitos registrados</h3>
                {selecionado.efeitos.map((efeito, index) => (
                  <div
                    className="movimentacoes-detail-row"
                    key={`${efeito.nome}-${index}`}
                  >
                    <span>
                      {efeito.nome}{" "}
                      <small>
                        {efeito.tipoAlvo === "conta" ? "Conta" : "Caixinha"}
                      </small>
                    </span>
                    <strong>
                      {efeito.valorCentavosAssinado < 0 ? "−" : "+"}
                      {formatMoneyFromCents(
                        Math.abs(efeito.valorCentavosAssinado),
                      )}
                    </strong>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="movimentacoes-detail-section">
              <h3>Auditoria</h3>
              {selecionado.auditorias.length ? (
                selecionado.auditorias.map((auditoria) => (
                  <div className="movimentacoes-audit-row" key={auditoria.id}>
                    <strong>
                      {auditoria.acao === "criado"
                        ? "Registro criado"
                        : auditoria.acao === "editado"
                          ? "Registro editado"
                          : auditoria.acao === "cancelado"
                            ? "Registro cancelado"
                            : auditoria.acao}
                    </strong>
                    <span>
                      {new Intl.DateTimeFormat("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      }).format(new Date(auditoria.createdAt))}
                    </span>
                    {auditoria.motivo ? (
                      <small>{auditoria.motivo}</small>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="movimentacoes-no-audit">
                  Nenhum evento de auditoria vinculado.
                </p>
              )}
            </div>
            <button
              type="button"
              className="movimentacoes-modal-done"
              onClick={() => setSelecionado(null)}
            >
              Fechar detalhes
            </button>
          </section>
        </div>
      ) : null}
      <BottomNavigation active="/movimentacoes" />
    </>
  );
}
