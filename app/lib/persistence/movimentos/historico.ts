import type {
  Alocacao,
  Auditoria,
  Caixinha,
  Conta,
  EfeitoSaldo,
  Movimento,
} from "../entities.ts";

export type MovimentoDetalhado = {
  movimento: Movimento;
  contaOrigem?: string;
  contaDestino?: string;
  caixinha?: string;
  alocacoes: Array<{ nome: string; tipo: Alocacao["tipo"]; valorCentavos: number }>;
  efeitos: Array<{ nome: string; tipoAlvo: EfeitoSaldo["tipoAlvo"]; valorCentavosAssinado: number }>;
  auditorias: Auditoria[];
};

export interface DadosHistoricoMovimentos {
  movimentos: Movimento[];
  contas: Conta[];
  caixinhas: Caixinha[];
  alocacoes: Alocacao[];
  efeitos: EfeitoSaldo[];
  auditorias: Auditoria[];
}

/** Enriquece o livro de movimentos com os nomes e registros vinculados. */
export function construirHistoricoMovimentos(dados: DadosHistoricoMovimentos): MovimentoDetalhado[] {
  const nomesContas = new Map(dados.contas.map((conta) => [conta.id, conta.nome]));
  const nomesCaixinhas = new Map(dados.caixinhas.map((caixinha) => [caixinha.id, caixinha.nome]));
  const alocacoesPorMovimento = new Map<string, Alocacao[]>();
  const efeitosPorMovimento = new Map<string, EfeitoSaldo[]>();
  const auditoriasPorMovimento = new Map<string, Auditoria[]>();

  for (const alocacao of dados.alocacoes) {
    const grupo = alocacoesPorMovimento.get(alocacao.movimentoId) ?? [];
    grupo.push(alocacao);
    alocacoesPorMovimento.set(alocacao.movimentoId, grupo);
  }
  for (const efeito of dados.efeitos) {
    const grupo = efeitosPorMovimento.get(efeito.movimentoId) ?? [];
    grupo.push(efeito);
    efeitosPorMovimento.set(efeito.movimentoId, grupo);
  }
  for (const auditoria of dados.auditorias) {
    if (auditoria.entidadeTipo !== "movimentos") continue;
    const grupo = auditoriasPorMovimento.get(auditoria.entidadeId) ?? [];
    grupo.push(auditoria);
    auditoriasPorMovimento.set(auditoria.entidadeId, grupo);
  }

  return dados.movimentos
    .map((movimento): MovimentoDetalhado => ({
      movimento,
      contaOrigem: movimento.contaOrigemId ? nomesContas.get(movimento.contaOrigemId) : undefined,
      contaDestino: movimento.contaDestinoId ? nomesContas.get(movimento.contaDestinoId) : undefined,
      caixinha: movimento.caixinhaId ? nomesCaixinhas.get(movimento.caixinhaId) : undefined,
      alocacoes: (alocacoesPorMovimento.get(movimento.id) ?? []).map((alocacao) => ({
        nome: nomesCaixinhas.get(alocacao.caixinhaId) ?? "Caixinha indisponível",
        tipo: alocacao.tipo,
        valorCentavos: alocacao.valorCentavos,
      })),
      efeitos: (efeitosPorMovimento.get(movimento.id) ?? []).map((efeito) => ({
        nome: efeito.tipoAlvo === "conta"
          ? nomesContas.get(efeito.alvoId) ?? "Conta indisponível"
          : nomesCaixinhas.get(efeito.alvoId) ?? "Caixinha indisponível",
        tipoAlvo: efeito.tipoAlvo,
        valorCentavosAssinado: efeito.valorCentavosAssinado,
      })),
      auditorias: (auditoriasPorMovimento.get(movimento.id) ?? [])
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }))
    .sort((a, b) =>
      b.movimento.dataMovimento.localeCompare(a.movimento.dataMovimento) ||
      b.movimento.createdAt.localeCompare(a.movimento.createdAt),
    );
}
