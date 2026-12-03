import type { TangerinaDatabase } from "../database.ts";
import type { ContaPagar } from "../entities.ts";

export async function listarContasPagar(db: TangerinaDatabase): Promise<ContaPagar[]> {
  const contas = await db.contasPagar.toArray();
  return contas.sort((a, b) =>
    a.dataVencimento.localeCompare(b.dataVencimento) ||
    a.createdAt.localeCompare(b.createdAt),
  );
}
