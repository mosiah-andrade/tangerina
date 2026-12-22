"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiArrowLeft,
  FiCalendar,
  FiCheck,
  FiClock,
  FiEdit2,
  FiFileText,
  FiPlus,
  FiRepeat,
  FiTag,
  FiXCircle,
  FiX,
} from "react-icons/fi";
import { BottomNavigation } from "@/components/bottom-navigation";
import { BackNavigation } from "@/components/back-navigation";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { formatMoneyFromCents } from "@/lib/format-money";
import { parseMoneyToCents } from "@/domain/finance/money";
import { getDatabase } from "@/lib/persistence/database";
import type {
  Auditoria,
  ContaPagar,
  FrequenciaRecorrencia,
  UnidadeRecorrenciaPersonalizada,
} from "@/lib/persistence/entities";
import { criarContaPagar } from "@/lib/persistence/contas-pagar/criar";
import { editarContaPagar } from "@/lib/persistence/contas-pagar/editar";
import { cancelarContaPagar } from "@/lib/persistence/contas-pagar/cancelar";
import { listarContasPagar } from "@/lib/persistence/contas-pagar/listar";
import { sincronizarContasComRepeticao } from "@/lib/persistence/contas-pagar/repeticao";

type Filtro = "todas" | "pendente" | "paga" | "cancelada";

function hojeLocal(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

function formatarValor(valor: string): string {
  const digitos = valor.replace(/\D/g, "");
  if (!digitos) return "";
  const centavos = Number(digitos);
  if (!Number.isSafeInteger(centavos)) return valor;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100);
}

