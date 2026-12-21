import Dexie, { type Table } from "dexie";
import type {
  Alocacao,
  AporteMeta,
  Auditoria,
  Caixinha,
  Conta,
  ContaPagar,
  EfeitoSaldo,
  Id,
  MetadataRecord,
  Meta,
  Movimento,
  RegraDistribuicao,
} from "./entities";

export type ContextoFinanceiro = "pessoal" | "empresarial";

const CONTEXTO_STORAGE_KEY = "tangerina-contexto-financeiro";

export function getActiveContext(): ContextoFinanceiro {
  if (typeof window === "undefined") return "pessoal";
  return window.localStorage?.getItem(CONTEXTO_STORAGE_KEY) === "empresarial"
    ? "empresarial"
    : "pessoal";
}

export function setActiveContext(contexto: ContextoFinanceiro): void {
  if (typeof window === "undefined") return;
  window.localStorage?.setItem(CONTEXTO_STORAGE_KEY, contexto);
}

export class TangerinaDatabase extends Dexie {
  contas!: Table<Conta, Id>;
  caixinhas!: Table<Caixinha, Id>;
  movimentos!: Table<Movimento, Id>;
  efeitosSaldo!: Table<EfeitoSaldo, Id>;
  alocacoes!: Table<Alocacao, Id>;
  regrasDistribuicao!: Table<RegraDistribuicao, Id>;
  contasPagar!: Table<ContaPagar, Id>;
  metas!: Table<Meta, Id>;
  aportesMeta!: Table<AporteMeta, Id>;
  auditorias!: Table<Auditoria, Id>;
  metadados!: Table<MetadataRecord, string>;

