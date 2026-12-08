import type { TangerinaDatabase } from "../database.ts";
import type { Auditoria } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export async function arquivarMeta(db: TangerinaDatabase, id: string): Promise<void> {
  const agora = new Date().toISOString();
  await executarTransacaoPersistencia(db, [db.metas, db.auditorias], async () => {
    const meta = await db.metas.get(id);
    if (!meta) throw new Error("Meta não encontrada.");
    if (!meta.ativa) return;
    await db.metas.put({ ...meta, ativa: false, updatedAt: agora });
    const auditoria: Auditoria = { id: crypto.randomUUID(), createdAt: agora,
      entidadeTipo: "metas", entidadeId: id, acao: "cancelado",
      antes: { ativa: true }, depois: { ativa: false } };
    await db.auditorias.add(auditoria);
  });
}
