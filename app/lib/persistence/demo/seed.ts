import type {
  Alocacao,
  Caixinha,
  Conta,
  ContaPagar,
  EfeitoSaldo,
  Meta,
  Movimento,
  RegraDistribuicao,
} from "../entities.ts";

export interface DadosDemonstracao {
  contas: Conta[];
  caixinhas: Caixinha[];
  movimentos: Movimento[];
  efeitosSaldo: EfeitoSaldo[];
  alocacoes: Alocacao[];
  regrasDistribuicao: RegraDistribuicao[];
  contasPagar: ContaPagar[];
  metas: Meta[];
}

const DATA_REFERENCIA = "2026-06-01";
const AGORA = "2026-11-05T12:00:00.000Z";

const IDS = {
  contaPrincipal: "10000000-0000-4000-8000-000000000001",
  contaReserva: "10000000-0000-4000-8000-000000000002",
  caixinhaEssenciais: "20000000-0000-4000-8000-000000000001",
  caixinhaReserva: "20000000-0000-4000-8000-000000000002",
  caixinhaObjetivos: "20000000-0000-4000-8000-000000000003",
  regraEssenciais: "30000000-0000-4000-8000-000000000001",
  regraReserva: "30000000-0000-4000-8000-000000000002",
  regraObjetivos: "30000000-0000-4000-8000-000000000003",
  movimentoReceita: "40000000-0000-4000-8000-000000000001",
  movimentoDespesa: "40000000-0000-4000-8000-000000000002",
  movimentoTransferencia: "40000000-0000-4000-8000-000000000003",
  efeitoReceita: "50000000-0000-4000-8000-000000000001",
  efeitoDespesa: "50000000-0000-4000-8000-000000000002",
  efeitoTransferenciaSaida: "50000000-0000-4000-8000-000000000003",
  efeitoTransferenciaEntrada: "50000000-0000-4000-8000-000000000004",
  alocacaoEssenciais: "60000000-0000-4000-8000-000000000001",
  alocacaoReserva: "60000000-0000-4000-8000-000000000002",
  alocacaoObjetivos: "60000000-0000-4000-8000-000000000003",
  contaPagarInternet: "80000000-0000-4000-8000-000000000001",
  metaNotebook: "90000000-0000-4000-8000-000000000001",
} as const;

