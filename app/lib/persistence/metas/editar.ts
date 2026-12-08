import type { TangerinaDatabase } from "../database.ts";
import type { Auditoria, Meta } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import type { DadosNovaMeta } from "./criar.ts";

export async function editarMeta(db: TangerinaDatabase, id: string, dados: DadosNovaMeta): Promise<Meta> {
  const nome = dados.nome.trim();
  if (!nome) throw new Error("Informe um nome para a meta.");
  if (!Number.isSafeInteger(dados.valorAlvoCentavos) || dados.valorAlvoCentavos <= 0) throw new Error("O valor-alvo deve ser maior que zero e estar em centavos inteiros.");
  if (!dados.caixinhaId) throw new Error("Toda meta precisa estar vinculada a uma caixinha.");
  if (dados.dataAlvo && !/^\\d{4}-\\d{2}-\\d{2}$/.test(dados.dataAlvo)) throw new Error("A data-alvo é inválida.");
  const agora = new Date().toISOString();
  return executarTransacaoPersistencia(db, [db.metas, db.caixinhas, db.auditorias], async () => {
    const antes = await db.metas.get(id);
    if (!antes) throw new Error("Meta não encontrada.");
    const caixinha = await db.caixinhas.get(dados.caixinhaId);
    if (!caixinha?.ativa) throw new Error("Selecione uma caixinha ativa.");
    const depois: Meta = { ...antes, nome, valorAlvoCentavos: dados.valorAlvoCentavos,
      ...(dados.dataAlvo ? { dataAlvo: dados.dataAlvo } : { dataAlvo: undefined }),
      modoProgresso: dados.modoProgresso, caixinhaId: caixinha.id, updatedAt: agora };
    await db.metas.put(depois);
    const auditoria: Auditoria = { id: crypto.randomUUID(), createdAt: agora,
      entidadeTipo: "metas", entidadeId: id, acao: "editado",
      antes: { nome: antes.nome, valorAlvoCentavos: antes.valorAlvoCentavos, dataAlvo: antes.dataAlvo ?? null, modoProgresso: antes.modoProgresso, caixinhaId: antes.caixinhaId },
      depois: { nome: depois.nome, valorAlvoCentavos: depois.valorAlvoCentavos, dataAlvo: depois.dataAlvo ?? null, modoProgresso: depois.modoProgresso, caixinhaId: depois.caixinhaId } };
    await db.auditorias.add(auditoria);
    return depois;
  });
}
