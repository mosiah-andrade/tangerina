import type { TangerinaDatabase } from "../database.ts";
import type { Alocacao, Auditoria, Movimento } from "../entities.ts";
import { calcularSaldoCaixinhaPorAlocacoes } from "./saldo.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export interface RetirarDaCaixinhaInput {
  caixinhaId: string;
  valorCentavos: number;
  dataMovimento: string;
  idempotencyKey: string;
  descricao?: string;
}

export interface RetirarDaCaixinhaResult {
  movimentoId: string;
  alocacaoId: string;
}

function validarDataISO(data: string): boolean {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(data)) return false;
  const parsed = new Date(`${data}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === data;
}

/**
 * Libera parte ou todo o saldo de uma caixinha para o saldo não alocado.
 * Não altera contas/carteiras, não executa regras de distribuição e não
 * cria efeitos de saldo bancário, receitas ou despesas.
 */
export async function retirarDaCaixinha(
  db: TangerinaDatabase,
  input: RetirarDaCaixinhaInput,
): Promise<RetirarDaCaixinhaResult> {
  if (!input.caixinhaId) throw new Error("Selecione uma caixinha ativa.");
  if (!Number.isSafeInteger(input.valorCentavos) || input.valorCentavos <= 0) {
    throw new Error("O valor da retirada deve ser maior que zero e estar em centavos inteiros.");
  }
  if (!validarDataISO(input.dataMovimento)) throw new Error("A data da retirada é inválida.");
  if (!input.idempotencyKey.trim()) throw new Error("A chave de idempotência da retirada é obrigatória.");

  const descricao = input.descricao?.trim() || "Retirada para saldo não alocado";
  const agora = new Date().toISOString();

  return executarTransacaoPersistencia(
    db,
    [db.caixinhas, db.movimentos, db.alocacoes, db.auditorias],
    async () => {
      const existente = await db.movimentos.where("idempotencyKey").equals(input.idempotencyKey).first();
      if (existente) {
        if (
          existente.tipo !== "retirada_caixinha" ||
          existente.caixinhaId !== input.caixinhaId ||
          existente.valorCentavos !== input.valorCentavos ||
          existente.dataMovimento !== input.dataMovimento ||
          existente.descricao !== descricao
        ) {
          throw new Error("Esta chave de idempotência já foi utilizada em outra operação.");
        }
        const alocacao = await db.alocacoes.where("movimentoId").equals(existente.id).first();
        if (!alocacao || alocacao.tipo !== "retirada_manual" ||
            alocacao.caixinhaId !== input.caixinhaId ||
            alocacao.valorCentavos !== input.valorCentavos) {
          throw new Error("A retirada existente está incompleta ou inconsistente.");
        }
        return { movimentoId: existente.id, alocacaoId: alocacao.id };
      }

      const caixinha = await db.caixinhas.get(input.caixinhaId);
      if (!caixinha?.ativa) throw new Error("A caixinha selecionada não está disponível para retirada.");

      const alocacoesAtuais = await db.alocacoes.where("caixinhaId").equals(caixinha.id).toArray();
      const saldoAtual = calcularSaldoCaixinhaPorAlocacoes(caixinha, alocacoesAtuais);
      if (input.valorCentavos > saldoAtual) {
        throw new Error("O valor da retirada não pode exceder o saldo disponível da caixinha.");
      }

      const movimentoId = crypto.randomUUID();
      const alocacaoId = crypto.randomUUID();
      const movimento: Movimento = {
        id: movimentoId,
        createdAt: agora,
        updatedAt: agora,
        tipo: "retirada_caixinha",
        status: "confirmado",
        descricao,
        valorCentavos: input.valorCentavos,
        dataMovimento: input.dataMovimento,
        caixinhaId: caixinha.id,
        idempotencyKey: input.idempotencyKey,
        confirmedAt: agora,
      };
      const alocacao: Alocacao = {
        id: alocacaoId,
        createdAt: agora,
        movimentoId,
        caixinhaId: caixinha.id,
        tipo: "retirada_manual",
        valorCentavos: input.valorCentavos,
      };
      const auditoria: Auditoria = {
        id: crypto.randomUUID(),
        createdAt: agora,
        entidadeTipo: "movimentos",
        entidadeId: movimentoId,
        acao: "criado",
        depois: {
          tipo: movimento.tipo,
          status: movimento.status,
          descricao,
          valorCentavos: input.valorCentavos,
          dataMovimento: input.dataMovimento,
          caixinhaId: caixinha.id,
          saldoCaixinhaAnteriorCentavos: saldoAtual,
          saldoCaixinhaPosteriorCentavos: saldoAtual - input.valorCentavos,
        },
      };

      await db.movimentos.add(movimento);
      await db.alocacoes.add(alocacao);
      await db.auditorias.add(auditoria);
      return { movimentoId, alocacaoId };
    },
  );
}
