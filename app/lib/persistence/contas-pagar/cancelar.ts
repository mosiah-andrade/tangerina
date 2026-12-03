import type { Auditoria, ContaPagar } from "../entities.ts";
import type { TangerinaDatabase } from "../database.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";

export async function cancelarContaPagar(
  db: TangerinaDatabase,
  id: string,
): Promise<ContaPagar | undefined> {
  const tabelas = [
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  return executarTransacaoPersistencia(db, tabelas, async () => {
    const anterior = await db.contasPagar.get(id);
    if (!anterior || anterior.status !== "pendente") return undefined;
    const cancelada: ContaPagar = {
      ...anterior,
      status: "cancelada",
      updatedAt: new Date().toISOString(),
    };
    const auditoria: Auditoria = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      entidadeTipo: "contasPagar",
      entidadeId: id,
      acao: "cancelado",
      antes: anterior,
      depois: cancelada,
    };
    await validarRegistroPersistido("contasPagar", cancelada, db);
    await db.contasPagar.put(cancelada);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    return cancelada;
  });
}
