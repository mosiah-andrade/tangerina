import type { TangerinaDatabase } from "../database.ts";
import type { Meta } from "../entities.ts";
import { obterProgressoMeta, type ProgressoMeta } from "./progresso.ts";

export interface MetaComProgresso { meta: Meta; progresso: ProgressoMeta; caixinhaNome: string; }
export async function listarMetasComProgresso(db: TangerinaDatabase): Promise<MetaComProgresso[]> {
  const metas = await db.metas.toArray();
  const resultado = await Promise.all(metas.filter(meta => meta.ativa).map(async meta => {
    if (!meta.caixinhaId) throw new Error(`A meta "${meta.nome}" não possui caixinha vinculada.`);
    const caixinha = await db.caixinhas.get(meta.caixinhaId);
    if (!caixinha) throw new Error(`A caixinha da meta "${meta.nome}" não foi encontrada.`);
    return { meta, progresso: await obterProgressoMeta(db, meta.id), caixinhaNome: caixinha.nome };
  }));
  return resultado.sort((a,b) => a.meta.nome.localeCompare(b.meta.nome, "pt-BR"));
}
