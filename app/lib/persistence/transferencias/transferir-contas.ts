import type { TangerinaDatabase } from "../database.ts";
import { calcularSaldoConta } from "../contas/saldo.ts";
import type { Auditoria, EfeitoSaldo, Movimento } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export type TransferirEntreContasInput = {
  descricao: string;
  valorCentavos: number;
  dataMovimento: string;
  contaOrigemId: string;
  contaDestinoId: string;
  idempotencyKey: string;
};

function validarDataISO(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

function formatarMoeda(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

function mesmaTransferencia(existente: Movimento, input: TransferirEntreContasInput): boolean {
  return existente.tipo === "transferencia_contas" &&
    existente.descricao === input.descricao.trim() &&
    existente.valorCentavos === input.valorCentavos &&
    existente.dataMovimento === input.dataMovimento &&
    existente.contaOrigemId === input.contaOrigemId &&
    existente.contaDestinoId === input.contaDestinoId;
}

/**
 * Registra uma transferência bancária como um único movimento e dois efeitos
 * de saldo. A transação garante que débito, crédito e auditoria sejam atômicos.
 */
export async function transferirEntreContas(
  db: TangerinaDatabase,
  input: TransferirEntreContasInput,
): Promise<{ movimentoId: string }> {
  if (!input.descricao.trim()) throw new Error("Informe uma descrição para a transferência.");
  if (!Number.isSafeInteger(input.valorCentavos) || input.valorCentavos <= 0) {
    throw new Error("O valor da transferência deve ser maior que zero e estar em centavos inteiros.");
  }
  if (!validarDataISO(input.dataMovimento)) throw new Error("A data da transferência é inválida.");
  if (!input.contaOrigemId || !input.contaDestinoId) throw new Error("Selecione as contas de origem e destino.");
  if (input.contaOrigemId === input.contaDestinoId) throw new Error("A conta de origem e destino devem ser diferentes.");
  if (!input.idempotencyKey.trim()) throw new Error("A chave de confirmação da transferência é obrigatória.");

  const agora = new Date().toISOString();

  const movimentoId = await executarTransacaoPersistencia(
    db,
    [db.contas, db.movimentos, db.efeitosSaldo, db.auditorias],
    async () => {
      const existente = await db.movimentos.where("idempotencyKey").equals(input.idempotencyKey).first();
      if (existente) {
        if (!mesmaTransferencia(existente, input)) {
          throw new Error("Esta chave já foi utilizada em outra operação. Inicie uma nova transferência.");
        }
        const efeitos = await db.efeitosSaldo.where("movimentoId").equals(existente.id).toArray();
        const debito = efeitos.find((efeito) => efeito.tipoAlvo === "conta" && efeito.alvoId === input.contaOrigemId && efeito.valorCentavosAssinado === -input.valorCentavos && efeito.estado === "ativo");
        const credito = efeitos.find((efeito) => efeito.tipoAlvo === "conta" && efeito.alvoId === input.contaDestinoId && efeito.valorCentavosAssinado === input.valorCentavos && efeito.estado === "ativo");
        if (efeitos.length !== 2 || !debito || !credito) {
          throw new Error("A transferência existente está inconsistente. Nenhum novo efeito foi aplicado.");
        }
        return existente.id;
      }

      const origem = await db.contas.get(input.contaOrigemId);
      const destino = await db.contas.get(input.contaDestinoId);
      if (!origem || origem.tipo !== "bancaria" || !origem.ativa) {
        throw new Error("A conta bancária de origem não está disponível.");
      }
      if (!destino || destino.tipo !== "bancaria" || !destino.ativa) {
        throw new Error("A conta bancária de destino não está disponível.");
      }

      const [efeitosOrigem, efeitosDestino] = await Promise.all([
        db.efeitosSaldo.where("alvoId").equals(origem.id).toArray(),
        db.efeitosSaldo.where("alvoId").equals(destino.id).toArray(),
      ]);
      const saldoOrigemAntes = calcularSaldoConta(origem, efeitosOrigem);
      const saldoDestinoAntes = calcularSaldoConta(destino, efeitosDestino);
      if (input.valorCentavos > saldoOrigemAntes) {
        const falta = input.valorCentavos - saldoOrigemAntes;
        throw new Error(`Saldo insuficiente em "${origem.nome}". Disponível: ${formatarMoeda(saldoOrigemAntes)}. Transferência: ${formatarMoeda(input.valorCentavos)}. Faltam: ${formatarMoeda(falta)}.`);
      }

      const novoMovimentoId = crypto.randomUUID();
      const movimento: Movimento = {
        id: novoMovimentoId,
        createdAt: agora,
        updatedAt: agora,
        tipo: "transferencia_contas",
        status: "confirmado",
        descricao: input.descricao.trim(),
        valorCentavos: input.valorCentavos,
        dataMovimento: input.dataMovimento,
        contaOrigemId: origem.id,
        contaDestinoId: destino.id,
        idempotencyKey: input.idempotencyKey,
        confirmedAt: agora,
      };
      const efeitos: EfeitoSaldo[] = [
        { id: crypto.randomUUID(), createdAt: agora, movimentoId: novoMovimentoId, tipoAlvo: "conta", alvoId: origem.id, valorCentavosAssinado: -input.valorCentavos, estado: "ativo" },
        { id: crypto.randomUUID(), createdAt: agora, movimentoId: novoMovimentoId, tipoAlvo: "conta", alvoId: destino.id, valorCentavosAssinado: input.valorCentavos, estado: "ativo" },
      ];
      const auditoria: Auditoria = {
        id: crypto.randomUUID(),
        createdAt: agora,
        entidadeTipo: "movimentos",
        entidadeId: novoMovimentoId,
        acao: "criado",
        antes: {
          contaOrigemId: origem.id,
          contaDestinoId: destino.id,
          saldoOrigemCentavos: saldoOrigemAntes,
          saldoDestinoCentavos: saldoDestinoAntes,
        },
        depois: {
          tipo: movimento.tipo,
          status: movimento.status,
          descricao: movimento.descricao,
          valorCentavos: movimento.valorCentavos,
          dataMovimento: movimento.dataMovimento,
          contaOrigemId: origem.id,
          contaDestinoId: destino.id,
          saldoOrigemCentavos: saldoOrigemAntes - input.valorCentavos,
          saldoDestinoCentavos: saldoDestinoAntes + input.valorCentavos,
        },
      };

      await db.movimentos.add(movimento);
      await db.efeitosSaldo.bulkAdd(efeitos);
      await db.auditorias.add(auditoria);
      return novoMovimentoId;
    },
  );

  return { movimentoId };
}
