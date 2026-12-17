import type { TangerinaDatabase } from "../database.ts";
import { calcularSaldoConta } from "../contas/saldo.ts";
import type { Auditoria, EfeitoSaldo, Movimento } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export type ConciliarContaInput = {
  contaId: string;
  saldoObservadoCentavos: number;
  dataMovimento: string;
  justificativa: string;
  idempotencyKey: string;
};

export type ResultadoConciliacao = {
  movimentoId: string | null;
  saldoAntesCentavos: number;
  saldoObservadoCentavos: number;
  diferencaCentavos: number;
  semDiferenca: boolean;
};

function dataISOValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

/**
 * Compara o saldo calculado com o saldo observado e, se houver diferença,
 * registra um ajuste novo. Movimentações anteriores nunca são modificadas.
 */
export async function conciliarConta(
  db: TangerinaDatabase,
  input: ConciliarContaInput,
): Promise<ResultadoConciliacao> {
  if (!input.contaId.trim()) throw new Error("Selecione uma conta bancária.");
  if (!Number.isSafeInteger(input.saldoObservadoCentavos)) {
    throw new Error("Informe um saldo bancário válido em centavos inteiros.");
  }
  if (!dataISOValida(input.dataMovimento)) throw new Error("A data da conciliação é inválida.");
  if (!input.justificativa.trim()) throw new Error("Informe a justificativa da diferença encontrada.");
  if (input.justificativa.trim().length > 240) throw new Error("A justificativa deve ter até 240 caracteres.");
  if (!input.idempotencyKey.trim()) throw new Error("A chave de confirmação da conciliação é obrigatória.");

  const agora = new Date().toISOString();

  return executarTransacaoPersistencia(
    db,
    [db.contas, db.movimentos, db.efeitosSaldo, db.auditorias],
    async () => {
      const existente = await db.movimentos.where("idempotencyKey").equals(input.idempotencyKey).first();
      if (existente) {
        if (
          existente.tipo !== "ajuste_conciliacao" ||
          existente.contaOrigemId !== input.contaId ||
          existente.dataMovimento !== input.dataMovimento ||
          existente.descricao !== `Conciliação bancária: ${input.justificativa.trim()}`
        ) {
          throw new Error("Esta chave de confirmação já foi utilizada em outra operação. Inicie uma nova conciliação.");
        }
        const auditoriaExistente = await db.auditorias.where("[entidadeTipo+entidadeId]").equals(["movimentos", existente.id]).first();
        const dadosAntes = auditoriaExistente?.antes as { saldoCalculadoCentavos?: number; saldoObservadoCentavos?: number } | undefined;
        if (dadosAntes?.saldoObservadoCentavos !== input.saldoObservadoCentavos) {
          throw new Error("Esta chave de confirmação já foi utilizada em outra operação. Inicie uma nova conciliação.");
        }
        const efeitos = await db.efeitosSaldo.where("movimentoId").equals(existente.id).toArray();
        const efeito = efeitos.find((item) =>
          item.tipoAlvo === "conta" &&
          item.alvoId === input.contaId &&
          item.estado === "ativo"
        );
        if (efeitos.length !== 1 || !efeito || Math.abs(efeito.valorCentavosAssinado) !== existente.valorCentavos || !auditoriaExistente) {
          throw new Error("A conciliação existente está inconsistente. Nenhum novo ajuste foi aplicado.");
        }
        const conta = await db.contas.get(input.contaId);
        if (!conta) throw new Error("A conta bancária não foi encontrada.");
        const efeitosAtuais = await db.efeitosSaldo.where("alvoId").equals(input.contaId).toArray();
        const saldoAtual = calcularSaldoConta(conta, efeitosAtuais);
        return {
          movimentoId: existente.id,
          saldoAntesCentavos: dadosAntes?.saldoCalculadoCentavos ?? saldoAtual - efeito.valorCentavosAssinado,
          saldoObservadoCentavos: input.saldoObservadoCentavos,
          diferencaCentavos: efeito.valorCentavosAssinado,
          semDiferenca: false,
        };
      }

      const conta = await db.contas.get(input.contaId);
      if (!conta || conta.tipo !== "bancaria" || !conta.ativa) {
        throw new Error("A conta bancária não está disponível para conciliação.");
      }

      const efeitosAtuais = await db.efeitosSaldo.where("alvoId").equals(conta.id).toArray();
      const saldoAntesCentavos = calcularSaldoConta(conta, efeitosAtuais);
      const diferencaCentavos = input.saldoObservadoCentavos - saldoAntesCentavos;
      if (!Number.isSafeInteger(diferencaCentavos)) {
        throw new Error("A diferença entre os saldos excede o limite seguro de cálculo.");
      }

      if (diferencaCentavos === 0) {
        return {
          movimentoId: null,
          saldoAntesCentavos,
          saldoObservadoCentavos: input.saldoObservadoCentavos,
          diferencaCentavos: 0,
          semDiferenca: true,
        };
      }

      const movimentoId = crypto.randomUUID();
      const movimento: Movimento = {
        id: movimentoId,
        createdAt: agora,
        updatedAt: agora,
        tipo: "ajuste_conciliacao",
        status: "confirmado",
        descricao: `Conciliação bancária: ${input.justificativa.trim()}`,
        categoria: "Conciliação",
        valorCentavos: Math.abs(diferencaCentavos),
        dataMovimento: input.dataMovimento,
        contaOrigemId: conta.id,
        idempotencyKey: input.idempotencyKey,
        confirmedAt: agora,
      };
      const efeito: EfeitoSaldo = {
        id: crypto.randomUUID(),
        createdAt: agora,
        movimentoId,
        tipoAlvo: "conta",
        alvoId: conta.id,
        valorCentavosAssinado: diferencaCentavos,
        estado: "ativo",
      };
      const auditoria: Auditoria = {
        id: crypto.randomUUID(),
        createdAt: agora,
        entidadeTipo: "movimentos",
        entidadeId: movimentoId,
        acao: "conciliado",
        motivo: input.justificativa.trim(),
        antes: {
          contaId: conta.id,
          saldoCalculadoCentavos: saldoAntesCentavos,
          saldoObservadoCentavos: input.saldoObservadoCentavos,
          diferencaCentavos,
        },
        depois: {
          movimentoId,
          tipo: movimento.tipo,
          status: movimento.status,
          valorCentavos: movimento.valorCentavos,
          dataMovimento: movimento.dataMovimento,
          saldoConciliadoCentavos: input.saldoObservadoCentavos,
        },
      };

      await db.movimentos.add(movimento);
      await db.efeitosSaldo.add(efeito);
      await db.auditorias.add(auditoria);

      return {
        movimentoId,
        saldoAntesCentavos,
        saldoObservadoCentavos: input.saldoObservadoCentavos,
        diferencaCentavos,
        semDiferenca: false,
      };
    },
  );
}
