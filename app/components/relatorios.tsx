"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiArrowDownRight, FiArrowUpRight, FiBarChart2, FiCalendar,
  FiTrendingDown, FiTrendingUp,
} from "react-icons/fi";
import { AppBrand } from "@/components/app-brand";
import { BottomNavigation } from "@/components/bottom-navigation";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import type { Alocacao, Caixinha, Conta, EfeitoSaldo, Movimento } from "@/lib/persistence/entities";
import { calcularIndicadoresSaudeFinanceira } from "@/lib/persistence/saude-financeira/calcular";
import {
  calcularComparacaoDespesas,
  calcularHistoricoMensal,
  calcularMaioresDespesas,
  calcularRelatorioFinanceiro,
} from "@/lib/persistence/relatorios/calcular";

type Dados = { movimentos: Movimento[]; alocacoes: Alocacao[]; caixinhas: Caixinha[]; contas: Conta[]; efeitosSaldo: EfeitoSaldo[] };
type Periodo = "ultimos-seis-meses" | "mes-atual" | "mes-anterior" | "personalizado";

function iso(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}
function dataLegivel(valor: string) {
  if (!valor) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(valor + "T12:00:00"));
}
function mesLegivel(valor: string) {
  const [ano, mes] = valor.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(ano, mes - 1, 1)).replace(".", "");
}
function percentualLegivel(valor: number | null) {
  return valor === null ? "Sem base anterior" : `${valor > 0 ? "+" : ""}${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}
function textoTendencia(tendencia: "aumento" | "reducao" | "estavel" | "sem_base") {
  if (tendencia === "aumento") return "Aumento";
  if (tendencia === "reducao") return "Redução";
  if (tendencia === "estavel") return "Estável";
  return "Sem base";
}

function caminhoSuave(pontos: { x: number; y: number }[]) {
  if (pontos.length < 2) return "";
  let caminho = `M ${pontos[0].x} ${pontos[0].y}`;
  for (let i = 1; i < pontos.length; i++) {
    const anterior = pontos[i - 1];
    const atual = pontos[i];
    const meioX = (anterior.x + atual.x) / 2;
    caminho += ` Q ${anterior.x} ${anterior.y} ${meioX} ${(anterior.y + atual.y) / 2}`;
  }
  const penultimo = pontos[pontos.length - 2];
  const ultimo = pontos[pontos.length - 1];
  caminho += ` Q ${penultimo.x} ${penultimo.y} ${ultimo.x} ${ultimo.y}`;
  return caminho;
}

export function Relatorios() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [periodo, setPeriodo] = useState<Periodo>("ultimos-seis-meses");
  const hoje = new Date();
  const [inicioCustom, setInicioCustom] = useState(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
  const [fimCustom, setFimCustom] = useState(iso(hoje));
  const inicioAtual = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const fimAtual = iso(hoje);
  const inicioAnterior = iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));
  const fimAnterior = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0));
  const inicioSeisMeses = iso(new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1));
  const inicio = periodo === "ultimos-seis-meses" ? inicioSeisMeses : periodo === "mes-atual" ? inicioAtual : periodo === "mes-anterior" ? inicioAnterior : inicioCustom;
  const fim = periodo === "ultimos-seis-meses" || periodo === "mes-atual" ? fimAtual : periodo === "mes-anterior" ? fimAnterior : fimCustom;

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const db = getDatabase();
      await db.open();
      const [movimentos, alocacoes, caixinhas, contas, efeitosSaldo] = await Promise.all([
        db.movimentos.toArray(), db.alocacoes.toArray(), db.caixinhas.toArray(),
        db.contas.toArray(), db.efeitosSaldo.toArray(),
      ]);
      if (ativo) setDados({ movimentos, alocacoes, caixinhas, contas, efeitosSaldo });
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  const periodoInvalido = !inicio || !fim || inicio > fim;
  const relatorio = useMemo(
    () => dados && !periodoInvalido ? calcularRelatorioFinanceiro(dados, inicio, fim) : null,
    [dados, inicio, fim, periodoInvalido],
  );
  const comparacao = useMemo(
    () => dados && !periodoInvalido ? calcularComparacaoDespesas(dados, inicio, fim) : null,
    [dados, inicio, fim, periodoInvalido],
  );
  const indicadores = useMemo(() => {
    if (!dados || periodoInvalido) return null;
    const [ano, mes, dia] = fim.split("-").map(Number);
    const dataFim = new Date(ano, mes - 1, dia);
    const inicioHistorico = iso(new Date(dataFim.getFullYear(), dataFim.getMonth() - 5, 1));
    return calcularIndicadoresSaudeFinanceira(dados, inicio, fim, inicioHistorico);
  }, [dados, inicio, fim, periodoInvalido]);
  const percentualSaude = (valor: number | null) => valor === null
    ? "Indisponível"
    : `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  const maioresDespesas = useMemo(
    () => dados && !periodoInvalido ? calcularMaioresDespesas(dados, inicio, fim, 5) : [],
    [dados, inicio, fim, periodoInvalido],
  );
  const historico = useMemo(() => {
    if (!dados || periodoInvalido) return [];
    const [ano, mes, dia] = fim.split("-").map(Number);
    const ultimoDia = new Date(ano, mes - 1, dia);
    const inicioHistorico = iso(new Date(ultimoDia.getFullYear(), ultimoDia.getMonth() - 5, 1));
    return calcularHistoricoMensal(dados, inicioHistorico, fim);
  }, [dados, fim, periodoInvalido]);

  const dadosRelatorio = relatorio ?? {
    receitasCentavos: 0, despesasCentavos: 0, resultadoCentavos: 0,
    quantidadeMovimentos: 0, porCategoria: [], porCaixinha: [],
  };
  const maiorCategoria = Math.max(1, ...dadosRelatorio.porCategoria.map(c => c.valorCentavos));
  const maiorHistorico = Math.max(
    1,
    ...historico.flatMap(m => [m.receitasCentavos, m.despesasCentavos]),
  );

  return <>
    <main className="app-shell relatorios-page">
      <header className="app-header"><AppBrand /></header>
      <section className="dashboard-greeting">
        <p>ANÁLISE FINANCEIRA</p>
        <h1>Seus <em>relatórios</em></h1>
        <span>Entenda para onde seu dinheiro está indo.</span>
      </section>

      <section className="relatorios-periodo" aria-label="Período dos relatórios">
        <div className="relatorios-periodo__heading"><FiCalendar size={17} /><strong>Período analisado</strong></div>
        <select aria-label="Selecionar período" value={periodo} onChange={e => setPeriodo(e.target.value as Periodo)}>
          <option value="ultimos-seis-meses">Últimos 6 meses</option>
          <option value="mes-atual">Mês atual</option>
          <option value="mes-anterior">Mês anterior</option>
          <option value="personalizado">Personalizado</option>
        </select>
        {periodo === "personalizado" && <div className="relatorios-datas">
          <label>De<input type="date" value={inicioCustom} max={fimCustom} onChange={e => setInicioCustom(e.target.value)} /></label>
          <label>Até<input type="date" value={fimCustom} min={inicioCustom} onChange={e => setFimCustom(e.target.value)} /></label>
        </div>}
        <small>{dataLegivel(inicio)} até {dataLegivel(fim)}</small>
      </section>

      {periodoInvalido ? <p className="relatorios-vazio">Selecione um intervalo válido para consultar os relatórios.</p>
        : !dados ? <p className="relatorios-vazio">Carregando seus dados financeiros...</p> : <>
        <section className="relatorios-resumo" aria-label="Resumo financeiro do período">
          <article className="relatorio-total relatorio-total--entrada">
            <span><FiTrendingUp /> Entradas</span>
            <strong>{formatMoneyFromCents(dadosRelatorio.receitasCentavos)}</strong>
          </article>
          <article className="relatorio-total relatorio-total--saida">
            <span><FiTrendingDown /> Saídas</span>
            <strong>{formatMoneyFromCents(dadosRelatorio.despesasCentavos)}</strong>
          </article>
          <article className="relatorio-resultado">
            <span>Resultado do período</span>
            <strong>{formatMoneyFromCents(dadosRelatorio.resultadoCentavos)}</strong>
            <small>{dadosRelatorio.quantidadeMovimentos} movimentações confirmadas consideradas</small>
          </article>
        </section>

        {indicadores && <section className="relatorio-secao saude-financeira relatorios-saude" aria-label="Indicadores de saúde financeira">
          <div className="relatorio-secao__titulo">
            <div><span>SAÚDE FINANCEIRA</span><h2>Como está seu equilíbrio financeiro?</h2></div>
            <FiTrendingUp size={20} />
          </div>
          <div className="saude-financeira__grid">
            <article className="saude-financeira__card">
              <span>Renda comprometida</span>
              <strong>{percentualSaude(indicadores.comprometimentoRendaPercentual)}</strong>
              <small>Despesas ÷ receitas</small>
            </article>
            <article className="saude-financeira__card">
              <span>Renda poupada</span>
              <strong>{percentualSaude(indicadores.poupancaPercentual)}</strong>
              <small>Resultado ÷ receitas</small>
            </article>
            <article className="saude-financeira__card">
              <span>Entradas / saídas</span>
              <strong>{indicadores.relacaoEntradasSaidas === null ? "Indisponível" : indicadores.relacaoEntradasSaidas.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "×"}</strong>
              <small>Receitas ÷ despesas</small>
            </article>
          </div>
          <div className="saude-financeira__patrimonio">
            <div><strong>Evolução do patrimônio</strong><small>Saldo consolidado no fim de cada mês · contas ativas</small></div>
            {indicadores.evolucaoPatrimonio.length ? (() => {
              const serie = indicadores.evolucaoPatrimonio;
              const valores = serie.map(item => item.patrimonioCentavos);
              const minimo = Math.min(...valores);
              const maximo = Math.max(...valores);
              const amplitude = Math.max(maximo - minimo, Math.abs(maximo) * 0.08, 10000);
              const limiteMinimo = minimo - amplitude * 0.12;
              const limiteMaximo = maximo + amplitude * 0.12;
              const largura = 640;
              const altura = 230;
              const margem = { esquerda: 78, direita: 18, topo: 20, base: 42 };
              const areaLargura = largura - margem.esquerda - margem.direita;
              const areaAltura = altura - margem.topo - margem.base;
              const pontos = serie.map((item, indice) => ({
                ...item,
                x: margem.esquerda + (serie.length === 1 ? areaLargura / 2 : indice / (serie.length - 1) * areaLargura),
                y: margem.topo + (limiteMaximo - item.patrimonioCentavos) / (limiteMaximo - limiteMinimo) * areaAltura,
              }));
              const linha = caminhoSuave(pontos);
              const baseY = altura - margem.base;
              const area = pontos.length ? `${linha} L ${pontos[pontos.length - 1].x} ${baseY} L ${pontos[0].x} ${baseY} Z` : "";
              const niveis = [0, 0.5, 1].map(fracao => ({
                y: margem.topo + fracao * areaAltura,
                valor: limiteMaximo - fracao * (limiteMaximo - limiteMinimo),
              }));
              return <div className="saude-financeira__grafico">
                <div className="saude-financeira__grafico-destaque">
                  <span>Patrimônio mais recente</span>
                  <strong>{formatMoneyFromCents(serie[serie.length - 1].patrimonioCentavos)}</strong>
                </div>
                <svg viewBox={`0 0 ${largura} ${altura}`} role="img"
                  aria-label={`Evolução do patrimônio nos últimos meses: ${serie.map(item => `${mesLegivel(item.mes)} ${formatMoneyFromCents(item.patrimonioCentavos)}`).join("; ")}`}
                  preserveAspectRatio="xMidYMid meet">
                  <defs><linearGradient id="patrimonio-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--emerald)" stopOpacity=".2" />
                    <stop offset="100%" stopColor="var(--emerald)" stopOpacity=".015" />
                  </linearGradient></defs>
                  {niveis.map((nivel, indice) => <g key={indice}>
                    <line x1={margem.esquerda} y1={nivel.y} x2={largura - margem.direita} y2={nivel.y} className="patrimonio-grade" />
                    <text x={margem.esquerda - 10} y={nivel.y + 4} textAnchor="end" className="patrimonio-eixo">{formatMoneyFromCents(Math.round(nivel.valor))}</text>
                  </g>)}
                  <path d={area} fill="url(#patrimonio-area)" />
                  <path d={linha} className="patrimonio-linha" />
                  {pontos.map(ponto => <g key={ponto.mes}>
                    <circle cx={ponto.x} cy={ponto.y} r="5" className="patrimonio-ponto">
                      <title>{mesLegivel(ponto.mes)}: {formatMoneyFromCents(ponto.patrimonioCentavos)}</title>
                    </circle>
                    <text x={ponto.x} y={altura - 13} textAnchor="middle" className="patrimonio-mes">{mesLegivel(ponto.mes)}</text>
                  </g>)}
                </svg>
              </div>;
            })() : <p className="relatorio-vazio">Ainda não há histórico patrimonial para exibir.</p>}
          </div>
          <small className="relatorio-nota">Indicadores calculados para {dataLegivel(inicio)} a {dataLegivel(fim)}. Considera apenas receitas e despesas confirmadas; transferências internas não são renda nem despesa. Patrimônio não soma caixinhas novamente. Percentuais indisponíveis indicam ausência de base para o cálculo. Períodos parciais mostram apenas os lançamentos confirmados registrados até a data final, sem projeções.</small>
        </section>}

        <div className="relatorios-detalhes-grid">
        {comparacao && <section className="relatorio-secao relatorio-tendencia relatorios-comparacao" aria-label="Comparação de despesas">
          <div className="relatorio-secao__titulo">
            <div><span>COMPARAÇÃO DE PERÍODOS</span><h2>Como estão suas despesas?</h2></div>
            <FiBarChart2 size={20} />
          </div>
          <div className="relatorio-tendencia__valores">
            <div><small>Período atual</small><strong>{formatMoneyFromCents(comparacao.atualCentavos)}</strong></div>
            <div><small>Período anterior</small><strong>{formatMoneyFromCents(comparacao.anteriorCentavos)}</strong></div>
          </div>
          <div className={`relatorio-variacao relatorio-variacao--${comparacao.tendencia}`}>
            {comparacao.tendencia === "aumento" ? <FiArrowUpRight /> : comparacao.tendencia === "reducao" ? <FiArrowDownRight /> : null}
            <strong>{percentualLegivel(comparacao.variacaoPercentual)}</strong>
            <span>{textoTendencia(comparacao.tendencia)} nas despesas</span>
          </div>
          <small className="relatorio-nota">Comparação com {dataLegivel(comparacao.periodoAnterior.inicio)} a {dataLegivel(comparacao.periodoAnterior.fim)}. Aumento representa maior saída; redução representa menor saída.</small>
        </section>}

        <section className="relatorio-secao relatorios-categorias">
          <div className="relatorio-secao__titulo">
            <div><span>DETALHAMENTO</span><h2>Despesas por categoria</h2></div>
            <FiBarChart2 size={20} />
          </div>
          {dadosRelatorio.porCategoria.length ? <div className="relatorio-lista">
            {dadosRelatorio.porCategoria.map(c => <div className="relatorio-categoria" key={c.nome}>
              <div className="relatorio-linha"><strong>{c.nome}</strong><span>{formatMoneyFromCents(c.valorCentavos)}</span></div>
              <div className="relatorio-barra"><span style={{ width: `${c.valorCentavos / maiorCategoria * 100}%` }} /></div>
              <small>{dadosRelatorio.despesasCentavos ? (c.valorCentavos / dadosRelatorio.despesasCentavos * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "0"}% das despesas</small>
            </div>)}
          </div> : <p className="relatorio-vazio">Nenhuma despesa confirmada neste período.</p>}
        </section>

        {comparacao && <section className="relatorio-secao relatorios-categorias-comparacao">
          <div className="relatorio-secao__titulo">
            <div><span>EVOLUÇÃO POR CATEGORIA</span><h2>O que mudou?</h2></div>
            <FiTrendingUp size={20} />
          </div>
          {comparacao.porCategoria.length ? <div className="relatorio-lista">
            {comparacao.porCategoria.slice(0, 8).map(c => <article className="relatorio-comparacao-categoria" key={c.nome}>
              <div className="relatorio-linha"><strong>{c.nome}</strong><span className={`relatorio-estado relatorio-estado--${c.tendencia}`}>{textoTendencia(c.tendencia)}</span></div>
              <div className="relatorio-comparacao-categoria__valores">
                <span>Atual <strong>{formatMoneyFromCents(c.atualCentavos)}</strong></span>
                <span>Anterior <strong>{formatMoneyFromCents(c.anteriorCentavos)}</strong></span>
              </div>
              <div className="relatorio-linha relatorio-comparacao-categoria__variacao">
                <small>Variação</small>
                <strong>{c.variacaoCentavos > 0 ? "+" : ""}{formatMoneyFromCents(c.variacaoCentavos)} <small>({percentualLegivel(c.variacaoPercentual)})</small></strong>
              </div>
            </article>)}
          </div> : <p className="relatorio-vazio">Sem despesas nos dois períodos comparados.</p>}
          <small className="relatorio-nota">Categorias sem despesas no período anterior não recebem percentual para evitar uma comparação enganosa.</small>
        </section>}

        <section className="relatorio-secao relatorios-destaques">
          <div className="relatorio-secao__titulo">
            <div><span>MAIORES VALORES</span><h2>Despesas de destaque</h2></div>
            <FiTrendingDown size={20} />
          </div>
          {maioresDespesas.length ? <div className="relatorio-lista">
            {maioresDespesas.map((despesa, index) => <div className="relatorio-maior-despesa" key={despesa.id}>
              <span className="relatorio-maior-despesa__indice">{index + 1}</span>
              <div><strong>{despesa.descricao}</strong><small>{despesa.categoria} · {dataLegivel(despesa.dataMovimento)}</small></div>
              <strong>{formatMoneyFromCents(despesa.valorCentavos)}</strong>
            </div>)}
          </div> : <p className="relatorio-vazio">Nenhuma despesa confirmada neste período.</p>}
        </section>

        <section className="relatorio-secao relatorios-historico">
          <div className="relatorio-secao__titulo">
            <div><span>ÚLTIMOS SEIS MESES</span><h2>Histórico mensal</h2></div>
            <FiBarChart2 size={20} />
          </div>
          {historico.length ? <>
            <div className="relatorio-legenda">
              <span><i className="relatorio-legenda__entrada" /> Entradas</span>
              <span><i className="relatorio-legenda__saida" /> Saídas</span>
            </div>
            <div className="relatorio-historico">
              {historico.map(m => <div className="relatorio-historico__mes" key={m.mes}>
                <div className="relatorio-historico__barras">
                  <span className="relatorio-historico__entrada" style={{ height: `${m.receitasCentavos / maiorHistorico * 100}%` }} title={`Entradas: ${formatMoneyFromCents(m.receitasCentavos)}`} />
                  <span className="relatorio-historico__saida" style={{ height: `${m.despesasCentavos / maiorHistorico * 100}%` }} title={`Saídas: ${formatMoneyFromCents(m.despesasCentavos)}`} />
                </div>
                <small>{mesLegivel(m.mes)}</small>
                <strong className={m.resultadoCentavos < 0 ? "relatorio-historico__negativo" : ""}>{formatMoneyFromCents(m.resultadoCentavos)}</strong>
              </div>)}
            </div>
            <small className="relatorio-nota">Resultado mensal = entradas confirmadas menos saídas confirmadas. Transferências internas não entram no cálculo.</small>
          </> : <p className="relatorio-vazio">Ainda não há histórico para exibir.</p>}
        </section>

        <section className="relatorio-secao relatorios-alocacoes">
          <div className="relatorio-secao__titulo">
            <div><span>ALOCAÇÕES</span><h2>Movimentações por caixinha</h2></div>
            <FiBarChart2 size={20} />
          </div>
          {dadosRelatorio.porCaixinha.length ? <div className="relatorio-lista">
            {dadosRelatorio.porCaixinha.map((c, i) => <div className="relatorio-caixinha" key={c.nome + "-" + i}>
              <strong>{c.nome}</strong>
              <div className="relatorio-linha"><small>Entradas</small><span className="relatorio-valor-positivo">{formatMoneyFromCents(c.entradasCentavos)}</span></div>
              <div className="relatorio-linha"><small>Saídas</small><span>{formatMoneyFromCents(c.saidasCentavos)}</span></div>
              <div className="relatorio-linha relatorio-linha--saldo"><small>Variação líquida</small><strong>{formatMoneyFromCents(c.entradasCentavos - c.saidasCentavos)}</strong></div>
            </div>)}
          </div> : <p className="relatorio-vazio">Nenhuma movimentação de caixinha neste período.</p>}
        </section>
        </div>
      </>}
    </main>
    <BottomNavigation active="/mais" />
  </>;
}
