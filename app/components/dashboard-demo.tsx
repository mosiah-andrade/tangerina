"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  FiArrowDownLeft,
  FiArrowUpRight,
  FiChevronDown,
  FiEye,
  FiEyeOff,
  FiGrid,
  FiClock,
  FiTarget,
} from "react-icons/fi";
import { LuArrowLeftRight, LuArrowRight, LuCalendarDays, LuLandmark } from "react-icons/lu";
import { AppBrand } from "@/components/app-brand";
import { BottomNavigation } from "@/components/bottom-navigation";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getActiveContext, getDatabase, setActiveContext, type ContextoFinanceiro } from "@/lib/persistence/database";
import { listarContasPagar } from "@/lib/persistence/contas-pagar/listar";
import type { Alocacao, Caixinha, Conta, ContaPagar, EfeitoSaldo, Movimento } from "@/lib/persistence/entities";
import {
  calcularResumoDashboard,
  type ResumoDashboard,
} from "@/lib/persistence/dashboard/resumo";

export function DashboardDemo() {
  const [resumo, setResumo] = useState<ResumoDashboard | null>(null);
  const [valorVisivel, setValorVisivel] = useState(true);
  const [contextoAberto, setContextoAberto] = useState(false);
  const contextoButtonRef = useRef<HTMLButtonElement>(null);
  const contexto = useSyncExternalStore(
    () => () => undefined,
    getActiveContext,
    () => "pessoal" as ContextoFinanceiro,
  );
  const [movimentos, setMovimentos] = useState<Movimento[]>([]);
  const [dadosBase, setDadosBase] = useState<{ contas: Conta[]; caixinhas: Caixinha[]; efeitosSaldo: EfeitoSaldo[]; alocacoes: Alocacao[] } | null>(null);
  const [periodo, setPeriodo] = useState<"mes-atual" | "mes-anterior" | "personalizado">("mes-atual");
  const [dataInicioPersonalizada, setDataInicioPersonalizada] = useState(() => { const d = new Date(); return String(d.getFullYear()) + "-" + String(d.getMonth()+1).padStart(2,"0") + "-01"; });
  const [dataFimPersonalizada, setDataFimPersonalizada] = useState(() => { const d = new Date(); return String(d.getFullYear()) + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); });
  const [proximasContas, setProximasContas] = useState<ContaPagar[]>([]);
  const [contasVencidas, setContasVencidas] = useState<ContaPagar[]>([]);
  const [resumoContasPagar, setResumoContasPagar] = useState({ totalPendente: 0, totalVencido: 0, quantidade: 0, quantidadeVencida: 0, quantidadeProxima: 0 });


  useEffect(() => {
    async function carregarResumo() {
      const db = getDatabase();

      await db.open();

      const [contas, caixinhas, efeitosSaldo, alocacoes, contasPagar, movimentos] = await Promise.all([
        db.contas.toArray(),
        db.caixinhas.toArray(),
        db.efeitosSaldo.toArray(),
        db.alocacoes.toArray(),
        listarContasPagar(db),
        db.movimentos.toArray(),
      ]);
      setMovimentos(movimentos);
      setDadosBase({ contas, caixinhas, efeitosSaldo, alocacoes });

      const pendentes = contasPagar.filter((conta) => conta.status === "pendente");
      const agora = new Date();
      const hojeIso = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
      const vencidas = pendentes
        .filter((conta) => conta.dataVencimento < hojeIso)
        .sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
      const futuras = pendentes
        .filter((conta) => conta.dataVencimento >= hojeIso)
        .sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
      setResumoContasPagar({
        totalPendente: pendentes.reduce((total, conta) => total + conta.valorCentavos, 0),
        totalVencido: vencidas.reduce((total, conta) => total + conta.valorCentavos, 0),
        quantidade: pendentes.length,
        quantidadeVencida: vencidas.length,
        quantidadeProxima: futuras.length,
      });
      setContasVencidas(vencidas.slice(0, 3));
      setProximasContas(futuras.slice(0, 3));
      setResumo(
        calcularResumoDashboard({
          contas,
          caixinhas,
          efeitosSaldo,
          alocacoes,
        }),
      );
    }

    void carregarResumo();
  }, []);

  const carregando = dadosBase === null;
  const hoje = new Date();
  const inicioAtual = String(hoje.getFullYear()) + "-" + String(hoje.getMonth()+1).padStart(2,"0") + "-01";
  const fimAtual = String(hoje.getFullYear()) + "-" + String(hoje.getMonth()+1).padStart(2,"0") + "-" + String(hoje.getDate()).padStart(2,"0");
  const anterior = new Date(hoje.getFullYear(), hoje.getMonth()-1, 1);
  const inicioAnterior = String(anterior.getFullYear()) + "-" + String(anterior.getMonth()+1).padStart(2,"0") + "-01";
  const ultimoDiaAnterior = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
  const fimAnterior = String(ultimoDiaAnterior.getFullYear()) + "-" + String(ultimoDiaAnterior.getMonth()+1).padStart(2,"0") + "-" + String(ultimoDiaAnterior.getDate()).padStart(2,"0");
  const dataInicio = periodo === "mes-atual" ? inicioAtual : periodo === "mes-anterior" ? inicioAnterior : dataInicioPersonalizada;
  const dataFim = periodo === "mes-atual" ? fimAtual : periodo === "mes-anterior" ? fimAnterior : dataFimPersonalizada;
  const resumoCalculado = useMemo(() => dadosBase ? calcularResumoDashboard({ ...dadosBase, movimentos, dataInicio, dataFim }) : null, [dadosBase, movimentos, dataInicio, dataFim]);
  const resumoAtual = resumoCalculado ?? resumo;
  const total = resumoAtual?.patrimonioCentavos ?? 0;
  const saldoBancario = resumoAtual?.saldoBancarioCentavos ?? 0;
  const entradas = resumoAtual?.entradasPeriodoCentavos ?? 0;
  const saidas = resumoAtual?.saidasPeriodoCentavos ?? 0;
  const caixinhas = resumoAtual?.emCaixinhasCentavos ?? 0;
  const naoAlocado = resumoAtual?.naoAlocadoCentavos ?? 0;
  const formatarValor = (centavos: number) => valorVisivel ? formatMoneyFromCents(centavos) : "R$ ••••••";

  function trocarContexto(novoContexto: ContextoFinanceiro) {
    if (novoContexto === contexto) {
      setContextoAberto(false);
      return;
    }
    setActiveContext(novoContexto);
    window.location.reload();
  }

  return (
    <>
      <main className="app-shell dashboard-shell" data-testid={carregando ? undefined : "page-ready"}>
        <header className="app-header">
          <AppBrand />

          <div
            className="profile-context"
            onKeyDown={(event) => {
              if (event.key === "Escape" && contextoAberto) {
                event.preventDefault();
                setContextoAberto(false);
                contextoButtonRef.current?.focus();
              }
            }}
          >
            <button
              ref={contextoButtonRef}
              className="profile-switch"
              type="button"
              aria-label={`Contexto financeiro: ${contexto === "pessoal" ? "Pessoal" : "Empresarial"}`}
              aria-expanded={contextoAberto}
              aria-controls="profile-context-menu"
              onClick={() => setContextoAberto((aberto) => !aberto)}
            >
              {contexto === "pessoal" ? "Pessoal" : "Empresarial"}
              <FiChevronDown size={14} aria-hidden="true" />
            </button>
            {contextoAberto ? (
              <div className="profile-context-menu" id="profile-context-menu" role="group" aria-label="Contexto financeiro">
                <p className="profile-context-menu__label">Escolha onde deseja trabalhar</p>
                <button
                  className={"profile-context-option" + (contexto === "pessoal" ? " is-current" : "")}
                  type="button"
                  aria-current={contexto === "pessoal" ? "true" : undefined}
                  onClick={() => trocarContexto("pessoal")}
                >
                  <strong>Pessoal</strong>
                  <small>{contexto === "pessoal" ? "Selecionado" : "Dados financeiros pessoais"}</small>
                </button>
                <button
                  className={"profile-context-option" + (contexto === "empresarial" ? " is-current" : "")}
                  type="button"
                  aria-current={contexto === "empresarial" ? "true" : undefined}
                  onClick={() => trocarContexto("empresarial")}
                >
                  <strong>Empresarial</strong>
                  <small>{contexto === "empresarial" ? "Selecionado" : "Dados financeiros da empresa"}</small>
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <section className="dashboard-greeting">
          <p>VISÃO GERAL</p>
          <h1>Resumo financeiro</h1>
        </section>

        <section className="balance-card" aria-labelledby="balance-title">
          <div className="balance-topline">
            <p className="balance-label" id="balance-title">
              Patrimônio total
            </p>

            <button
              className="balance-eye"
              type="button"
              aria-label={valorVisivel ? "Ocultar valor" : "Mostrar valor"}
              aria-pressed={!valorVisivel}
              onClick={() => setValorVisivel((visivel) => !visivel)}
            >
              {valorVisivel ? <FiEye size={17} aria-hidden="true" /> : <FiEyeOff size={17} aria-hidden="true" />}
            </button>
          </div>

          <p className="balance-value" aria-live="polite" aria-atomic="true">
            {formatarValor(total)}
          </p>

          <p className="balance-caption" role="status" aria-live="polite" aria-atomic="true">
            {carregando
              ? "Carregando seus dados..."
              : "Saldo calculado a partir dos seus dados"}
          </p>

          <div className="balance-divider" />

          <div className="balance-foot">
            <span>Visão {contexto === "pessoal" ? "pessoal" : "empresarial"}</span>
            <span className="balance-dot" />
            <span>
              {carregando ? "Carregando" : "Calculado com seus registros"}
            </span>
          </div>
        </section>

        <div className="section-title">
          <span>Resumo do período</span>
          <span className="section-kicker">MOVIMENTAÇÕES</span>
        </div>

        <section className="dashboard-period" aria-label="Período dos indicadores">
          <label htmlFor="dashboard-periodo">Movimentações</label>
          <select id="dashboard-periodo" value={periodo} onChange={(event) => setPeriodo(event.target.value as typeof periodo)}>
            <option value="mes-atual">Mês atual</option>
            <option value="mes-anterior">Mês anterior</option>
            <option value="personalizado">Personalizado</option>
          </select>
          {periodo === "personalizado" ? (
            <div className="dashboard-period__dates">
              <label>De <input type="date" value={dataInicioPersonalizada} max={dataFimPersonalizada} onChange={(event) => setDataInicioPersonalizada(event.target.value)} /></label>
              <label>Até <input type="date" value={dataFimPersonalizada} min={dataInicioPersonalizada} onChange={(event) => setDataFimPersonalizada(event.target.value)} /></label>
            </div>
          ) : null}
          <small>{new Intl.DateTimeFormat("pt-BR").format(new Date(dataInicio+"T12:00:00"))} a {new Intl.DateTimeFormat("pt-BR").format(new Date(dataFim+"T12:00:00"))}</small>
        </section>
        <section className="dashboard-indicators" aria-label="Indicadores do período">
          <article className="dashboard-indicator dashboard-indicator--income"><span><FiArrowDownLeft size={17} /> Entradas</span><strong>{formatarValor(entradas)}</strong></article>
          <article className="dashboard-indicator dashboard-indicator--expense"><span><FiArrowUpRight size={17} /> Saídas</span><strong>{formatarValor(saidas)}</strong></article>
          <article className="dashboard-indicator dashboard-indicator--bank"><span><LuLandmark size={17} /> Saldo bancário</span><strong>{formatarValor(saldoBancario)}</strong><small>Contas bancárias ativas</small></article>
        </section>
        <section className="summary-grid" aria-label="Resumo financeiro">
          <article className="summary-card">
            <div className="summary-icon">
              <FiTarget size={18} />
            </div>

            <p>Valor reservado em caixinhas</p>
            <strong>{formatarValor(caixinhas)}</strong>
            <small>Total separado para seus objetivos</small>
          </article>

          <article className="summary-card">
            <div className="summary-icon gold">
              <FiGrid size={18} />
            </div>

            <p>Saldo disponível para organizar</p>
            <strong>{formatarValor(naoAlocado)}</strong>
            <small>Valor ainda não reservado</small>
          </article>
        </section>

        <div className="section-title">
          <span>Ações rápidas</span>
          <Link href="/movimentacoes" aria-label="Ver histórico de movimentações">
            <FiClock size={14} aria-hidden="true" /> Histórico
          </Link>
        </div>

        <nav className="quick-actions" aria-label="Acesso rápido">
          <Link className="quick-action" href="/receitas">
            <span className="action-icon">
              <FiArrowDownLeft size={19} />
            </span>
            <span>Receita</span>
          </Link>

          <Link className="quick-action" href="/despesas">
            <span className="action-icon">
              <FiArrowUpRight size={19} />
            </span>
            <span>Despesa</span>
          </Link>

          <Link className="quick-action" href="/transferencias">
            <span className="action-icon">
              <LuArrowLeftRight size={19} />
            </span>
            <span>Transferir</span>
          </Link>
        </nav>

        <div className="section-title">
          <span>Contas a pagar</span>
          <Link href="/contas-a-pagar">Ver todas <LuArrowRight size={13} /></Link>
        </div>

        <section className="upcoming-summary" aria-label="Resumo das contas a pagar">
          <article className="upcoming-summary-card">
            <span>Total pendente</span>
            <strong>{formatarValor(resumoContasPagar.totalPendente)}</strong>
            <small>{resumoContasPagar.quantidade} {resumoContasPagar.quantidade === 1 ? "conta em aberto" : "contas em aberto"}</small>
          </article>
          <article className="upcoming-summary-card is-overdue">
            <span>Valor vencido</span>
            <strong>{formatarValor(resumoContasPagar.totalVencido)}</strong>
            <small>Compromissos com vencimento ultrapassado</small>
          </article>
        </section>

        {contasVencidas.length > 0 ? (
          <>
            <div className="upcoming-heading upcoming-heading--overdue">
              <strong><span aria-hidden="true">!</span> Precisam da sua atenção</strong>
              <span>{resumoContasPagar.quantidadeVencida} vencida(s)</span>
            </div>
            <section className="upcoming-list" aria-label="Contas vencidas">
              {contasVencidas.map((conta) => {
                const hoje = new Date();
                const vencimento = new Date(conta.dataVencimento + "T12:00:00");
                const dias = Math.max(1, Math.floor((Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - Date.UTC(vencimento.getFullYear(), vencimento.getMonth(), vencimento.getDate())) / 86400000));
                return (
                  <article className="upcoming-card is-overdue" key={conta.id}>
                    <span className="upcoming-icon upcoming-icon--overdue"><LuCalendarDays size={19} /></span>
                    <div className="upcoming-card__content">
                      <strong>{conta.descricao}</strong>
                      <p>Vencida há {dias} {dias === 1 ? "dia" : "dias"} · {new Intl.DateTimeFormat("pt-BR").format(vencimento)} · {conta.categoria}</p>
                      <Link className="upcoming-card__payment" href={"/despesas?contaPagarId=" + encodeURIComponent(conta.id)}>Registrar pagamento</Link>
                    </div>
                    <strong className="upcoming-value">{formatarValor(conta.valorCentavos)}</strong>
                  </article>
                );
              })}
              {resumoContasPagar.quantidadeVencida > contasVencidas.length ? (
                <Link className="upcoming-more" href="/contas-a-pagar">Ver todas as {resumoContasPagar.quantidadeVencida} contas vencidas <LuArrowRight size={14} /></Link>
              ) : null}
            </section>
          </>
        ) : null}

        <div className="upcoming-heading">
          <strong>Próximos vencimentos</strong>
          <span>{resumoContasPagar.quantidadeProxima} em aberto</span>
        </div>
        <section className="upcoming-list" aria-label="Próximas contas a pagar">
          {proximasContas.length === 0 ? (
            <Link className="upcoming-card" href="/contas-a-pagar">
              <span className="upcoming-icon"><LuCalendarDays size={19} /></span>
              <div><strong>Nenhum próximo vencimento</strong><p>Novos compromissos aparecerão aqui.</p></div>
              <LuArrowRight className="upcoming-link-icon" size={17} aria-hidden="true" />
            </Link>
          ) : proximasContas.map((conta) => {
            const hoje = new Date();
            const vencimento = new Date(conta.dataVencimento + "T12:00:00");
            const hojeUtc = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
            const vencimentoUtc = Date.UTC(vencimento.getFullYear(), vencimento.getMonth(), vencimento.getDate());
            const dias = Math.round((vencimentoUtc - hojeUtc) / 86400000);
            const lembrete = dias === 0 ? "Vence hoje" : dias === 1 ? "Vence amanhã" : "Vence em " + dias + " dias";
            const destaqueVencimento = dias === 0 ? " is-today" : dias === 1 ? " is-tomorrow" : dias === 2 ? " is-soon" : "";
            return (
              <article className={"upcoming-card" + destaqueVencimento} key={conta.id}>
                <span className="upcoming-icon"><LuCalendarDays size={19} /></span>
                <div className="upcoming-card__content">
                  <strong>{conta.descricao}</strong>
                  <p><span className="upcoming-deadline-label">{lembrete}</span> · {new Intl.DateTimeFormat("pt-BR").format(vencimento)} · {conta.categoria}</p>
                  <Link className="upcoming-card__payment" href={"/despesas?contaPagarId=" + encodeURIComponent(conta.id)}>Registrar pagamento</Link>
                </div>
                <strong className="upcoming-value">{formatarValor(conta.valorCentavos)}</strong>
              </article>
            );
          })}
          {resumoContasPagar.quantidadeProxima > proximasContas.length ? (
            <Link className="upcoming-more" href="/contas-a-pagar">Ver todos os {resumoContasPagar.quantidadeProxima} próximos compromissos <LuArrowRight size={14} /></Link>
          ) : null}
        </section>
        <p className="demo-note">
          {carregando
            ? "Carregando dados financeiros..."
            : "Os valores acima são calculados a partir dos dados persistidos."}
        </p>
      </main>

      <BottomNavigation active="/dashboard" />
    </>
  );
}
