import type { TangerinaDatabase } from "../database.ts";
import type { Centavos, Meta } from "../entities.ts";
import { calcularSaldoCaixinhaPorAlocacoes } from "../caixinhas/saldo.ts";

export interface ProgressoMeta {
  metaId: string;
  modo: Meta["modoProgresso"];
  valorAlvoCentavos: Centavos;
  valorAtualCentavos: Centavos;
  percentualConcluido: number;
  concluida: boolean;
}

/**
 * Calcula o progresso diretamente das fontes de verdade.
 *
 * saldo_atual acompanha o saldo da caixinha, incluindo transferências.
 * aportes_acumulados soma somente registros explícitos de aporte; movimentos
 * de transferência entre caixinhas não criam aportes e não entram no total.
 */
export async function obterProgressoMeta(
  db: TangerinaDatabase,
  metaId: string,
): Promise<ProgressoMeta> {
  const meta = await db.metas.get(metaId);
  if (!meta) throw new Error("Meta não encontrada.");

  let valorAtualCentavos: Centavos;

  if (meta.modoProgresso === "saldo_atual") {
    if (!meta.caixinhaId) {
      throw new Error("A meta configurada para acompanhar saldo atual precisa estar vinculada a uma caixinha.");
    }

    const caixinha = await db.caixinhas.get(meta.caixinhaId);
    if (!caixinha) {
      throw new Error("A caixinha vinculada à meta não foi encontrada.");
    }

    const alocacoes = await db.alocacoes
      .where("caixinhaId")
      .equals(caixinha.id)
      .toArray();

    valorAtualCentavos = calcularSaldoCaixinhaPorAlocacoes(caixinha, alocacoes);
  } else {
    const aportes = await db.aportesMeta
      .where("metaId")
      .equals(meta.id)
      .toArray();

    valorAtualCentavos = aportes.reduce(
      (total, aporte) => total + aporte.valorCentavos,
      0,
    );
  }

  const percentualConcluido = meta.valorAlvoCentavos > 0
    ? (valorAtualCentavos / meta.valorAlvoCentavos) * 100
    : 0;

  return {
    metaId: meta.id,
    modo: meta.modoProgresso,
    valorAlvoCentavos: meta.valorAlvoCentavos,
    valorAtualCentavos,
    percentualConcluido,
    concluida: valorAtualCentavos >= meta.valorAlvoCentavos,
  };
}
