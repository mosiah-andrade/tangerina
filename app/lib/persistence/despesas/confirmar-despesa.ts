import type { TangerinaDatabase } from "../database.ts";
import { calcularSaldoConta } from "../contas/saldo.ts";
import { calcularSaldoCaixinhaPorAlocacoes } from "../caixinhas/saldo.ts";
import type { Alocacao, Auditoria, EfeitoSaldo, Movimento } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export type ConfirmarDespesaInput = {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  dataMovimento: string;
  contaOrigemId: string;
  caixinhaId?: string;
  alocacoes?: Array<{ caixinhaId: string; valorCentavos: number; regraDistribuicaoId?: string }>;
  idempotencyKey: string;
  contaPagarId?: string;
  confirmarCaixinhaNegativa?: boolean;
  confirmarCaixinhasNegativas?: string[];
};

function formatarMoeda(valorCentavos: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valorCentavos / 100);
}

function validarDataMovimento(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;

  const data = new Date(`${valor}T00:00:00.000Z`);
  return (
    !Number.isNaN(data.getTime()) &&
    data.toISOString().slice(0, 10) === valor
  );
}

function mesmaDespesa(
  existente: Movimento,
  input: ConfirmarDespesaInput,
): boolean {
  return (
    existente.tipo === "despesa" &&
    existente.descricao === input.descricao.trim() &&
    existente.categoria === input.categoria.trim() &&
    existente.valorCentavos === input.valorCentavos &&
    existente.dataMovimento === input.dataMovimento &&
    existente.contaOrigemId === input.contaOrigemId &&
    existente.caixinhaId === (input.caixinhaId || undefined)
  );
}

