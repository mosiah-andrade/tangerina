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

  constructor() {
    super("tangerina-financeiro");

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
        await transacao.table("contasPagar").toCollection().modify((conta) => {
          if (typeof conta.categoria !== "string" || !conta.categoria.trim()) {
            conta.categoria = "Outros";
          }
        });
      });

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
        contasPagar: "id,contaOrigemRepeticaoId,dataVencimento,status,&chaveOcorrencia",
        metas: "id,caixinhaId,ativa",
        aportesMeta: "id,metaId,movimentoId,data",
        auditorias: "id,[entidadeTipo+entidadeId],createdAt",
        metadados: "chave",
      })
      .upgrade(async (transacao) => {
        const regras = await transacao.table("recorrencias").toArray();
        const tabelaContas = transacao.table("contasPagar");
        const todasContas = await tabelaContas.toArray();
        for (const regra of regras) {
          const ocorrencias = todasContas.filter(conta => conta.recorrenciaId === regra.id);
          ocorrencias.sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
          const raiz = ocorrencias[0];
          if (!raiz) continue;
          const frequencia = regra.frequencia === "quinzenal"
            ? "personalizada"
            : regra.frequencia === "diaria" ? "personalizada" : regra.frequencia;
          const config = {
            ativa: Boolean(regra.ativa),
            frequencia: ["semanal", "mensal", "anual", "personalizada"].includes(frequencia) ? frequencia : "mensal",
            ...(regra.intervaloPersonalizado ? { intervaloPersonalizado: regra.intervaloPersonalizado } : {}),
            ...(regra.unidadePersonalizada ? { unidadePersonalizada: regra.unidadePersonalizada } : {}),
            ...(regra.dataFim ? { dataFim: regra.dataFim } : {}),
          };
          await tabelaContas.update(raiz.id, { repeticao: config });
          for (const ocorrencia of ocorrencias.slice(1)) {
            await tabelaContas.update(ocorrencia.id, {
              contaOrigemRepeticaoId: raiz.id,
              chaveOcorrencia: `repeticao:${raiz.id}:${ocorrencia.dataVencimento}`,
            });
          }
          await tabelaContas.update(raiz.id, { chaveOcorrencia: `manual:${raiz.id}` });
          const auditorias = await transacao.table("auditorias").toArray();
          for (const auditoria of auditorias) {
            if (auditoria.entidadeTipo === "recorrencias" && auditoria.entidadeId === regra.id) {
              await transacao.table("auditorias").update(auditoria.id, {
                entidadeTipo: "contasPagar",
                entidadeId: raiz.id,
                motivo: auditoria.motivo ?? "Auditoria migrada da configuração antiga de recorrência para a conta a pagar.",
              });
            }
          }
        }
        await transacao.table("recorrencias").clear();
      });

    // Versão intermediária: mantém a tabela antiga disponível durante a migração.
    // A versão seguinte a remove depois que seus dados já foram incorporados às contas.
    this.version(5).stores({
      recorrencias: null,
      contas: "id,tipo,ativa",
      caixinhas: "id,ativa",
      movimentos:
        "id,tipo,status,dataMovimento,contaOrigemId,contaDestinoId,&idempotencyKey",
      efeitosSaldo: "id,movimentoId,[tipoAlvo+alvoId],alvoId",
      alocacoes: "id,movimentoId,caixinhaId,regraDistribuicaoId",
      regrasDistribuicao: "id,caixinhaId,[caixinhaId+ordem],ativa",
      contasPagar: "id,contaOrigemRepeticaoId,dataVencimento,status,&chaveOcorrencia",
      metas: "id,caixinhaId,ativa",
      aportesMeta: "id,metaId,movimentoId,data",
      auditorias: "id,[entidadeTipo+entidadeId],createdAt",
      metadados: "chave",
    });
  }
}

let databaseInstance: TangerinaDatabase | undefined;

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

  databaseInstance ??= new TangerinaDatabase();
  return databaseInstance;
}
