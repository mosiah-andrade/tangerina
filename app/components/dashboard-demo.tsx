"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FiArrowDownLeft,
  FiArrowUpRight,
  FiChevronDown,
  FiEye,
  FiGrid,
  FiClock,
  FiTarget,
} from "react-icons/fi";
import { LuArrowLeftRight, LuArrowRight, LuCalendarDays } from "react-icons/lu";
import { AppBrand } from "@/components/app-brand";
import { BottomNavigation } from "@/components/bottom-navigation";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import { listarContasPagar } from "@/lib/persistence/contas-pagar/listar";
import type { ContaPagar } from "@/lib/persistence/entities";
import {
  calcularResumoDashboard,
  type ResumoDashboard,
} from "@/lib/persistence/dashboard/resumo";

export function DashboardDemo() {
  const [resumo, setResumo] = useState<ResumoDashboard | null>(null);
  const [proximasContas, setProximasContas] = useState<ContaPagar[]>([]);
  const [contasVencidas, setContasVencidas] = useState<ContaPagar[]>([]);
  const [resumoContasPagar, setResumoContasPagar] = useState({ totalPendente: 0, totalVencido: 0, quantidade: 0, quantidadeVencida: 0, quantidadeProxima: 0 });

  useEffect(() => {
    async function carregarResumo() {
      const db = getDatabase();

      await db.open();

      const [contas, caixinhas, efeitosSaldo, alocacoes, contasPagar] = await Promise.all([
        db.contas.toArray(),
        db.caixinhas.toArray(),
        db.efeitosSaldo.toArray(),
        db.alocacoes.toArray(),
        listarContasPagar(db),
      ]);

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

  const carregando = resumo === null;

  const total = resumo?.patrimonioCentavos ?? 0;
  const caixinhas = resumo?.emCaixinhasCentavos ?? 0;
  const naoAlocado = resumo?.naoAlocadoCentavos ?? 0;

  return (
    <>
      <main className="app-shell">
        <header className="app-header">
          <AppBrand />

          <button
            className="profile-switch"
            type="button"
            aria-label="Contexto pessoal"
          >
            Pessoal
            <FiChevronDown size={14} aria-hidden="true" />
          </button>
        </header>

        <section className="dashboard-greeting">
          <p>SEU ESPAÇO FINANCEIRO</p>
          <h1>
            Bom dia, <em>vamos florescer?</em>
          </h1>
        </section>

        <section className="balance-card" aria-labelledby="balance-title">
          <div className="balance-topline">
            <p className="balance-label" id="balance-title">
              Patrimônio acompanhado
            </p>

            <span className="balance-eye" aria-hidden="true">
              <FiEye size={17} />
            </span>
          </div>

          <p className="balance-value">{formatMoneyFromCents(total)}</p>

          <p className="balance-caption">
            {carregando
              ? "Carregando seus dados..."
              : "Saldo calculado a partir dos seus dados"}
          </p>

          <div className="balance-divider" />

          <div className="balance-foot">
            <span>Visão pessoal</span>
            <span className="balance-dot" />
            <span>
              {carregando ? "Carregando" : "Atualizado nesta demonstração"}
            </span>
          </div>
        </section>

        <div className="section-title">
          <span>Seu dinheiro em foco</span>
          <span className="section-kicker">VISÃO GERAL</span>
        </div>

        <section className="summary-grid" aria-label="Resumo financeiro">
          <article className="summary-card">
            <div className="summary-icon">
              <FiTarget size={18} />
            </div>

            <p>Em caixinhas</p>
            <strong>{formatMoneyFromCents(caixinhas)}</strong>
            <small>Reservado para seus objetivos</small>
          </article>

          <article className="summary-card">
            <div className="summary-icon gold">
              <FiGrid size={18} />
            </div>

            <p>Não alocado</p>
            <strong>{formatMoneyFromCents(naoAlocado)}</strong>
            <small>Disponível para distribuir</small>
          </article>
        </section>

        <div className="section-title">
          <span>Movimentar dinheiro</span>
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
            <strong>{formatMoneyFromCents(resumoContasPagar.totalPendente)}</strong>
            <small>{resumoContasPagar.quantidade} {resumoContasPagar.quantidade === 1 ? "conta em aberto" : "contas em aberto"}</small>
          </article>
          <article className="upcoming-summary-card is-overdue">
            <span>Valor vencido</span>
            <strong>{formatMoneyFromCents(resumoContasPagar.totalVencido)}</strong>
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
                    <strong className="upcoming-value">{formatMoneyFromCents(conta.valorCentavos)}</strong>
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
                <strong className="upcoming-value">{formatMoneyFromCents(conta.valorCentavos)}</strong>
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
