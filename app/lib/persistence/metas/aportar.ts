import type { TangerinaDatabase } from "../database.ts";
import type { AporteMeta, Auditoria } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export async function registrarAporteMeta(
  db: TangerinaDatabase,
  input: { metaId: string; valorCentavos: number; data: string },
): Promise<AporteMeta> {
  if (!Number.isSafeInteger(input.valorCentavos) || input.valorCentavos <= 0) {
    throw new Error("O aporte deve ser maior que zero e estar em centavos inteiros.");
  }
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(input.data) ||
      new Date(`${input.data}T00:00:00.000Z`).toISOString().slice(0, 10) !== input.data) {
    throw new Error("A data do aporte é inválida.");
  }
  return executarTransacaoPersistencia(db, [db.metas, db.caixinhas, db.aportesMeta, db.auditorias], async () => {
    const meta = await db.metas.get(input.metaId);
    if (!meta?.ativa || !meta.caixinhaId) throw new Error("A meta não está disponível ou não possui caixinha vinculada.");
    const caixinha = await db.caixinhas.get(meta.caixinhaId);
    if (!caixinha?.ativa) throw new Error("A caixinha vinculada à meta não está ativa.");
    const aporte: AporteMeta = { id: crypto.randomUUID(), metaId: meta.id, valorCentavos: input.valorCentavos, data: input.data };
    await db.aportesMeta.add(aporte);
    const auditoria: Auditoria = {
      id: crypto.randomUUID(), createdAt: new Date().toISOString(),
      entidadeTipo: "aportesMeta", entidadeId: aporte.id, acao: "criado",
      depois: { metaId: aporte.metaId, valorCentavos: aporte.valorCentavos, data: aporte.data },
      motivo: "Registro de acompanhamento de aporte; não altera saldos ou movimentações.",
    };
    await db.auditorias.add(auditoria);
    return aporte;
  });
}
