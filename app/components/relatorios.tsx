"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import {
  FiArrowDownRight,
  FiArrowUpRight,
  FiBarChart2,
  FiCalendar,
  FiTrendingDown,
  FiTrendingUp,
  FiPrinter,
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";
import { AppBrand } from "@/components/app-brand";
import { BackNavigation } from "@/components/back-navigation";
import { BottomNavigation } from "@/components/bottom-navigation";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import type {
  Alocacao,
  Caixinha,
  Conta,
  EfeitoSaldo,
  Movimento,
} from "@/lib/persistence/entities";
import { calcularIndicadoresSaudeFinanceira } from "@/lib/persistence/saude-financeira/calcular";
import {
  calcularComparacaoDespesas,
  calcularHistoricoMensal,
  calcularMaioresDespesas,
  calcularRelatorioFinanceiro,
} from "@/lib/persistence/relatorios/calcular";

type Dados = {
  movimentos: Movimento[];
  alocacoes: Alocacao[];
  caixinhas: Caixinha[];
  contas: Conta[];
  efeitosSaldo: EfeitoSaldo[];
};
type Periodo =
  "ultimos-seis-meses" | "mes-atual" | "mes-anterior" | "personalizado";

function iso(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}
function dataLegivel(valor: string) {
  if (!valor) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(valor + "T12:00:00"));
}
function mesLegivel(valor: string) {
  const [ano, mes] = valor.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "short" })
    .format(new Date(ano, mes - 1, 1))
    .replace(".", "");
}
function percentualLegivel(valor: number | null) {
  return valor === null
    ? "Sem base anterior"
    : `${valor > 0 ? "+" : ""}${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}
function textoTendencia(
  tendencia: "aumento" | "reducao" | "estavel" | "sem_base",
) {
  if (tendencia === "aumento") return "Aumento";
  if (tendencia === "reducao") return "Redução";
  if (tendencia === "estavel") return "Estável";
  return "Sem base";
}

export function Relatorios() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<
    "visao-geral" | "despesas" | "historico"
  >("visao-geral");
  const abasRelatorio = ["visao-geral", "despesas", "historico"] as const;
  const indiceAba = abasRelatorio.indexOf(abaAtiva);
  function navegarAbas(direcao: -1 | 1) {
    const proximo = Math.min(
      abasRelatorio.length - 1,
      Math.max(0, indiceAba + direcao),
    );
    setAbaAtiva(abasRelatorio[proximo]);
  }
  function tratarTecladoAbas(event: KeyboardEvent<HTMLDivElement>) {
    const teclas = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!teclas.includes(event.key)) return;
    event.preventDefault();
    const atual = abasRelatorio.indexOf(
      (event.target as HTMLButtonElement).dataset
        .aba as (typeof abasRelatorio)[number],
    );
    const proximo =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? abasRelatorio.length - 1
          : Math.min(
              abasRelatorio.length - 1,
              Math.max(0, atual + (event.key === "ArrowRight" ? 1 : -1)),
            );
    setAbaAtiva(abasRelatorio[proximo]);
    event.currentTarget
      .querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [proximo]?.focus();
  }
  const [dataEmissao, setDataEmissao] = useState<string | null>(null);

  useEffect(() => {
    if (!dataEmissao) return;
    const finalizar = () => setDataEmissao(null);
    window.addEventListener("afterprint", finalizar);
    window.print();
    return () => window.removeEventListener("afterprint", finalizar);
  }, [dataEmissao]);

  function solicitarImpressao() {
    setDataEmissao(
      new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "long",
        timeStyle: "short",
      }).format(new Date()),
    );
  }
  const [periodo, setPeriodo] = useState<Periodo>("ultimos-seis-meses");
  const hoje = new Date();
  const [inicioCustom, setInicioCustom] = useState(
    iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
  );
  const [fimCustom, setFimCustom] = useState(iso(hoje));
  const inicioSeisMeses = iso(
    new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1),
  );
  const inicioAtual = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const fimAtual = iso(hoje);
  const inicioAnterior = iso(
    new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1),
  );
  const fimAnterior = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0));
  const inicio =
    periodo === "ultimos-seis-meses"
      ? inicioSeisMeses
      : periodo === "mes-atual"
        ? inicioAtual
        : periodo === "mes-anterior"
          ? inicioAnterior
          : inicioCustom;
  const fim =
    periodo === "mes-atual"
      ? fimAtual
      : periodo === "mes-anterior"
        ? fimAnterior
        : fimCustom;

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const db = getDatabase();
      await db.open();
      const [movimentos, alocacoes, caixinhas, contas, efeitosSaldo] =
        await Promise.all([
          db.movimentos.toArray(),
          db.alocacoes.toArray(),
          db.caixinhas.toArray(),
          db.contas.toArray(),
          db.efeitosSaldo.toArray(),
        ]);
      if (ativo)
        setDados({ movimentos, alocacoes, caixinhas, contas, efeitosSaldo });
    }
    void carregar();
    return () => {
      ativo = false;
    };
  }, []);

  const periodoInvalido = !inicio || !fim || inicio > fim;
  const relatorio = useMemo(
    () =>
      dados && !periodoInvalido
        ? calcularRelatorioFinanceiro(dados, inicio, fim)
        : null,
    [dados, inicio, fim, periodoInvalido],
  );
  const comparacao = useMemo(
    () =>
      dados && !periodoInvalido
        ? calcularComparacaoDespesas(dados, inicio, fim)
        : null,
    [dados, inicio, fim, periodoInvalido],
  );
  const indicadores = useMemo(() => {
    if (!dados || periodoInvalido) return null;
    const [ano, mes, dia] = fim.split("-").map(Number);
    const dataFim = new Date(ano, mes - 1, dia);
    const inicioHistorico = iso(
      new Date(dataFim.getFullYear(), dataFim.getMonth() - 5, 1),
    );
    return calcularIndicadoresSaudeFinanceira(
      dados,
      inicio,
      fim,
      inicioHistorico,
    );
  }, [dados, inicio, fim, periodoInvalido]);
  const percentualSaude = (valor: number | null) =>
    valor === null
      ? "Indisponível"
      : `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  const maioresDespesas = useMemo(
    () =>
      dados && !periodoInvalido
        ? calcularMaioresDespesas(dados, inicio, fim, 5)
        : [],
    [dados, inicio, fim, periodoInvalido],
  );
  const historico = useMemo(() => {
    if (!dados || periodoInvalido) return [];
    const [ano, mes, dia] = fim.split("-").map(Number);
    const ultimoDia = new Date(ano, mes - 1, dia);
    const inicioHistorico = iso(
      new Date(ultimoDia.getFullYear(), ultimoDia.getMonth() - 5, 1),
    );
    return calcularHistoricoMensal(dados, inicioHistorico, fim);
  }, [dados, fim, periodoInvalido]);

  const dadosRelatorio = relatorio ?? {
    receitasCentavos: 0,
    despesasCentavos: 0,
    resultadoCentavos: 0,
    quantidadeMovimentos: 0,
    porCategoria: [],
    porCaixinha: [],
  };
  const maiorCategoria = Math.max(
    1,
    ...dadosRelatorio.porCategoria.map((c) => c.valorCentavos),
  );
  const maiorHistorico = Math.max(
    1,
    ...historico.flatMap((m) => [m.receitasCentavos, m.despesasCentavos]),
  );
  const patrimonio = indicadores?.evolucaoPatrimonio ?? [];
  const patrimonioValores = patrimonio.map((item) => item.patrimonioCentavos);
  const patrimonioMinimo = patrimonioValores.length
    ? Math.min(...patrimonioValores)
    : 0;
  const patrimonioMaximo = patrimonioValores.length
    ? Math.max(...patrimonioValores)
    : 1;
  const patrimonioAmplitude = patrimonioMaximo - patrimonioMinimo;
  const patrimonioMargem =
    patrimonioAmplitude > 0
      ? Math.max(patrimonioAmplitude * 0.12, 10000)
      : Math.max(Math.abs(patrimonioMaximo) * 0.08, 10000);
  const patrimonioMin = patrimonioMinimo - patrimonioMargem;
  const patrimonioMax = patrimonioMaximo + patrimonioMargem;
  const patrimonioRange = patrimonioMax - patrimonioMin || 1;
  const patrimonioPontos = patrimonio.map((item, index) => {
    const x =
      patrimonio.length <= 1
        ? 550
        : 130 + index * (830 / (patrimonio.length - 1));
    const y =
      24 +
      (1 - (item.patrimonioCentavos - patrimonioMin) / patrimonioRange) * 144;
    return { ...item, x, y };
  });
  const patrimonioLinha = patrimonioPontos
    .map((item) => `${item.x},${item.y}`)
    .join(" ");
  const patrimonioArea = patrimonioPontos.length
    ? `130,180 ${patrimonioLinha} ${patrimonioPontos[patrimonioPontos.length - 1].x},180`
    : "";

  return (
    <>
      {dataEmissao && dados && relatorio && (
        <article
          className="relatorio-documento"
          aria-label="Documento para exportação em PDF"
        >
          <header className="relatorio-documento__cabecalho">
            <div className="relatorio-documento__marca">
              <Image
                src="/favicon.svg"
                alt="Tangerina"
                width={38}
                height={38}
              />
              <span>
                Tangerina <small>FINANCEIRO</small>
              </span>
            </div>
            <span className="relatorio-documento__tipo">
              RELATÓRIO FINANCEIRO
            </span>
            <h1>Análise financeira</h1>
            <p>Visão consolidada das movimentações e da saúde financeira.</p>
            <div className="relatorio-documento__periodo">
              <div>
                <small>PERÍODO ANALISADO</small>
                <strong>
                  {dataLegivel(inicio)} — {dataLegivel(fim)}
                </strong>
              </div>
              <div>
                <small>EMITIDO EM</small>
                <strong>{dataEmissao}</strong>
              </div>
            </div>
          </header>
          <section className="relatorio-documento__secao">
            <div className="relatorio-documento__titulo">
              <span>01</span>
              <div>
                <small>RESUMO DO PERÍODO</small>
                <h2>Visão geral</h2>
              </div>
            </div>
            <div className="relatorio-documento__metricas">
              <div>
                <small>Entradas</small>
                <strong className="positivo">
                  {formatMoneyFromCents(dadosRelatorio.receitasCentavos)}
                </strong>
              </div>
              <div>
                <small>Saídas</small>
                <strong>
                  {formatMoneyFromCents(dadosRelatorio.despesasCentavos)}
                </strong>
              </div>
              <div>
                <small>Resultado</small>
                <strong
                  className={
                    dadosRelatorio.resultadoCentavos < 0
                      ? "negativo"
                      : "positivo"
                  }
                >
                  {formatMoneyFromCents(dadosRelatorio.resultadoCentavos)}
                </strong>
              </div>
            </div>
            <p className="relatorio-documento__nota">
              {dadosRelatorio.quantidadeMovimentos} movimentações confirmadas
              consideradas no período.
            </p>
          </section>
          {indicadores && (
            <section className="relatorio-documento__secao">
              <div className="relatorio-documento__titulo">
                <span>02</span>
                <div>
                  <small>SAÚDE FINANCEIRA</small>
                  <h2>Indicadores essenciais</h2>
                </div>
              </div>
              <div className="relatorio-documento__metricas relatorio-documento__metricas--tres">
                <div>
                  <small>Receitas usadas em despesas</small>
                  <strong>
                    {percentualSaude(
                      indicadores.comprometimentoRendaPercentual,
                    )}
                  </strong>
                  <em>Quanto das receitas foi usado para pagar despesas.</em>
                </div>
                <div>
                  <small>Resultado após despesas</small>
                  <strong>
                    {percentualSaude(indicadores.poupancaPercentual)}
                  </strong>
                  <em>
                    Quanto das receitas restou depois das despesas. Pode ser
                    negativo.
                  </em>
                </div>
                <div>
                  <small>Cobertura das despesas</small>
                  <strong>
                    {indicadores.relacaoEntradasSaidas === null
                      ? "Indisponível"
                      : indicadores.relacaoEntradasSaidas.toLocaleString(
                          "pt-BR",
                          { maximumFractionDigits: 2 },
                        ) + "×"}
                  </strong>
                  <em>Quantas vezes as receitas cobrem as despesas.</em>
                </div>
              </div>
              <h3>Evolução do patrimônio</h3>
              {patrimonioPontos.length ? (
                <div className="relatorio-documento__grafico">
                  <svg
                    viewBox="0 0 1000 220"
                    role="img"
                    aria-label="Gráfico de linha da evolução do patrimônio"
                  >
                    {[0, 1, 2, 3].map((n) => (
                      <line
                        key={n}
                        x1="36"
                        x2="964"
                        y1={16 + n * 48}
                        y2={16 + n * 48}
                        stroke="#dce5dd"
                        strokeWidth="1"
                        strokeDasharray="4 5"
                      />
                    ))}
                    <polygon
                      points={patrimonioArea}
                      fill="#dcebe0"
                      fillOpacity="0.9"
                      stroke="none"
                    />
                    {patrimonioPontos.length > 1 && (
                      <polyline
                        points={patrimonioLinha}
                        fill="none"
                        stroke="#176342"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {patrimonioPontos.map((item) => (
                      <g key={item.mes}>
                        <circle
                          cx={item.x}
                          cy={item.y}
                          r="6"
                          fill="#ffffff"
                          stroke="#176342"
                          strokeWidth="3"
                        />
                        <text
                          x={item.x}
                          y="202"
                          textAnchor="middle"
                          fill="#718078"
                          fontSize="14"
                        >
                          {mesLegivel(item.mes)}
                        </text>
                      </g>
                    ))}
                  </svg>
                  <div className="relatorio-documento__grafico-valores">
                    {patrimonioPontos.map((item) => (
                      <span key={item.mes}>
                        <small>{mesLegivel(item.mes)}</small>
                        <strong>
                          {formatMoneyFromCents(item.patrimonioCentavos)}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="relatorio-documento__nota">
                  Ainda não há histórico patrimonial para exibir.
                </p>
              )}
            </section>
          )}
          {comparacao && (
            <section className="relatorio-documento__secao">
              <div className="relatorio-documento__titulo">
                <span>03</span>
                <div>
                  <small>COMPARAÇÃO DE PERÍODOS</small>
                  <h2>Tendência das despesas</h2>
                </div>
              </div>
              <div className="relatorio-documento__metricas">
                <div>
                  <small>Período atual</small>
                  <strong>
                    {formatMoneyFromCents(comparacao.atualCentavos)}
                  </strong>
                </div>
                <div>
                  <small>Período anterior</small>
                  <strong>
                    {formatMoneyFromCents(comparacao.anteriorCentavos)}
                  </strong>
                </div>
                <div>
                  <small>Variação</small>
                  <strong
                    className={
                      comparacao.tendencia === "aumento"
                        ? "negativo"
                        : comparacao.tendencia === "reducao"
                          ? "positivo"
                          : ""
                    }
                  >
                    {percentualLegivel(comparacao.variacaoPercentual)}
                  </strong>
                  <em>{textoTendencia(comparacao.tendencia)} nas despesas</em>
                </div>
              </div>
              {comparacao.porCategoria.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      <th>Atual</th>
                      <th>Anterior</th>
                      <th>Variação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparacao.porCategoria.slice(0, 10).map((c) => (
                      <tr key={c.nome}>
                        <td>{c.nome}</td>
                        <td>{formatMoneyFromCents(c.atualCentavos)}</td>
                        <td>{formatMoneyFromCents(c.anteriorCentavos)}</td>
                        <td>{percentualLegivel(c.variacaoPercentual)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}
          <section className="relatorio-documento__secao">
            <div className="relatorio-documento__titulo">
              <span>04</span>
              <div>
                <small>DETALHAMENTO</small>
                <h2>Despesas por categoria</h2>
              </div>
            </div>
            {dadosRelatorio.porCategoria.length ? (
              <table>
                <thead>
                  <tr>
                    <th>Categoria</th>
                    <th>Valor</th>
                    <th>Participação</th>
                  </tr>
                </thead>
                <tbody>
                  {dadosRelatorio.porCategoria.map((c) => (
                    <tr key={c.nome}>
                      <td>{c.nome}</td>
                      <td>{formatMoneyFromCents(c.valorCentavos)}</td>
                      <td>
                        {dadosRelatorio.despesasCentavos
                          ? (
                              (c.valorCentavos /
                                dadosRelatorio.despesasCentavos) *
                              100
                            ).toLocaleString("pt-BR", {
                              maximumFractionDigits: 1,
                            })
                          : "0"}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="relatorio-documento__nota">
                Nenhuma despesa confirmada neste período.
              </p>
            )}
          </section>
          <section className="relatorio-documento__secao">
            <div className="relatorio-documento__titulo">
              <span>05</span>
              <div>
                <small>DESTAQUES</small>
                <h2>Maiores despesas</h2>
              </div>
            </div>
            {maioresDespesas.length ? (
              <table>
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Categoria</th>
                    <th>Data</th>
                    <th>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {maioresDespesas.map((item, index) => (
                    <tr key={item.id}>
                      <td>
                        {index + 1}. {item.descricao}
                      </td>
                      <td>{item.categoria}</td>
                      <td>{dataLegivel(item.dataMovimento)}</td>
                      <td>{formatMoneyFromCents(item.valorCentavos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="relatorio-documento__nota">
                Nenhuma despesa confirmada neste período.
              </p>
            )}
          </section>
          <section className="relatorio-documento__secao">
            <div className="relatorio-documento__titulo">
              <span>06</span>
              <div>
                <small>ALOCAÇÕES</small>
                <h2>Movimentações por caixinha</h2>
              </div>
            </div>
            {dadosRelatorio.porCaixinha.length ? (
              <table>
                <thead>
                  <tr>
                    <th>Caixinha</th>
                    <th>Entradas</th>
                    <th>Saídas</th>
                    <th>Variação líquida</th>
                  </tr>
                </thead>
                <tbody>
                  {dadosRelatorio.porCaixinha.map((c, i) => (
                    <tr key={c.nome + "-" + i}>
                      <td>{c.nome}</td>
                      <td>{formatMoneyFromCents(c.entradasCentavos)}</td>
                      <td>{formatMoneyFromCents(c.saidasCentavos)}</td>
                      <td>
                        {formatMoneyFromCents(
                          c.entradasCentavos - c.saidasCentavos,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="relatorio-documento__nota">
                Nenhuma movimentação de caixinha neste período.
              </p>
            )}
          </section>
          <footer className="relatorio-documento__rodape">
            <span>TANGERINA FINANCEIRO</span>
            <span>Documento gerado localmente · Dados privados do usuário</span>
          </footer>
        </article>
      )}
      <main className="app-shell relatorios-page">
        <header className="app-header">
          <AppBrand />
          <BackNavigation />
        </header>
        <section className="dashboard-greeting">
          <p>ANÁLISE FINANCEIRA</p>
          <h1>
            Seus <em>relatórios</em>
          </h1>
          <span>Entenda para onde seu dinheiro está indo.</span>
          <button
            className="relatorios-exportar"
            type="button"
            onClick={solicitarImpressao}
            disabled={!dados || periodoInvalido}
          >
            <FiPrinter size={16} aria-hidden="true" />
            Exportar relatório em PDF
          </button>
        </section>

        <section
          className="relatorios-periodo"
          aria-label="Período dos relatórios"
        >
          <div className="relatorios-periodo__heading">
            <FiCalendar size={17} />
            <strong>Período analisado</strong>
          </div>
          <select
            aria-label="Selecionar período"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as Periodo)}
          >
            <option value="ultimos-seis-meses">Últimos seis meses</option>
            <option value="mes-atual">Mês atual</option>
            <option value="mes-anterior">Mês anterior</option>
            <option value="personalizado">Personalizado</option>
          </select>
          {periodo === "personalizado" && (
            <div className="relatorios-datas">
              <label>
                De
                <input
                  type="date"
                  value={inicioCustom}
                  max={fimCustom}
                  onChange={(e) => setInicioCustom(e.target.value)}
                />
              </label>
              <label>
                Até
                <input
                  type="date"
                  value={fimCustom}
                  min={inicioCustom}
                  onChange={(e) => setFimCustom(e.target.value)}
                />
              </label>
            </div>
          )}
          <small className="relatorios-periodo__intervalo">
            {dataLegivel(inicio)} até {dataLegivel(fim)}
          </small>
          {dataEmissao && (
            <small className="relatorios-periodo__emissao">
              Documento gerado em {dataEmissao}
            </small>
          )}
        </section>

        {periodoInvalido ? (
          <p className="relatorios-vazio">
            Selecione um intervalo válido para consultar os relatórios.
          </p>
        ) : !dados ? (
          <p className="relatorios-vazio">
            Carregando seus dados financeiros...
          </p>
        ) : (
          <>
            <nav
              className="relatorios-paginacao"
              aria-label="Navegação dos relatórios"
            >
              <div
                className="relatorios-abas"
                role="tablist"
                aria-label="Páginas do relatório"
                onKeyDown={tratarTecladoAbas}
              >
                <button
                  type="button"
                  id="relatorios-tab-visao-geral"
                  data-aba="visao-geral"
                  role="tab"
                  aria-controls="relatorios-panel-visao-geral"
                  aria-selected={abaAtiva === "visao-geral"}
                  tabIndex={abaAtiva === "visao-geral" ? 0 : -1}
                  className={abaAtiva === "visao-geral" ? "ativo" : ""}
                  onClick={() => setAbaAtiva("visao-geral")}
                >
                  Visão geral
                </button>
                <button
                  type="button"
                  id="relatorios-tab-despesas"
                  data-aba="despesas"
                  role="tab"
                  aria-controls="relatorios-panel-despesas"
                  aria-selected={abaAtiva === "despesas"}
                  tabIndex={abaAtiva === "despesas" ? 0 : -1}
                  className={abaAtiva === "despesas" ? "ativo" : ""}
                  onClick={() => setAbaAtiva("despesas")}
                >
                  Despesas
                </button>
                <button
                  type="button"
                  id="relatorios-tab-historico"
                  data-aba="historico"
                  role="tab"
                  aria-controls="relatorios-panel-historico"
                  aria-selected={abaAtiva === "historico"}
                  tabIndex={abaAtiva === "historico" ? 0 : -1}
                  className={abaAtiva === "historico" ? "ativo" : ""}
                  onClick={() => setAbaAtiva("historico")}
                >
                  Histórico e caixinhas
                </button>
              </div>
              <div className="relatorios-paginacao__controles">
                <span>
                  Página {indiceAba + 1} de {abasRelatorio.length}
                </span>
                <button
                  type="button"
                  aria-label="Página anterior"
                  onClick={() => navegarAbas(-1)}
                  disabled={indiceAba === 0}
                >
                  <FiChevronLeft />
                </button>
                <button
                  type="button"
                  aria-label="Próxima página"
                  onClick={() => navegarAbas(1)}
                  disabled={indiceAba === abasRelatorio.length - 1}
                >
                  <FiChevronRight />
                </button>
              </div>
            </nav>
            <div
              id="relatorios-panel-visao-geral"
              className="relatorios-pagina-conteudo"
              role="tabpanel"
              aria-labelledby="relatorios-tab-visao-geral"
              tabIndex={0}
              hidden={abaAtiva !== "visao-geral"}
            >
              <div className="relatorios-analises">
                <section
                  className="relatorios-resumo relatorios-bento__resumo"
                  aria-label="Resumo financeiro do período"
                >
                  <article className="relatorio-total relatorio-total--entrada">
                    <span>
                      <FiTrendingUp /> Entradas
                    </span>
                    <strong>
                      {formatMoneyFromCents(dadosRelatorio.receitasCentavos)}
                    </strong>
                  </article>
                  <article className="relatorio-total relatorio-total--saida">
                    <span>
                      <FiTrendingDown /> Saídas
                    </span>
                    <strong>
                      {formatMoneyFromCents(dadosRelatorio.despesasCentavos)}
                    </strong>
                  </article>
                  <article className="relatorio-resultado">
                    <span>Resultado do período</span>
                    <strong>
                      {formatMoneyFromCents(dadosRelatorio.resultadoCentavos)}
                    </strong>
                    <small>
                      {dadosRelatorio.quantidadeMovimentos} movimentações
                      confirmadas consideradas
                    </small>
                  </article>
                </section>

                {indicadores && (
                  <section
                    className="relatorio-secao saude-financeira relatorios-analises__destaque"
                    aria-label="Indicadores de saúde financeira"
                  >
                    <div className="relatorio-secao__titulo">
                      <div>
                        <span>SAÚDE FINANCEIRA</span>
                        <h2>Como está seu equilíbrio financeiro?</h2>
                      </div>
                      <FiTrendingUp size={20} />
                    </div>
                    <div className="saude-financeira__grid">
                      <article className="saude-financeira__card">
                        <span>Receitas usadas em despesas</span>
                        <strong>
                          {percentualSaude(
                            indicadores.comprometimentoRendaPercentual,
                          )}
                        </strong>
                        <small>
                          Quanto das receitas foi usado para pagar despesas.
                        </small>
                      </article>
                      <article className="saude-financeira__card">
                        <span>Resultado após despesas</span>
                        <strong>
                          {percentualSaude(indicadores.poupancaPercentual)}
                        </strong>
                        <small>
                          Quanto das receitas restou depois das despesas. Pode
                          ser negativo.
                        </small>
                      </article>
                      <article className="saude-financeira__card">
                        <span>Cobertura das despesas</span>
                        <strong>
                          {indicadores.relacaoEntradasSaidas === null
                            ? "Indisponível"
                            : indicadores.relacaoEntradasSaidas.toLocaleString(
                                "pt-BR",
                                { maximumFractionDigits: 2 },
                              ) + "×"}
                        </strong>
                        <small>
                          Quantas vezes as receitas cobrem as despesas.
                        </small>
                      </article>
                    </div>
                    <small className="relatorio-nota">
                      Indicadores calculados para {dataLegivel(inicio)} a{" "}
                      {dataLegivel(fim)}. Considera apenas receitas e despesas
                      confirmadas; transferências internas não são renda nem
                      despesa. Patrimônio não soma caixinhas novamente.
                      Percentuais indisponíveis indicam ausência de base para o
                      cálculo. Períodos parciais mostram apenas os lançamentos
                      confirmados registrados até a data final, sem projeções.
                    </small>
                  </section>
                )}

                <section
                  className="relatorio-secao relatorios-patrimonio"
                  aria-label="Evolução do patrimônio"
                >
                  <div className="relatorio-secao__titulo">
                    <div>
                      <span>PATRIMÔNIO</span>
                      <h2>Evolução do patrimônio</h2>
                      <small>
                        Saldo consolidado no fim de cada mês · contas ativas
                      </small>
                    </div>
                    <FiTrendingUp size={20} />
                  </div>
                  <div className="saude-financeira__patrimonio">
                    {patrimonioPontos.length ? (
                      <div className="saude-financeira__grafico-wrap">
                        <svg
                          className="saude-financeira__grafico"
                          viewBox="0 0 1000 220"
                          role="img"
                          aria-label="Gráfico da evolução mensal do patrimônio"
                        >
                          {[0, 1, 2, 3].map((n) => {
                            const valor =
                              patrimonioMin + (patrimonioRange * (3 - n)) / 3;
                            const y = 24 + n * 48;
                            return (
                              <g key={n}>
                                <line x1="122" x2="970" y1={y} y2={y} />
                                <text
                                  className="saude-financeira__eixo-y"
                                  x="108"
                                  y={y + 4}
                                  textAnchor="end"
                                >
                                  {formatMoneyFromCents(Math.round(valor))}
                                </text>
                              </g>
                            );
                          })}
                          {patrimonioPontos.length > 1 && (
                            <polygon points={patrimonioArea} />
                          )}
                          {patrimonioPontos.length > 1 && (
                            <polyline points={patrimonioLinha} />
                          )}
                          {patrimonioPontos.map((item) => (
                            <g key={item.mes}>
                              <circle cx={item.x} cy={item.y} r="6">
                                <title>
                                  {mesLegivel(item.mes)}:{" "}
                                  {formatMoneyFromCents(
                                    item.patrimonioCentavos,
                                  )}
                                </title>
                              </circle>
                              <text
                                className="saude-financeira__eixo-x"
                                x={item.x}
                                y="207"
                                textAnchor="middle"
                              >
                                {mesLegivel(item.mes)}
                              </text>
                            </g>
                          ))}
                        </svg>
                        <div className="saude-financeira__grafico-valores">
                          {patrimonioPontos.map((item) => (
                            <div key={item.mes}>
                              <span>{mesLegivel(item.mes)}</span>
                              <strong>
                                {formatMoneyFromCents(item.patrimonioCentavos)}
                              </strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="relatorio-vazio">
                        Ainda não há histórico patrimonial para exibir.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </div>
            <div
              id="relatorios-panel-despesas"
              className="relatorios-pagina-conteudo"
              role="tabpanel"
              aria-labelledby="relatorios-tab-despesas"
              tabIndex={0}
              hidden={abaAtiva !== "despesas"}
            >
              <div className="relatorios-analises">
                {comparacao && (
                  <section
                    className="relatorio-secao relatorio-tendencia relatorios-bento__comparacao"
                    aria-label="Comparação de despesas"
                  >
                    <div className="relatorio-secao__titulo">
                      <div>
                        <span>COMPARAÇÃO DE PERÍODOS</span>
                        <h2>Como estão suas despesas?</h2>
                      </div>
                      <FiBarChart2 size={20} />
                    </div>
                    <div className="relatorio-tendencia__valores">
                      <div>
                        <small>Período atual</small>
                        <strong>
                          {formatMoneyFromCents(comparacao.atualCentavos)}
                        </strong>
                      </div>
                      <div>
                        <small>Período anterior</small>
                        <strong>
                          {formatMoneyFromCents(comparacao.anteriorCentavos)}
                        </strong>
                      </div>
                    </div>
                    <div
                      className={`relatorio-variacao relatorio-variacao--${comparacao.tendencia}`}
                    >
                      {comparacao.tendencia === "aumento" ? (
                        <FiArrowUpRight />
                      ) : comparacao.tendencia === "reducao" ? (
                        <FiArrowDownRight />
                      ) : null}
                      <strong>
                        {percentualLegivel(comparacao.variacaoPercentual)}
                      </strong>
                      <span>
                        {textoTendencia(comparacao.tendencia)} nas despesas
                      </span>
                    </div>
                    <small className="relatorio-nota">
                      Comparação com{" "}
                      {dataLegivel(comparacao.periodoAnterior.inicio)} a{" "}
                      {dataLegivel(comparacao.periodoAnterior.fim)}. Aumento
                      representa maior saída; redução representa menor saída.
                    </small>
                  </section>
                )}

                <section className="relatorio-secao relatorios-bento__categorias">
                  <div className="relatorio-secao__titulo">
                    <div>
                      <span>DETALHAMENTO</span>
                      <h2>Despesas por categoria</h2>
                    </div>
                    <FiBarChart2 size={20} />
                  </div>
                  {dadosRelatorio.porCategoria.length ? (
                    <div className="relatorio-lista">
                      {dadosRelatorio.porCategoria.map((c) => (
                        <div className="relatorio-categoria" key={c.nome}>
                          <div className="relatorio-linha">
                            <strong>{c.nome}</strong>
                            <span>{formatMoneyFromCents(c.valorCentavos)}</span>
                          </div>
                          <div className="relatorio-barra">
                            <span
                              style={{
                                width: `${(c.valorCentavos / maiorCategoria) * 100}%`,
                              }}
                            />
                          </div>
                          <small>
                            {dadosRelatorio.despesasCentavos
                              ? (
                                  (c.valorCentavos /
                                    dadosRelatorio.despesasCentavos) *
                                  100
                                ).toLocaleString("pt-BR", {
                                  maximumFractionDigits: 1,
                                })
                              : "0"}
                            % das despesas
                          </small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="relatorio-vazio">
                      Nenhuma despesa confirmada neste período.
                    </p>
                  )}
                </section>

                {comparacao && (
                  <section className="relatorio-secao relatorios-bento__evolucao-categoria">
                    <div className="relatorio-secao__titulo">
                      <div>
                        <span>EVOLUÇÃO POR CATEGORIA</span>
                        <h2>O que mudou?</h2>
                      </div>
                      <FiTrendingUp size={20} />
                    </div>
                    {comparacao.porCategoria.length ? (
                      <div className="relatorio-lista">
                        {comparacao.porCategoria.slice(0, 8).map((c) => (
                          <article
                            className="relatorio-comparacao-categoria"
                            key={c.nome}
                          >
                            <div className="relatorio-linha">
                              <strong>{c.nome}</strong>
                              <span
                                className={`relatorio-estado relatorio-estado--${c.tendencia}`}
                              >
                                {textoTendencia(c.tendencia)}
                              </span>
                            </div>
                            <div className="relatorio-comparacao-categoria__valores">
                              <span>
                                Atual{" "}
                                <strong>
                                  {formatMoneyFromCents(c.atualCentavos)}
                                </strong>
                              </span>
                              <span>
                                Anterior{" "}
                                <strong>
                                  {formatMoneyFromCents(c.anteriorCentavos)}
                                </strong>
                              </span>
                            </div>
                            <div className="relatorio-linha relatorio-comparacao-categoria__variacao">
                              <small>Variação</small>
                              <strong>
                                {c.variacaoCentavos > 0 ? "+" : ""}
                                {formatMoneyFromCents(c.variacaoCentavos)}{" "}
                                <small>
                                  ({percentualLegivel(c.variacaoPercentual)})
                                </small>
                              </strong>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="relatorio-vazio">
                        Sem despesas nos dois períodos comparados.
                      </p>
                    )}
                    <small className="relatorio-nota">
                      Categorias sem despesas no período anterior não recebem
                      percentual para evitar uma comparação enganosa.
                    </small>
                  </section>
                )}

                <section className="relatorio-secao relatorios-bento__maiores">
                  <div className="relatorio-secao__titulo">
                    <div>
                      <span>MAIORES VALORES</span>
                      <h2>Despesas de destaque</h2>
                    </div>
                    <FiTrendingDown size={20} />
                  </div>
                  {maioresDespesas.length ? (
                    <div className="relatorio-lista">
                      {maioresDespesas.map((despesa, index) => (
                        <div
                          className="relatorio-maior-despesa"
                          key={despesa.id}
                        >
                          <span className="relatorio-maior-despesa__indice">
                            {index + 1}
                          </span>
                          <div>
                            <strong>{despesa.descricao}</strong>
                            <small>
                              {despesa.categoria} ·{" "}
                              {dataLegivel(despesa.dataMovimento)}
                            </small>
                          </div>
                          <strong>
                            {formatMoneyFromCents(despesa.valorCentavos)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="relatorio-vazio">
                      Nenhuma despesa confirmada neste período.
                    </p>
                  )}
                </section>
              </div>
            </div>
            <div
              id="relatorios-panel-historico"
              className="relatorios-pagina-conteudo"
              role="tabpanel"
              aria-labelledby="relatorios-tab-historico"
              tabIndex={0}
              hidden={abaAtiva !== "historico"}
            >
              <div className="relatorios-analises">
                <section className="relatorio-secao relatorios-bento__historico">
                  <div className="relatorio-secao__titulo">
                    <div>
                      <span>ÚLTIMOS SEIS MESES</span>
                      <h2>Histórico mensal</h2>
                    </div>
                    <FiBarChart2 size={20} />
                  </div>
                  {historico.length ? (
                    <>
                      <div className="relatorio-legenda">
                        <span>
                          <i className="relatorio-legenda__entrada" /> Entradas
                        </span>
                        <span>
                          <i className="relatorio-legenda__saida" /> Saídas
                        </span>
                      </div>
                      <div className="relatorio-historico">
                        {historico.map((m) => (
                          <div className="relatorio-historico__mes" key={m.mes}>
                            <div className="relatorio-historico__barras">
                              <span
                                className="relatorio-historico__entrada"
                                style={{
                                  height: `${(m.receitasCentavos / maiorHistorico) * 100}%`,
                                }}
                                title={`Entradas: ${formatMoneyFromCents(m.receitasCentavos)}`}
                              />
                              <span
                                className="relatorio-historico__saida"
                                style={{
                                  height: `${(m.despesasCentavos / maiorHistorico) * 100}%`,
                                }}
                                title={`Saídas: ${formatMoneyFromCents(m.despesasCentavos)}`}
                              />
                            </div>
                            <small>{mesLegivel(m.mes)}</small>
                            <div className="relatorio-historico__valores">
                              <span title="Entradas">
                                E {formatMoneyFromCents(m.receitasCentavos)}
                              </span>
                              <span title="Saídas">
                                S {formatMoneyFromCents(m.despesasCentavos)}
                              </span>
                            </div>
                            <strong
                              className={
                                m.resultadoCentavos < 0
                                  ? "relatorio-historico__negativo"
                                  : ""
                              }
                            >
                              Resultado{" "}
                              {formatMoneyFromCents(m.resultadoCentavos)}
                            </strong>
                          </div>
                        ))}
                      </div>
                      <small className="relatorio-nota">
                        Resultado mensal = entradas confirmadas menos saídas
                        confirmadas. Transferências internas não entram no
                        cálculo.
                      </small>
                    </>
                  ) : (
                    <p className="relatorio-vazio">
                      Ainda não há histórico para exibir.
                    </p>
                  )}
                </section>

                <section className="relatorio-secao relatorios-bento__caixinhas">
                  <div className="relatorio-secao__titulo">
                    <div>
                      <span>ALOCAÇÕES</span>
                      <h2>Movimentações por caixinha</h2>
                    </div>
                    <FiBarChart2 size={20} />
                  </div>
                  {dadosRelatorio.porCaixinha.length ? (
                    <div className="relatorio-lista">
                      {dadosRelatorio.porCaixinha.map((c, i) => (
                        <div
                          className="relatorio-caixinha"
                          key={c.nome + "-" + i}
                        >
                          <strong>{c.nome}</strong>
                          <div className="relatorio-linha">
                            <small>Entradas</small>
                            <span className="relatorio-valor-positivo">
                              {formatMoneyFromCents(c.entradasCentavos)}
                            </span>
                          </div>
                          <div className="relatorio-linha">
                            <small>Saídas</small>
                            <span>
                              {formatMoneyFromCents(c.saidasCentavos)}
                            </span>
                          </div>
                          <div className="relatorio-linha relatorio-linha--saldo">
                            <small>Variação líquida</small>
                            <strong>
                              {formatMoneyFromCents(
                                c.entradasCentavos - c.saidasCentavos,
                              )}
                            </strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="relatorio-vazio">
                      Nenhuma movimentação de caixinha neste período.
                    </p>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
      <BottomNavigation active="/mais" />
    </>
  );
}