function formatarData(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function ContasAPagar() {
  const [contas, setContas] = useState<ContaPagar[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("pendente");
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");
  const [valor, setValor] = useState("");
  const [vencimento, setVencimento] = useState(hojeLocal);
  const [repetir, setRepetir] = useState(false);
  const [frequencia, setFrequencia] = useState<FrequenciaRecorrencia>("mensal");
  const [intervalo, setIntervalo] = useState("2");
  const [unidade, setUnidade] =
    useState<UnidadeRecorrenciaPersonalizada>("meses");
  const [fimRepeticao, setFimRepeticao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [auditoriaAberta, setAuditoriaAberta] = useState(false);
  const [contaSelecionada, setContaSelecionada] = useState<ContaPagar | null>(
    null,
  );
  const [registrosAuditoria, setRegistrosAuditoria] = useState<Auditoria[]>([]);
  const [carregandoAuditoria, setCarregandoAuditoria] = useState(false);
  const [erroAuditoria, setErroAuditoria] = useState<string | null>(null);

  const detalheDialogRef = useDialogFocus<HTMLElement>(
    Boolean(contaSelecionada),
    () => setContaSelecionada(null),
  );
  const auditoriaDialogRef = useDialogFocus<HTMLElement>(auditoriaAberta, () =>
    setAuditoriaAberta(false),
  );
  const cadastroDialogRef = useDialogFocus<HTMLElement>(modalAberto, () => {
    if (!salvando) setModalAberto(false);
  });

  const carregar = useCallback(async () => {
    try {
      const db = getDatabase();
      await db.open();
      await sincronizarContasComRepeticao(db, hojeLocal());
      setContas(await listarContasPagar(db));
      setErroCarregamento(null);
    } catch {
      setErroCarregamento(
        "Não foi possível acessar suas contas a pagar neste dispositivo.",
      );
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    async function carregarInicial() {
      try {
        const db = getDatabase();
        await db.open();
        await sincronizarContasComRepeticao(db, hojeLocal());
        const registros = await listarContasPagar(db);
        if (ativo) {
          setContas(registros);
          setErroCarregamento(null);
        }
      } catch {
        if (ativo) {
          setErroCarregamento(
            "Não foi possível acessar suas contas a pagar neste dispositivo.",
          );
        }
      }
    }

    void carregarInicial();
    return () => {
      ativo = false;
    };
  }, []);

  async function abrirAuditoria() {
    setAuditoriaAberta(true);
    setRegistrosAuditoria([]);
    setErroAuditoria(null);
    setCarregandoAuditoria(true);
    try {
      const db = getDatabase();
      await db.open();
      const registros = await db.auditorias
        .where("entidadeTipo")
        .equals("contasPagar")
        .toArray();
      registros.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setRegistrosAuditoria(registros);
    } catch {
      setErroAuditoria(
        "Não foi possível carregar a auditoria das contas a pagar.",
      );
    } finally {
      setCarregandoAuditoria(false);
    }
  }

  function formatarDataHora(data: string): string {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(data));
  }

  function valorAuditoria(
    snapshot: Auditoria["antes"] | Auditoria["depois"],
    campo: string,
  ): string {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot))
      return "—";
    const valor = snapshot[campo];
    if (campo === "valorCentavos" && typeof valor === "number")
      return formatMoneyFromCents(valor);
    if (campo === "dataVencimento" && typeof valor === "string")
      return formatarData(valor);
    if (
      campo === "repeticao" &&
      typeof valor === "object" &&
      valor !== null &&
      !Array.isArray(valor)
    ) {
      const config = valor as {
        ativa?: boolean;
        frequencia?: string;
        intervaloPersonalizado?: number;
        unidadePersonalizada?: string;
      };
      if (!config.ativa) return "Repetição desativada";
      const nomes: Record<string, string> = {
        semanal: "semanal",
        mensal: "mensal",
        anual: "anual",
        dias: "dia(s)",
        semanas: "semana(s)",
        meses: "mês(es)",
        anos: "ano(s)",
      };
      return config.frequencia === "personalizada"
        ? `A cada ${config.intervaloPersonalizado} ${nomes[config.unidadePersonalizada ?? "dias"]}`
        : `Repetição ${nomes[config.frequencia ?? "mensal"]}`;
    }
    return typeof valor === "string" ? valor : "—";
  }

  const gruposContas = useMemo(() => {
    if (!contas) return [];
    return contas
      .filter((conta) => !conta.contaOrigemRepeticaoId)
      .map((origem) => {
        const ocorrencias = contas
          .filter((conta) => conta.contaOrigemRepeticaoId === origem.id)
          .sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
        const recorrente = Boolean(
          origem.repeticao?.ativa || ocorrencias.length,
        );
        const registros = recorrente ? [origem, ...ocorrencias] : [origem];
        const visiveis = registros.filter(
          (conta) => filtro === "todas" || conta.status === filtro,
        );
        return { origem, ocorrencias, recorrente, visiveis };
      })
      .filter((grupo) => grupo.visiveis.length > 0);
  }, [contas, filtro]);

  const quantidadeRegistrosFiltrados = gruposContas.reduce(
    (total, grupo) => total + grupo.visiveis.length,
    0,
  );

  function totalOcorrenciasDefinidas(conta: ContaPagar): number | null {
    const config = conta.repeticao;
    if (!config?.ativa || !config.dataFim) return null;
    const [ano, mes, dia] = conta.dataVencimento.split("-").map(Number);
    const inicio = new Date(Date.UTC(ano, mes - 1, dia));
    const fim = new Date(config.dataFim + "T00:00:00Z");
    if (fim < inicio) return 1;
    let total = 1;
    for (let indice = 1; indice < 10000; indice++) {
      let proxima: Date;
      if (config.frequencia === "semanal") {
        proxima = new Date(inicio.getTime() + indice * 7 * 86400000);
      } else if (
        config.frequencia === "mensal" ||
        config.frequencia === "anual" ||
        (config.frequencia === "personalizada" &&
          (config.unidadePersonalizada === "meses" ||
            config.unidadePersonalizada === "anos"))
      ) {
        const meses =
          config.frequencia === "mensal"
            ? indice
            : config.frequencia === "anual"
              ? indice * 12
              : indice *
                (config.intervaloPersonalizado ?? 1) *
                (config.unidadePersonalizada === "anos" ? 12 : 1);
        const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1));
        const ultimoDia = new Date(
          Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
        ).getUTCDate();
        proxima = new Date(
          Date.UTC(
            alvo.getUTCFullYear(),
            alvo.getUTCMonth(),
            Math.min(dia, ultimoDia),
          ),
        );
      } else {
        const dias =
          config.frequencia === "personalizada" &&
          config.unidadePersonalizada === "dias"
            ? indice * (config.intervaloPersonalizado ?? 1)
            : indice * (config.intervaloPersonalizado ?? 1) * 7;
        proxima = new Date(inicio.getTime() + dias * 86400000);
      }
      if (proxima > fim) break;
      total++;
    }
    return total;
  }

  const pendentes = useMemo(
    () => (contas ?? []).filter((conta) => conta.status === "pendente"),
    [contas],
  );
  const totalPendente = pendentes.reduce(
    (total, conta) => total + conta.valorCentavos,
    0,
  );
  const totalVencido = pendentes
    .filter((conta) => conta.dataVencimento < hojeLocal())
    .reduce((total, conta) => total + conta.valorCentavos, 0);
  const editandoOcorrenciaAutomatica = Boolean(
    editandoId &&
    contas?.find((conta) => conta.id === editandoId)?.contaOrigemRepeticaoId,
  );

  function abrirNovo() {
    setEditandoId(null);
    setDescricao("");
    setCategoria("");
    setValor("");
    setVencimento(hojeLocal());
    setRepetir(false);
    setFrequencia("mensal");
    setIntervalo("2");
    setUnidade("meses");
    setFimRepeticao("");
    setErro(null);
    setModalAberto(true);
  }

  function abrirEdicao(conta: ContaPagar) {
    if (conta.status !== "pendente") return;
    setEditandoId(conta.id);
    setDescricao(conta.descricao);
    setCategoria(conta.categoria);
    setValor(formatarValor(String(conta.valorCentavos)));
    setVencimento(conta.dataVencimento);
    setRepetir(Boolean(conta.repeticao?.ativa));
    setFrequencia(conta.repeticao?.frequencia ?? "mensal");
    setIntervalo(String(conta.repeticao?.intervaloPersonalizado ?? 2));
    setUnidade(conta.repeticao?.unidadePersonalizada ?? "meses");
    setFimRepeticao(conta.repeticao?.dataFim ?? "");
    setErro(null);
    setModalAberto(true);
  }

  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    let valorCentavos: number;
    try {
      valorCentavos = parseMoneyToCents(valor.trim());
      if (!descricao.trim()) throw new Error("Informe uma descrição.");
      if (!categoria.trim()) throw new Error("Informe uma categoria.");
      if (valorCentavos <= 0)
        throw new Error("Informe um valor maior que zero.");
      if (!vencimento) throw new Error("Informe o vencimento.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Confira os dados informados.");
      return;
    }

    setSalvando(true);
    try {
      const db = getDatabase();
      await db.open();
      const dados = {
        descricao: descricao.trim(),
        categoria: categoria.trim(),
        valorCentavos,
        dataVencimento: vencimento,
        ...(repetir
          ? {
              repeticao: {
                ativa: true,
                frequencia,
                ...(frequencia === "personalizada"
                  ? {
                      intervaloPersonalizado: Number(intervalo),
                      unidadePersonalizada: unidade,
                    }
                  : {}),
                ...(fimRepeticao ? { dataFim: fimRepeticao } : {}),
              },
            }
          : {}),
      };
      if (editandoId) {
        const atualizada = await editarContaPagar(db, editandoId, dados);
        if (!atualizada)
          throw new Error(
            "Esta conta não está mais pendente e não pode ser editada.",
          );
      } else {
        await criarContaPagar(db, dados);
      }
      setModalAberto(false);
      await carregar();
    } catch (e) {
      setErro(
        e instanceof Error ? e.message : "Não foi possível salvar a conta.",
      );
    } finally {
      setSalvando(false);
    }
  }

  async function cancelar(conta: ContaPagar) {
    if (conta.status !== "pendente") return;
    if (
      !window.confirm(
        `Cancelar "${conta.descricao}"? O registro será preservado no histórico.`,
      )
    )
      return;
    try {
      const db = getDatabase();
      await db.open();
      await cancelarContaPagar(db, conta.id);
      await carregar();
    } catch {
      setErroCarregamento(
        "Não foi possível cancelar a conta. Tente novamente.",
      );
    }
  }

  return (
    <>
      <main className="app-shell contas-pagar-page">
        <header className="contas-pagar-header">
          <BackNavigation />
          <div>
            <p className="receita-eyebrow">ORGANIZE SEUS COMPROMISSOS</p>
            <h1>
              Contas <em>a pagar</em>
            </h1>
          </div>
        </header>

        <section className="contas-pagar-intro">
          <span className="contas-pagar-intro__icon">
            <FiCalendar />
          </span>
          <div>
            <strong>Seus próximos vencimentos.</strong>
            <p>
              Cadastre compromissos e acompanhe o que ainda precisa ser pago.
            </p>
          </div>
          <button className="button-primary" type="button" onClick={abrirNovo}>
            <FiPlus aria-hidden="true" /> Nova conta
          </button>
        </section>

        <section
          className="contas-pagar-resumo"
          aria-label="Resumo de contas pendentes"
        >
          <article className="contas-pagar-resumo__card">
            <span>Total pendente</span>
            <strong>{formatMoneyFromCents(totalPendente)}</strong>
            <small>
              {pendentes.length}{" "}
              {pendentes.length === 1 ? "compromisso" : "compromissos"}
            </small>
          </article>
          <article className="contas-pagar-resumo__card contas-pagar-resumo__card--overdue">
            <span>Valor vencido</span>
            <strong>{formatMoneyFromCents(totalVencido)}</strong>
            <small>Permanece pendente até regularização manual</small>
          </article>
        </section>

        <section className="contas-pagar-list-section">
          <div className="contas-pagar-list-heading">
            <div>
              <p>ACOMPANHAMENTO</p>
              <h2>Seus compromissos</h2>
            </div>
            <div className="contas-pagar-list-heading__actions">
              <span>{quantidadeRegistrosFiltrados} registros</span>
              <button
                type="button"
                className="button-secondary"
                onClick={() => void abrirAuditoria()}
              >
                <FiFileText /> Auditoria geral
              </button>
            </div>
          </div>
          <div
            className="contas-pagar-filtros"
            role="group"
            aria-label="Filtrar contas"
          >
            {(
              [
                ["pendente", "Pendentes"],
                ["todas", "Todas"],
                ["paga", "Pagas"],
                ["cancelada", "Canceladas"],
              ] as [Filtro, string][]
            ).map(([valorFiltro, rotulo]) => (
              <button
                key={valorFiltro}
                type="button"
                className={
                  filtro === valorFiltro
                    ? "contas-pagar-filtro is-active"
                    : "contas-pagar-filtro"
                }
                aria-pressed={filtro === valorFiltro}
                onClick={() => setFiltro(valorFiltro)}
              >
                {rotulo}
              </button>
            ))}
          </div>

          {erroCarregamento ? (
            <div className="contas-pagar-empty" role="alert">
              <strong>Não foi possível carregar os compromissos.</strong>
              <p>{erroCarregamento}</p>
              <button
                className="button-secondary"
                type="button"
                onClick={() => void carregar()}
              >
                Tentar novamente
              </button>
            </div>
          ) : contas === null ? (
            <div
              className="contas-pagar-empty"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              Carregando seus compromissos...
            </div>
          ) : gruposContas.length === 0 ? (
            <div className="contas-pagar-empty">
              <span>
                <FiCalendar />
              </span>
              <strong>
                {filtro === "pendente"
                  ? "Nenhuma conta pendente."
                  : "Nenhum compromisso por aqui."}
              </strong>
              <p>
                {filtro === "pendente"
                  ? "Cadastre um compromisso para acompanhar seu próximo vencimento."
                  : "Quando houver registros nesta categoria, eles aparecerão aqui."}
              </p>
              {filtro === "pendente" ? (
                <button
                  className="button-primary"
                  type="button"
                  onClick={abrirNovo}
                >
                  <FiPlus /> Cadastrar conta
                </button>
              ) : null}
            </div>
          ) : (
            <div className="contas-pagar-lista">
              {gruposContas.map(
                ({ origem, ocorrencias, recorrente, visiveis }) => {
                  const conta = origem;
                  const vencida =
                    conta.status === "pendente" &&
                    conta.dataVencimento < hojeLocal();
                  const total = totalOcorrenciasDefinidas(conta);
                  const todasOcorrencias = [conta, ...ocorrencias];
                  const concluidas = todasOcorrencias.filter(
                    (item) => item.status === "paga",
                  ).length;
                  const progresso = total
                    ? Math.min(100, Math.round((concluidas / total) * 100))
                    : null;
                  const ocorrenciasVisiveis = visiveis.filter(
                    (item) => item.id !== conta.id,
                  );
                  return (
                    <article
                      className={
                        vencida
                          ? "conta-pagar-card is-overdue"
                          : "conta-pagar-card"
                      }
                      key={conta.id}
                    >
                      <div className="conta-pagar-card__main">
                        <span className="conta-pagar-card__icon">
                          <FiCalendar />
                        </span>
                        <div className="conta-pagar-card__copy">
                          <strong>{conta.descricao}</strong>
                          <span>
                            <FiTag /> {conta.categoria}
                          </span>
                          <small>
                            <FiClock /> Vencimento:{" "}
                            {formatarData(conta.dataVencimento)}
                          </small>
                          {recorrente ? (
                            <small>
                              <FiRepeat /> Repetição ativa
                            </small>
                          ) : null}
                          {recorrente ? (
                            <small>
                              {total
                                ? concluidas +
                                  " de " +
                                  total +
                                  " parcelas pagas"
                                : concluidas +
                                  " ocorrências pagas · sem data final"}
                            </small>
                          ) : null}
                          {recorrente && total ? (
                            <div
                              className="contas-pagar-progresso"
                              role="group"
                              aria-label={`Progresso da recorrência: ${concluidas} de ${total} parcelas pagas`}
                            >
                              <div
                                className="contas-pagar-progresso__trilho"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={total}
                                aria-valuenow={concluidas}
                                aria-label="Parcelas pagas"
                              >
                                <span style={{ width: progresso + "%" }} />
                              </div>
                              <small>{progresso}% concluído</small>
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="conta-pagar-card__side">
                        <strong>
                          {formatMoneyFromCents(conta.valorCentavos)}
                        </strong>
                        <button
                          type="button"
                          className="button-secondary"
                          aria-label={"Ver detalhes de " + conta.descricao}
                          onClick={() => setContaSelecionada(conta)}
                        >
                          Ver detalhes
                        </button>
                        <span
                          className={
                            vencida
                              ? "conta-pagar-status is-overdue"
                              : "conta-pagar-status is-" + conta.status
                          }
                        >
                          {vencida
                            ? "Vencida"
                            : conta.status === "pendente"
                              ? "Pendente"
                              : conta.status === "paga"
                                ? "Paga"
                                : "Cancelada"}
                        </span>
                        {conta.status === "pendente" ? (
                          <div
                            className="conta-pagar-card__actions"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Link
                              className="button-primary"
                              href={
                                "/despesas?contaPagarId=" +
                                encodeURIComponent(conta.id)
                              }
                            >
                              <FiCheck /> Registrar pagamento
                            </Link>
                            <button
                              type="button"
                              className="button-secondary"
                              onClick={() => abrirEdicao(conta)}
                            >
                              <FiEdit2 /> Editar
                            </button>
                            <button
                              type="button"
                              className="conta-pagar-cancel"
                              onClick={() => void cancelar(conta)}
                              aria-label={"Cancelar " + conta.descricao}
                            >
                              <FiXCircle /> Cancelar
                            </button>
                          </div>
                        ) : null}
                      </div>
                      {recorrente ? (
                        <details
                          className="contas-pagar-recorrencia"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <summary>
                            Ver próximas ocorrências (
                            {ocorrenciasVisiveis.length})
                          </summary>
                          <div className="contas-pagar-recorrencia__lista">
                            {ocorrenciasVisiveis.length === 0 ? (
                              <p>
                                Nenhuma ocorrência corresponde ao filtro atual.
                              </p>
                            ) : (
                              ocorrenciasVisiveis.map((item, indice) => {
                                const itemVencida =
                                  item.status === "pendente" &&
                                  item.dataVencimento < hojeLocal();
                                return (
                                  <article
                                    className="contas-pagar-recorrencia__item"
                                    key={item.id}
                                  >
                                    <div>
                                      <strong>
                                        {total
                                          ? "Ocorrência " +
                                            (ocorrencias.indexOf(item) + 2) +
                                            " de " +
                                            total
                                          : "Ocorrência " + (indice + 2)}
                                      </strong>
                                      <small>
                                        {formatarData(item.dataVencimento)}
                                      </small>
                                      <button
                                        type="button"
                                        className="button-secondary"
                                        aria-label={
                                          "Ver detalhes da ocorrência " +
                                          (indice + 2)
                                        }
                                        onClick={() =>
                                          setContaSelecionada(item)
                                        }
                                      >
                                        Ver detalhes
                                      </button>
                                    </div>
                                    <div>
                                      <strong>
                                        {formatMoneyFromCents(
                                          item.valorCentavos,
                                        )}
                                      </strong>
                                      <span
                                        className={
                                          itemVencida
                                            ? "conta-pagar-status is-overdue"
                                            : "conta-pagar-status is-" +
                                              item.status
                                        }
                                      >
                                        {itemVencida
                                          ? "Vencida"
                                          : item.status === "pendente"
                                            ? "Pendente"
                                            : item.status === "paga"
                                              ? "Paga"
                                              : "Cancelada"}
                                      </span>
                                    </div>
                                    {item.status === "pendente" ? (
                                      <div className="conta-pagar-card__actions">
                                        <Link
                                          className="button-primary"
                                          href={
                                            "/despesas?contaPagarId=" +
                                            encodeURIComponent(item.id)
                                          }
                                        >
                                          <FiCheck /> Registrar pagamento
                                        </Link>
                                        <button
                                          type="button"
                                          className="button-secondary"
                                          onClick={() => abrirEdicao(item)}
                                        >
                                          <FiEdit2 /> Editar
                                        </button>
                                        <button
                                          type="button"
                                          className="conta-pagar-cancel"
                                          onClick={() => void cancelar(item)}
                                        >
                                          <FiXCircle /> Cancelar
                                        </button>
                                      </div>
                                    ) : null}
                                  </article>
                                );
                              })
                            )}
                          </div>
                        </details>
                      ) : null}
                    </article>
                  );
                },
              )}
            </div>
          )}
        </section>

        <p className="contas-pagar-aviso">
          Cadastrar um compromisso não altera seus saldos. O registro de
          pagamento será tratado em uma etapa própria, com confirmação
          explícita.
        </p>
      </main>

      {contaSelecionada ? (
        <div
          className="contas-pagar-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setContaSelecionada(null);
          }}
        >
          <section
            ref={detalheDialogRef}
            tabIndex={-1}
            className="contas-pagar-modal contas-pagar-detalhe"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contas-pagar-detalhe-title"
          >
            <header className="contas-pagar-modal__header">
              <div>
                <p>DETALHES DO COMPROMISSO</p>
                <h2 id="contas-pagar-detalhe-title">
                  {contaSelecionada.descricao}
                </h2>
              </div>
              <button
                type="button"
                className="contas-pagar-modal__close"
                onClick={() => setContaSelecionada(null)}
                aria-label="Fechar"
              >
                <FiX />
              </button>
            </header>
            <div className="contas-pagar-detalhe__resumo">
              <span>Valor da conta</span>
              <strong>
                {formatMoneyFromCents(contaSelecionada.valorCentavos)}
              </strong>
              <span className="contas-pagar-detalhe__linha">
                Categoria: {contaSelecionada.categoria}
              </span>
              <span className="contas-pagar-detalhe__linha">
                Vencimento: {formatarData(contaSelecionada.dataVencimento)}
              </span>
              <span className="contas-pagar-detalhe__linha">
                Status:{" "}
                {contaSelecionada.status === "pendente"
                  ? "Pendente"
                  : contaSelecionada.status === "paga"
                    ? "Paga"
                    : "Cancelada"}
              </span>
            </div>
            <div className="contas-pagar-detalhe__acoes">
              {contaSelecionada.status === "pendente" ? (
                <Link
                  className="button-primary"
                  href={
                    "/despesas?contaPagarId=" +
                    encodeURIComponent(contaSelecionada.id)
                  }
                >
                  <FiCheck /> Registrar pagamento
                </Link>
              ) : null}
              {contaSelecionada.status === "pendente" ? (
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => {
                    const conta = contaSelecionada;
                    setContaSelecionada(null);
                    abrirEdicao(conta);
                  }}
                >
                  <FiEdit2 /> Editar conta
                </button>
              ) : null}
              <button
                type="button"
                className="button-secondary"
                onClick={() => setContaSelecionada(null)}
              >
                Fechar
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {auditoriaAberta ? (
        <div
          className="contas-pagar-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAuditoriaAberta(false);
          }}
        >
          <section
            ref={auditoriaDialogRef}
            tabIndex={-1}
            className="contas-pagar-modal contas-pagar-auditoria"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contas-pagar-auditoria-title"
          >
            <header className="contas-pagar-modal__header">
              <div>
                <p>RASTREABILIDADE DOS REGISTROS</p>
                <h2 id="contas-pagar-auditoria-title">Auditoria das contas</h2>
                <span className="contas-pagar-auditoria__subtitle">
                  Registro geral de inclusões, edições e cancelamentos
                </span>
              </div>
              <button
                type="button"
                className="contas-pagar-modal__close"
                onClick={() => setAuditoriaAberta(false)}
                aria-label="Fechar"
              >
                <FiX />
              </button>
            </header>
            {carregandoAuditoria ? (
              <div
                className="contas-pagar-empty"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                Carregando auditoria...
              </div>
            ) : erroAuditoria ? (
              <div className="contas-pagar-form-error" role="alert">
                {erroAuditoria}
              </div>
            ) : registrosAuditoria.length === 0 ? (
              <div className="contas-pagar-empty">
                <strong>Nenhum registro de auditoria encontrado.</strong>
                <p>As próximas inclusões e alterações serão exibidas aqui.</p>
              </div>
            ) : (
              <ol className="contas-pagar-auditoria__lista">
                {registrosAuditoria.map((registro) => (
                  <li
                    className="contas-pagar-auditoria__item"
                    key={registro.id}
                  >
                    <div className="contas-pagar-auditoria__top">
                      <div className="contas-pagar-auditoria__identity">
                        <strong>
                          {registro.acao === "criado"
                            ? "Conta cadastrada"
                            : registro.acao === "editado"
                              ? "Conta editada"
                              : registro.acao === "cancelado"
                                ? "Conta cancelada"
                                : registro.acao}
                        </strong>
                        <span>
                          {valorAuditoria(registro.depois, "descricao") !== "—"
                            ? valorAuditoria(registro.depois, "descricao")
                            : valorAuditoria(registro.antes, "descricao")}
                        </span>
                      </div>
                      <time dateTime={registro.createdAt}>
                        {formatarDataHora(registro.createdAt)}
                      </time>
                    </div>
                    <dl>
                      {(
                        [
                          "descricao",
                          "categoria",
                          "valorCentavos",
                          "dataVencimento",
                          "status",
                        ] as const
                      ).map((campo) => {
                        const antes = valorAuditoria(registro.antes, campo);
                        const depois = valorAuditoria(registro.depois, campo);
                        if (antes === depois && registro.acao !== "criado")
                          return null;
                        const rotulos = {
                          descricao: "Descrição",
                          categoria: "Categoria",
                          valorCentavos: "Valor",
                          dataVencimento: "Vencimento",
                          status: "Status",
                        };
                        return (
                          <div key={campo}>
                            <dt>{rotulos[campo]}</dt>
                            <dd>
                              {registro.acao === "criado" ? (
                                depois
                              ) : (
                                <>
                                  {antes} <span aria-hidden="true">→</span>{" "}
                                  {depois}
                                </>
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      ) : null}

      {modalAberto ? (
        <div
          className="contas-pagar-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !salvando)
              setModalAberto(false);
          }}
        >
          <section
            ref={cadastroDialogRef}
            tabIndex={-1}
            className="contas-pagar-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contas-pagar-modal-title"
          >
            <header className="contas-pagar-modal__header">
              <div>
                <p>COMPROMISSO FINANCEIRO</p>
                <h2 id="contas-pagar-modal-title">
                  {editandoId ? "Editar conta" : "Nova conta a pagar"}
                </h2>
              </div>
              <button
                type="button"
                className="contas-pagar-modal__close"
                onClick={() => setModalAberto(false)}
                disabled={salvando}
                aria-label="Fechar"
              >
                <FiX />
              </button>
            </header>
            <form className="contas-pagar-form" onSubmit={salvar}>
              <label className="field-group">
                <span className="field-label">Descrição</span>
                <input
                  className="text-input"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Conta de energia"
                  maxLength={100}
                  required
                />
              </label>
              <label className="field-group">
                <span className="field-label">Categoria</span>
                <input
                  className="text-input"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Ex.: Moradia"
                  maxLength={60}
                  required
                />
              </label>
              <label className="field-group">
                <span className="field-label">Valor</span>
                <input
                  className="text-input"
                  inputMode="numeric"
                  value={valor}
                  onChange={(e) => setValor(formatarValor(e.target.value))}
                  placeholder="0,00"
                  required
                />
              </label>
              <label className="field-group">
                <span className="field-label">Data de vencimento</span>
                <input
                  className="text-input"
                  type="date"
                  value={vencimento}
                  onChange={(e) => setVencimento(e.target.value)}
                  required
                />
              </label>
              <label className="contas-pagar-repeticao-toggle">
                <input
                  type="checkbox"
                  checked={repetir}
                  disabled={editandoOcorrenciaAutomatica}
                  onChange={(e) => setRepetir(e.target.checked)}
                />
                <span>
                  <strong>Repetir esta conta</strong>
                  <small>
                    {editandoOcorrenciaAutomatica
                      ? "A repetição é configurada na conta original."
                      : "Gerar automaticamente os próximos vencimentos"}
                  </small>
                </span>
              </label>
              {repetir ? (
                <div className="contas-pagar-repeticao-fields">
                  <label className="field-group">
                    <span className="field-label">Frequência</span>
                    <select
                      className="text-input"
                      value={frequencia}
                      onChange={(e) =>
                        setFrequencia(e.target.value as FrequenciaRecorrencia)
                      }
                    >
                      <option value="semanal">Toda semana</option>
                      <option value="mensal">Todo mês</option>
                      <option value="anual">Todo ano</option>
                      <option value="personalizada">Personalizada</option>
                    </select>
                  </label>
                  {frequencia === "personalizada" ? (
                    <div className="contas-pagar-repeticao-custom">
                      <label className="field-group">
                        <span className="field-label">Repetir a cada</span>
                        <input
                          className="text-input"
                          type="number"
                          min="1"
                          max="365"
                          value={intervalo}
                          onChange={(e) => setIntervalo(e.target.value)}
                        />
                      </label>
                      <label className="field-group">
                        <span className="field-label">Unidade</span>
                        <select
                          className="text-input"
                          value={unidade}
                          onChange={(e) =>
                            setUnidade(
                              e.target.value as UnidadeRecorrenciaPersonalizada,
                            )
                          }
                        >
                          <option value="dias">Dias</option>
                          <option value="semanas">Semanas</option>
                          <option value="meses">Meses</option>
                          <option value="anos">Anos</option>
                        </select>
                      </label>
                    </div>
                  ) : null}
                  <label className="field-group">
                    <span className="field-label">Repetir até (opcional)</span>
                    <input
                      className="text-input"
                      type="date"
                      min={vencimento}
                      value={fimRepeticao}
                      onChange={(e) => setFimRepeticao(e.target.value)}
                    />
                  </label>
                  <p className="contas-pagar-repeticao-hint">
                    As próximas contas serão criadas como compromissos
                    independentes. Nenhuma delas altera seu saldo até a
                    confirmação do pagamento.
                  </p>
                </div>
              ) : null}
              {erro ? (
                <p className="contas-pagar-form-error" role="alert">
                  {erro}
                </p>
              ) : null}
              <div className="contas-pagar-form__actions">
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => setModalAberto(false)}
                  disabled={salvando}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="button-primary"
                  disabled={salvando}
                >
                  {salvando
                    ? "Salvando..."
                    : editandoId
                      ? "Salvar alterações"
                      : "Cadastrar conta"}{" "}
                  <FiCheck />
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
      <BottomNavigation active="/mais" />
    </>
  );
}
