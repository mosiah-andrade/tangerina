import type { TangerinaDatabase } from "../database.ts";
import type { Auditoria, Meta } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";

export interface DadosNovaMeta {
  nome: string;
  valorAlvoCentavos: number;
  dataAlvo?: string;
  modoProgresso: Meta["modoProgresso"];
  caixinhaId: string;
}

function dataValida(data: string): boolean {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(data)) return false;
  const parsed = new Date(`${data}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === data;
}

export async function criarMeta(db: TangerinaDatabase, dados: DadosNovaMeta): Promise<Meta> {
  const nome = dados.nome.trim();
  if (!nome) throw new Error("Informe um nome para a meta.");
  if (!Number.isSafeInteger(dados.valorAlvoCentavos) || dados.valorAlvoCentavos <= 0) {
    throw new Error("O valor-alvo deve ser maior que zero e estar em centavos inteiros.");
  }
  if (!dados.caixinhaId) throw new Error("Toda meta precisa estar vinculada a uma caixinha.");
  if (dados.dataAlvo && !dataValida(dados.dataAlvo)) throw new Error("A data-alvo é inválida.");

  const agora = new Date().toISOString();
  return executarTransacaoPersistencia(db, [db.metas, db.caixinhas, db.auditorias], async () => {
    const caixinha = await db.caixinhas.get(dados.caixinhaId);
    if (!caixinha?.ativa) throw new Error("Selecione uma caixinha ativa.");
    const meta: Meta = {
      id: crypto.randomUUID(), nome, valorAlvoCentavos: dados.valorAlvoCentavos,
      ...(dados.dataAlvo ? { dataAlvo: dados.dataAlvo } : {}),
      modoProgresso: dados.modoProgresso, caixinhaId: caixinha.id,
      ativa: true, createdAt: agora, updatedAt: agora,
    };
    const auditoria: Auditoria = {
      id: crypto.randomUUID(), createdAt: agora, entidadeTipo: "metas",
      entidadeId: meta.id, acao: "criado",
      depois: { nome: meta.nome, valorAlvoCentavos: meta.valorAlvoCentavos,
        dataAlvo: meta.dataAlvo ?? null, modoProgresso: meta.modoProgresso, caixinhaId: meta.caixinhaId },
    };
    await db.metas.add(meta);
    await db.auditorias.add(auditoria);
    return meta;
  });
}