export async function confirmarDespesa(
  db: TangerinaDatabase,
  input: ConfirmarDespesaInput,
): Promise<{ movimentoId: string }> {
  if (!input.descricao.trim()) {
    throw new Error("A descrição da despesa é obrigatória.");
  }
  if (!input.categoria.trim()) {
    throw new Error("A categoria da despesa é obrigatória.");
  }
  if (!Number.isSafeInteger(input.valorCentavos) || input.valorCentavos <= 0) {
    throw new Error("O valor da despesa deve ser maior que zero e estar em centavos inteiros.");
  }
  if (!validarDataMovimento(input.dataMovimento)) {
    throw new Error("A data da despesa é inválida.");
  }
  if (!input.contaOrigemId) {
    throw new Error("A origem do pagamento é obrigatória.");
  }
  if (!input.idempotencyKey.trim()) {
    throw new Error("A chave de confirmação da despesa é obrigatória.");
  }
  if (input.caixinhaId !== undefined && !input.caixinhaId) {
    throw new Error("A caixinha selecionada é inválida.");
  }

  const alocacoesEntrada = input.alocacoes ?? (input.caixinhaId ? [{ caixinhaId: input.caixinhaId, valorCentavos: input.valorCentavos }] : []);
  if (alocacoesEntrada.some((item) => !item.caixinhaId || !Number.isSafeInteger(item.valorCentavos) || item.valorCentavos < 0)) {
    throw new Error("A distribuição da despesa contém uma alocação inválida.");
  }
  const totalAlocado = alocacoesEntrada.reduce((total, item) => total + item.valorCentavos, 0);
  if (totalAlocado > input.valorCentavos) throw new Error("A distribuição da despesa não pode exceder seu valor total.");
  const idsCaixinhas = new Set<string>();
  for (const item of alocacoesEntrada) {
    if (idsCaixinhas.has(item.caixinhaId)) throw new Error("Cada caixinha deve aparecer uma única vez na distribuição final.");
    idsCaixinhas.add(item.caixinhaId);
  }

  const agora = new Date().toISOString();

  const movimentoId = await executarTransacaoPersistencia(
    db,
    [
      db.movimentos,
      db.alocacoes,
      db.efeitosSaldo,
      db.auditorias,
      db.caixinhas,
      db.contas,
      ...(input.contaPagarId ? [db.contasPagar] : []),
    ],
    async () => {
      const existente = await db.movimentos
        .where("idempotencyKey")
        .equals(input.idempotencyKey)
        .first();

      const contaPagar = input.contaPagarId ? await db.contasPagar.get(input.contaPagarId) : undefined;
      if (input.contaPagarId && !contaPagar) throw new Error("Esta conta a pagar não está mais disponível.");
      if (contaPagar && (contaPagar.valorCentavos !== input.valorCentavos || contaPagar.descricao.trim() !== input.descricao.trim() || contaPagar.categoria.trim() !== input.categoria.trim())) {
        throw new Error("Os dados da despesa não correspondem à conta a pagar selecionada.");
      }
      if (existente) {
        if (!mesmaDespesa(existente, input)) {
          throw new Error(
            "Esta chave de confirmação já foi utilizada em outra despesa. Reabra o formulário para iniciar uma nova operação.",
          );
        }
        const alocacoesExistentes = await db.alocacoes
          .where("movimentoId")
          .equals(existente.id)
          .toArray();
        const esperadas = alocacoesEntrada
          .filter((item) => item.valorCentavos > 0)
          .map((item) => ({ caixinhaId: item.caixinhaId, valorCentavos: item.valorCentavos }))
          .sort((a, b) => a.caixinhaId.localeCompare(b.caixinhaId));
        const registradas = alocacoesExistentes
          .filter((item) => item.tipo === "debito_despesa")
          .map((item) => ({ caixinhaId: item.caixinhaId, valorCentavos: item.valorCentavos }))
          .sort((a, b) => a.caixinhaId.localeCompare(b.caixinhaId));
        if (JSON.stringify(registradas) !== JSON.stringify(esperadas)) {
          throw new Error(
            "Esta despesa já foi iniciada, mas sua distribuição não corresponde à revisão atual. Volte e inicie uma nova confirmação para evitar registrar uma despesa sem atualizar as caixinhas.",
          );
        }
        if (input.contaPagarId && (contaPagar?.status !== "paga" || contaPagar.movimentoPagamentoId !== existente.id)) {
          throw new Error("A conta a pagar não está vinculada a esta despesa.");
        }
        return existente.id;
      }

      if (contaPagar && contaPagar.status !== "pendente") throw new Error("Esta conta a pagar já foi paga ou cancelada.");
      const conta = await db.contas.get(input.contaOrigemId);
      if (!conta || !conta.ativa) {
        throw new Error("A origem do pagamento não está disponível.");
      }

      const efeitosDaConta = await db.efeitosSaldo
        .where("alvoId")
        .equals(conta.id)
        .toArray();
      const saldoDisponivelCentavos = calcularSaldoConta(conta, efeitosDaConta);

      if (input.valorCentavos > saldoDisponivelCentavos) {
        const faltaCentavos = input.valorCentavos - saldoDisponivelCentavos;
        const tipoOrigem =
          conta.tipo === "carteira_fisica" ? "carteira física" : "conta bancária";

        throw new Error(
          `Saldo insuficiente na ${tipoOrigem} "${conta.nome}". Despesa: ${formatarMoeda(input.valorCentavos)}. Saldo disponível: ${formatarMoeda(saldoDisponivelCentavos)}. Faltam: ${formatarMoeda(faltaCentavos)}.`,
        );
      }

      const caixinhasValidadas = [] as Array<{ id: string; valorCentavos: number }>;
      for (const item of alocacoesEntrada) {
        const caixinha = await db.caixinhas.get(item.caixinhaId);
        if (!caixinha) throw new Error(`A caixinha "${item.caixinhaId}" não foi encontrada.`);
        if (!caixinha.ativa) throw new Error(`A caixinha "${caixinha.nome}" está arquivada e não pode registrar uma despesa.`);
        const alocacoesDaCaixinha = await db.alocacoes.where("caixinhaId").equals(caixinha.id).toArray();
        const saldoAtual = calcularSaldoCaixinhaPorAlocacoes(caixinha, alocacoesDaCaixinha);
        const saldoProjetado = saldoAtual - item.valorCentavos;
        const confirmou = input.confirmarCaixinhasNegativas?.includes(caixinha.id) ?? input.confirmarCaixinhaNegativa ?? false;
        if (saldoProjetado < 0 && !confirmou) {
          throw new Error(`A despesa deixará a caixinha "${caixinha.nome}" negativa. Saldo atual: ${formatarMoeda(saldoAtual)}. Saldo após a despesa: ${formatarMoeda(saldoProjetado)}. É necessária confirmação explícita para continuar.`);
        }
        caixinhasValidadas.push({ id: caixinha.id, valorCentavos: item.valorCentavos });
      }

      const novoMovimentoId = crypto.randomUUID();
      const movimento: Movimento = {
        id: novoMovimentoId,
        createdAt: agora,
        updatedAt: agora,
        tipo: "despesa",
        status: "confirmado",
        descricao: input.descricao.trim(),
        categoria: input.categoria.trim(),
        valorCentavos: input.valorCentavos,
        dataMovimento: input.dataMovimento,
        contaOrigemId: input.contaOrigemId,
        caixinhaId: input.alocacoes ? undefined : input.caixinhaId,
        idempotencyKey: input.idempotencyKey,
        confirmedAt: agora,
      };

      const alocacoes: Alocacao[] = alocacoesEntrada.filter((item) => item.valorCentavos > 0).map((item) => ({
        id: crypto.randomUUID(), createdAt: agora, movimentoId: novoMovimentoId,
        caixinhaId: item.caixinhaId, tipo: "debito_despesa", valorCentavos: item.valorCentavos,
        regraDistribuicaoId: item.regraDistribuicaoId,
      }));

      const efeitos: EfeitoSaldo[] = [
        {
          id: crypto.randomUUID(),
          createdAt: agora,
          movimentoId: novoMovimentoId,
          tipoAlvo: "conta",
          alvoId: input.contaOrigemId,
          valorCentavosAssinado: -input.valorCentavos,
          estado: "ativo",
        },
        ...alocacoesEntrada.filter((item) => item.valorCentavos > 0).map((item) => ({
          id: crypto.randomUUID(), createdAt: agora, movimentoId: novoMovimentoId,
          tipoAlvo: "caixinha" as const, alvoId: item.caixinhaId,
          valorCentavosAssinado: -item.valorCentavos, estado: "ativo" as const,
        })),
      ];

      await db.movimentos.add(movimento);
      if (alocacoes.length) await db.alocacoes.bulkAdd(alocacoes);
      await db.efeitosSaldo.bulkAdd(efeitos);

      const auditoria: Auditoria = {
        id: crypto.randomUUID(),
        createdAt: agora,
        entidadeTipo: "movimentos",
        entidadeId: novoMovimentoId,
        acao: "criado",
        depois: {
          tipo: movimento.tipo,
          status: movimento.status,
          descricao: movimento.descricao,
          categoria: movimento.categoria ?? null,
          valorCentavos: movimento.valorCentavos,
          dataMovimento: movimento.dataMovimento,
          contaOrigemId: movimento.contaOrigemId ?? null,
          caixinhaId: movimento.caixinhaId ?? null,
          alocacoes: alocacoesEntrada,
        },
      };
      await db.auditorias.add(auditoria);

      if (input.contaPagarId && contaPagar) {
        const paga = { ...contaPagar, status: "paga" as const, movimentoPagamentoId: novoMovimentoId, updatedAt: agora };
        await db.contasPagar.put(paga);
        await db.auditorias.add({
          id: crypto.randomUUID(),
          createdAt: agora,
          entidadeTipo: "contasPagar",
          entidadeId: contaPagar.id,
          acao: "editado",
          antes: JSON.parse(JSON.stringify(contaPagar)),
          depois: JSON.parse(JSON.stringify(paga)),
          motivo: "Pagamento confirmado e vinculado à movimentação de despesa.",
        });
      }

      return novoMovimentoId;
    },
  );

  return { movimentoId };
}