  constructor(nomeBanco = "tangerina-financeiro") {
    super(nomeBanco);

    this.version(1).stores({
      contas: "id,tipo,ativa",
      caixinhas: "id,ativa",
      movimentos:
        "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
      efeitosSaldo: "id,movimentoId,[tipoAlvo+alvoId],alvoId",
      alocacoes: "id,movimentoId,caixinhaId,regraDistribuicaoId",
      regrasDistribuicao: "id,caixinhaId,[caixinhaId+ordem],ativa",
      recorrencias: "id,ativa,contaId",
      contasPagar: "id,recorrenciaId,dataVencimento,status,&chaveOcorrencia",
      metas: "id,caixinhaId,ativa",
      aportesMeta: "id,metaId,movimentoId,data",
      auditorias: "id,[entidadeTipo+entidadeId],createdAt",
      metadados: "chave",
    });

    this.version(2)
      .stores({
        contas: "id,tipo,ativa",
        caixinhas: "id,ativa",
        movimentos:
          "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
        efeitosSaldo: "id,movimentoId,[tipoAlvo+alvoId],alvoId",
        alocacoes: "id,movimentoId,caixinhaId,regraDistribuicaoId",
        regrasDistribuicao: "id,caixinhaId,[caixinhaId+ordem],ativa",
        recorrencias: "id,ativa,contaId",
        contasPagar: "id,recorrenciaId,dataVencimento,status,&chaveOcorrencia",
        metas: "id,caixinhaId,ativa",
        aportesMeta: "id,metaId,movimentoId,data",
        auditorias: "id,[entidadeTipo+entidadeId],createdAt",
        metadados: "chave",
      })
      .upgrade(async (transacao) => {
        await transacao
          .table("contasPagar")
          .toCollection()
          .modify((conta) => {
            if (
              typeof conta.categoria !== "string" ||
              !conta.categoria.trim()
            ) {
              conta.categoria = "Outros";
            }
          });
      });

    // Mantém a tabela antiga disponível nesta versão para migrar seus dados.
    this.version(4)
      .stores({
        contas: "id,tipo,ativa",
        caixinhas: "id,ativa",
        movimentos:
          "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
        efeitosSaldo: "id,movimentoId,[tipoAlvo+alvoId],alvoId",
        alocacoes: "id,movimentoId,caixinhaId,regraDistribuicaoId",
        regrasDistribuicao: "id,caixinhaId,[caixinhaId+ordem],ativa",
        recorrencias: "id,ativa,contaId",
        contasPagar:
          "id,contaOrigemRepeticaoId,dataVencimento,status,&chaveOcorrencia",
        metas: "id,caixinhaId,ativa",
        aportesMeta: "id,metaId,movimentoId,data",
        auditorias: "id,[entidadeTipo+entidadeId],createdAt",
        metadados: "chave",
      })
      .upgrade(async (transacao) => {
        const tabelaRecorrencias = transacao.table("recorrencias");
        const regras = await tabelaRecorrencias.toArray();
        const tabelaContas = transacao.table("contasPagar");
        const todasContas = await tabelaContas.toArray();
        const tabelaAuditorias = transacao.table("auditorias");
        const auditorias = await tabelaAuditorias.toArray();

        for (const regra of regras) {
          const ocorrencias = todasContas
            .filter((conta) => conta.recorrenciaId === regra.id)
            .sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
          const raiz = ocorrencias[0];
          if (!raiz) continue;

          let frequencia = regra.frequencia;
          let intervaloPersonalizado = regra.intervaloPersonalizado;
          let unidadePersonalizada = regra.unidadePersonalizada;
          let ativa = Boolean(regra.ativa);

          if (frequencia === "quinzenal") {
            frequencia = "personalizada";
            intervaloPersonalizado = 2;
            unidadePersonalizada = "semanas";
          } else if (frequencia === "diaria") {
            frequencia = "personalizada";
            intervaloPersonalizado = 1;
            unidadePersonalizada = "dias";
          } else if (
            !["semanal", "mensal", "anual", "personalizada"].includes(
              frequencia,
            )
          ) {
            frequencia = "mensal";
            ativa = false;
          }

          const repeticao = {
            ativa,
            frequencia,
            ...(intervaloPersonalizado ? { intervaloPersonalizado } : {}),
            ...(unidadePersonalizada ? { unidadePersonalizada } : {}),
            ...(regra.dataFim ? { dataFim: regra.dataFim } : {}),
          };

          await tabelaContas.update(raiz.id, {
            repeticao,
            chaveOcorrencia: `manual:${raiz.id}`,
          });

          for (const ocorrencia of ocorrencias.slice(1)) {
            await tabelaContas.update(ocorrencia.id, {
              contaOrigemRepeticaoId: raiz.id,
              chaveOcorrencia: `repeticao:${raiz.id}:${ocorrencia.dataVencimento}`,
            });
          }

          for (const auditoria of auditorias) {
            if (
              auditoria.entidadeTipo === "recorrencias" &&
              auditoria.entidadeId === regra.id
            ) {
              await tabelaAuditorias.update(auditoria.id, {
                entidadeTipo: "contasPagar",
                entidadeId: raiz.id,
                motivo:
                  auditoria.motivo ??
                  "Auditoria migrada da configuração antiga de recorrência para a conta a pagar.",
              });
            }
          }
        }

        await tabelaRecorrencias.clear();
      });

    // Remove a tabela antiga somente depois da migração concluída.
    this.version(5).stores({
      recorrencias: null,
      contas: "id,tipo,ativa",
      caixinhas: "id,ativa",
      movimentos:
        "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
      efeitosSaldo: "id,movimentoId,[tipoAlvo+alvoId],alvoId",
      alocacoes: "id,movimentoId,caixinhaId,regraDistribuicaoId",
      regrasDistribuicao: "id,caixinhaId,[caixinhaId+ordem],ativa",
      contasPagar:
        "id,contaOrigemRepeticaoId,dataVencimento,status,&chaveOcorrencia",
      metas: "id,caixinhaId,ativa",
      aportesMeta: "id,metaId,movimentoId,data",
      auditorias: "id,[entidadeTipo+entidadeId],createdAt",
      metadados: "chave",
    });
  }
}

const databaseInstances = new Map<string, TangerinaDatabase>();

/**
 * Retorna a instância compartilhada sem abrir o banco automaticamente.
 * A chamada é restrita ao navegador para evitar acesso ao IndexedDB no SSR.
 */
export function getDatabase(): TangerinaDatabase {
  if (typeof window === "undefined") {
    throw new Error(
      "A persistência do Tangerina só pode ser acessada no navegador.",
    );
  }

  if (!("indexedDB" in window)) {
    throw new Error("Este navegador não oferece suporte ao IndexedDB.");
  }

  const contexto = getActiveContext();
  const nomeBanco =
    contexto === "empresarial"
      ? "tangerina-financeiro-empresarial"
      : "tangerina-financeiro";
  let databaseInstance = databaseInstances.get(nomeBanco);
  if (!databaseInstance) {
    databaseInstance = new TangerinaDatabase(nomeBanco);
    databaseInstances.set(nomeBanco, databaseInstance);
  }
  return databaseInstance;
}