export function criarDadosDemonstracao(): DadosDemonstracao {
  const contas: Conta[] = [
    {
      id: IDS.contaPrincipal,
      nome: "Conta principal",
      tipo: "bancaria",
      instituicao: "Banco demonstrativo",
      saldoInicialCentavos: 500000,
      dataSaldoInicial: DATA_REFERENCIA,
      ativa: true,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.contaReserva,
      nome: "Reserva bancária",
      tipo: "bancaria",
      instituicao: "Banco demonstrativo",
      saldoInicialCentavos: 200000,
      dataSaldoInicial: DATA_REFERENCIA,
      ativa: true,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
  ];

  const caixinhas: Caixinha[] = [
    {
      id: IDS.caixinhaEssenciais,
      nome: "Essenciais",
      descricao: "Despesas do dia a dia",
      saldoInicialCentavos: 0,
      dataSaldoInicial: DATA_REFERENCIA,
      cor: "#0B3C2A",
      ativa: true,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.caixinhaReserva,
      nome: "Reserva",
      descricao: "Segurança financeira",
      saldoInicialCentavos: 0,
      dataSaldoInicial: DATA_REFERENCIA,
      cor: "#C59B27",
      ativa: true,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.caixinhaObjetivos,
      nome: "Objetivos",
      descricao: "Planos e conquistas",
      saldoInicialCentavos: 0,
      dataSaldoInicial: DATA_REFERENCIA,
      cor: "#1B523E",
      ativa: true,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
  ];

  const regrasDistribuicao: RegraDistribuicao[] = [
    {
      id: IDS.regraEssenciais,
      nome: "Essenciais",
      caixinhaId: IDS.caixinhaEssenciais,
      ordem: 1,
      ativa: true,
      tipoCalculo: "percentual_receita_bruta",
      percentual: 5000,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.regraReserva,
      nome: "Reserva",
      caixinhaId: IDS.caixinhaReserva,
      ordem: 2,
      ativa: true,
      tipoCalculo: "percentual_receita_bruta",
      percentual: 3000,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.regraObjetivos,
      nome: "Objetivos",
      caixinhaId: IDS.caixinhaObjetivos,
      ordem: 3,
      ativa: true,
      tipoCalculo: "percentual_receita_bruta",
      percentual: 2000,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
  ];

  const movimentos: Movimento[] = [
    {
      id: IDS.movimentoReceita,
      tipo: "receita",
      status: "confirmado",
      descricao: "Receita de demonstração",
      valorCentavos: 100000,
      dataMovimento: DATA_REFERENCIA,
      idempotencyKey: "demo-receita-2026-11",
      contaDestinoId: IDS.contaPrincipal,
      confirmedAt: AGORA,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.movimentoDespesa,
      tipo: "despesa",
      status: "confirmado",
      descricao: "Despesa de demonstração",
      valorCentavos: 25000,
      dataMovimento: DATA_REFERENCIA,
      idempotencyKey: "demo-despesa-2026-11",
      contaOrigemId: IDS.contaPrincipal,
      caixinhaId: IDS.caixinhaEssenciais,
      confirmedAt: AGORA,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
    {
      id: IDS.movimentoTransferencia,
      tipo: "transferencia_contas",
      status: "confirmado",
      descricao: "Transferência para reserva",
      valorCentavos: 50000,
      dataMovimento: DATA_REFERENCIA,
      idempotencyKey: "demo-transferencia-2026-11",
      contaOrigemId: IDS.contaPrincipal,
      contaDestinoId: IDS.contaReserva,
      confirmedAt: AGORA,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
  ];

  const efeitosSaldo: EfeitoSaldo[] = [
    {
      id: IDS.efeitoReceita,
      movimentoId: IDS.movimentoReceita,
      tipoAlvo: "conta",
      alvoId: IDS.contaPrincipal,
      valorCentavosAssinado: 100000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: IDS.efeitoDespesa,
      movimentoId: IDS.movimentoDespesa,
      tipoAlvo: "conta",
      alvoId: IDS.contaPrincipal,
      valorCentavosAssinado: -25000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: IDS.efeitoTransferenciaSaida,
      movimentoId: IDS.movimentoTransferencia,
      tipoAlvo: "conta",
      alvoId: IDS.contaPrincipal,
      valorCentavosAssinado: -50000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: IDS.efeitoTransferenciaEntrada,
      movimentoId: IDS.movimentoTransferencia,
      tipoAlvo: "conta",
      alvoId: IDS.contaReserva,
      valorCentavosAssinado: 50000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: "50000000-0000-4000-8000-000000000005",
      movimentoId: IDS.movimentoReceita,
      tipoAlvo: "caixinha",
      alvoId: IDS.caixinhaEssenciais,
      valorCentavosAssinado: 50000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: "50000000-0000-4000-8000-000000000006",
      movimentoId: IDS.movimentoReceita,
      tipoAlvo: "caixinha",
      alvoId: IDS.caixinhaReserva,
      valorCentavosAssinado: 30000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: "50000000-0000-4000-8000-000000000007",
      movimentoId: IDS.movimentoReceita,
      tipoAlvo: "caixinha",
      alvoId: IDS.caixinhaObjetivos,
      valorCentavosAssinado: 20000,
      estado: "ativo",
      createdAt: AGORA,
    },
    {
      id: "50000000-0000-4000-8000-000000000008",
      movimentoId: IDS.movimentoDespesa,
      tipoAlvo: "caixinha",
      alvoId: IDS.caixinhaEssenciais,
      valorCentavosAssinado: -25000,
      estado: "ativo",
      createdAt: AGORA,
    },
  ];

  const alocacoes: Alocacao[] = [
    {
      id: IDS.alocacaoEssenciais,
      movimentoId: IDS.movimentoReceita,
      caixinhaId: IDS.caixinhaEssenciais,
      tipo: "credito_receita",
      valorCentavos: 50000,
      regraDistribuicaoId: IDS.regraEssenciais,
      ordemAplicacao: 1,
      baseCalculoCentavos: 100000,
      percentualAplicado: 5000,
      createdAt: AGORA,
    },
    {
      id: IDS.alocacaoReserva,
      movimentoId: IDS.movimentoReceita,
      caixinhaId: IDS.caixinhaReserva,
      tipo: "credito_receita",
      valorCentavos: 30000,
      regraDistribuicaoId: IDS.regraReserva,
      ordemAplicacao: 2,
      baseCalculoCentavos: 100000,
      percentualAplicado: 3000,
      createdAt: AGORA,
    },
    {
      id: IDS.alocacaoObjetivos,
      movimentoId: IDS.movimentoReceita,
      caixinhaId: IDS.caixinhaObjetivos,
      tipo: "credito_receita",
      valorCentavos: 20000,
      regraDistribuicaoId: IDS.regraObjetivos,
      ordemAplicacao: 3,
      baseCalculoCentavos: 100000,
      percentualAplicado: 2000,
      createdAt: AGORA,
    },
  ];

  // Histórico adicional para permitir análises mensais e por categoria.
  // IDs determinísticos mantêm o seed reproduzível e evitam duplicidade entre cargas.
  const idDemo = (grupo: string, numero: number) =>
    `${grupo}-0000-4000-8000-${String(numero).padStart(12, "0")}`;
  const historico = [
    { mes: "2026-06", salario: 320000, extra: 18000, moradia: 95000, mercado: 52000, transporte: 18000, saude: 9000, lazer: 16000, educacao: 12000, transferencia: 25000 },
    { mes: "2026-07", salario: 320000, extra: 35000, moradia: 95000, mercado: 61000, transporte: 22000, saude: 0, lazer: 28000, educacao: 12000, transferencia: 30000 },
    { mes: "2026-08", salario: 335000, extra: 12000, moradia: 98000, mercado: 57000, transporte: 19000, saude: 24000, lazer: 14000, educacao: 18000, transferencia: 35000 },
    { mes: "2026-09", salario: 335000, extra: 48000, moradia: 98000, mercado: 63000, transporte: 21000, saude: 8000, lazer: 32000, educacao: 12000, transferencia: 40000 },
    { mes: "2026-10", salario: 350000, extra: 22000, moradia: 100000, mercado: 59000, transporte: 20000, saude: 12000, lazer: 19000, educacao: 25000, transferencia: 45000 },
  ] as const;
  let sequencia = 100;
  const adicionarMovimento = (
    tipo: Movimento["tipo"],
    descricao: string,
    categoria: string | undefined,
    valorCentavos: number,
    dataMovimento: string,
    contaOrigemId?: string,
    contaDestinoId?: string,
    caixinhaId?: string,
  ) => {
    const id = idDemo("40000000", sequencia++);
    movimentos.push({
      id, tipo, status: "confirmado", descricao, ...(categoria ? { categoria } : {}),
      valorCentavos, dataMovimento, idempotencyKey: `demo-${id}`,
      ...(contaOrigemId ? { contaOrigemId } : {}),
      ...(contaDestinoId ? { contaDestinoId } : {}),
      ...(caixinhaId ? { caixinhaId } : {}),
      confirmedAt: `${dataMovimento}T12:00:00.000Z`,
      createdAt: `${dataMovimento}T12:00:00.000Z`,
      updatedAt: `${dataMovimento}T12:00:00.000Z`,
    });
    return id;
  };
  const adicionarEfeito = (movimentoId: string, tipoAlvo: "conta" | "caixinha", alvoId: string, valor: number) => {
    efeitosSaldo.push({
      id: idDemo("50000000", sequencia++), movimentoId, tipoAlvo, alvoId,
      valorCentavosAssinado: valor, estado: "ativo", createdAt: AGORA,
    });
  };
  const adicionarDespesa = (data: string, descricao: string, categoria: string, valor: number, numero: number) => {
    const movimentoId = adicionarMovimento("despesa", descricao, categoria, valor, data, IDS.contaPrincipal, undefined, IDS.caixinhaEssenciais);
    adicionarEfeito(movimentoId, "conta", IDS.contaPrincipal, -valor);
    adicionarEfeito(movimentoId, "caixinha", IDS.caixinhaEssenciais, -valor);
    alocacoes.push({
      id: idDemo("60000000", sequencia++), movimentoId, caixinhaId: IDS.caixinhaEssenciais,
      tipo: "debito_despesa", valorCentavos: valor, createdAt: AGORA,
    });
  };

  for (const [indice, item] of historico.entries()) {
    const dia = (dia: string) => `${item.mes}-${dia}`;
    const receitaId = adicionarMovimento("receita", "Salário mensal", "Salário", item.salario, dia("05"), undefined, IDS.contaPrincipal);
    adicionarEfeito(receitaId, "conta", IDS.contaPrincipal, item.salario);
    const distribuicao = [
      { caixinhaId: IDS.caixinhaEssenciais, percentual: 5000, valor: Math.floor(item.salario / 2), regra: IDS.regraEssenciais },
      { caixinhaId: IDS.caixinhaReserva, percentual: 3000, valor: Math.floor(item.salario * 3 / 10), regra: IDS.regraReserva },
      { caixinhaId: IDS.caixinhaObjetivos, percentual: 2000, valor: item.salario - Math.floor(item.salario / 2) - Math.floor(item.salario * 3 / 10), regra: IDS.regraObjetivos },
    ];
    for (const [ordem, parte] of distribuicao.entries()) {
      adicionarEfeito(receitaId, "caixinha", parte.caixinhaId, parte.valor);
      alocacoes.push({
        id: idDemo("60000000", sequencia++), movimentoId: receitaId, caixinhaId: parte.caixinhaId,
        tipo: "credito_receita", valorCentavos: parte.valor, regraDistribuicaoId: parte.regra,
        ordemAplicacao: ordem + 1, baseCalculoCentavos: item.salario,
        percentualAplicado: parte.percentual, createdAt: AGORA,
      });
    }

    if (item.extra > 0) {
      const extraId = adicionarMovimento("receita", "Projeto freelancer", "Renda extra", item.extra, dia("18"), undefined, IDS.contaPrincipal);
      adicionarEfeito(extraId, "conta", IDS.contaPrincipal, item.extra);
      const reserva = Math.floor(item.extra * 7 / 10);
      const objetivo = item.extra - reserva;
      for (const [caixinhaId, valor] of [[IDS.caixinhaReserva, reserva], [IDS.caixinhaObjetivos, objetivo]] as const) {
        adicionarEfeito(extraId, "caixinha", caixinhaId, valor);
        alocacoes.push({
          id: idDemo("60000000", sequencia++), movimentoId: extraId, caixinhaId,
          tipo: "credito_receita", valorCentavos: valor, createdAt: AGORA,
        });
      }
    }

    adicionarDespesa(dia("08"), "Aluguel e moradia", "Moradia", item.moradia, indice);
    adicionarDespesa(dia("10"), "Supermercado", "Alimentação", item.mercado, indice);
    adicionarDespesa(dia("12"), "Transporte e mobilidade", "Transporte", item.transporte, indice);
    if (item.saude > 0) adicionarDespesa(dia("16"), "Farmácia e saúde", "Saúde", item.saude, indice);
    adicionarDespesa(dia("20"), "Lazer e cultura", "Lazer", item.lazer, indice);
    adicionarDespesa(dia("24"), "Cursos e materiais", "Educação", item.educacao, indice);

    const transferenciaId = adicionarMovimento("transferencia_contas", "Reforço da reserva bancária", undefined, item.transferencia, dia("27"), IDS.contaPrincipal, IDS.contaReserva);
    adicionarEfeito(transferenciaId, "conta", IDS.contaPrincipal, -item.transferencia);
    adicionarEfeito(transferenciaId, "conta", IDS.contaReserva, item.transferencia);
  }

  const contasPagar: ContaPagar[] = [
    {
      id: IDS.contaPagarInternet,
      repeticao: { ativa: true, frequencia: "mensal" },
      chaveOcorrencia: "internet-2026-11",
      descricao: "Internet",
      categoria: "Serviços",
      valorCentavos: 12000,
      dataVencimento: "2026-11-10",
      status: "pendente",
      createdAt: AGORA,
      updatedAt: AGORA,
    },
  ];

  const metas: Meta[] = [
    {
      id: IDS.metaNotebook,
      nome: "Novo notebook",
      valorAlvoCentavos: 500000,
      dataAlvo: "2027-06-30",
      modoProgresso: "saldo_atual",
      caixinhaId: IDS.caixinhaObjetivos,
      ativa: true,
      createdAt: AGORA,
      updatedAt: AGORA,
    },
  ];

  return {
    contas,
    caixinhas,
    movimentos,
    efeitosSaldo,
    alocacoes,
    regrasDistribuicao,
    contasPagar,
    metas,
  };
}
