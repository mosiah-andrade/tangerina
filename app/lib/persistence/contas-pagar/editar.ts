import type { TangerinaDatabase } from "../database.ts";
import type { ContaPagar, DataISO } from "../entities.ts";
import type { Auditoria } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";

export interface DadosEdicaoContaPagar {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  dataVencimento: DataISO;
}

export async function editarContaPagar(
  db: TangerinaDatabase,
  id: string,
  dados: DadosEdicaoContaPagar,
): Promise<ContaPagar | undefined> {
  const tabelas = [
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  return executarTransacaoPersistencia(db, tabelas, async () => {
    const anterior = await db.contasPagar.get(id);
    if (!anterior || anterior.status !== "pendente") return undefined;
    const atualizada: ContaPagar = {
      ...anterior,
      descricao: dados.descricao.trim(),
      categoria: dados.categoria.trim(),
      valorCentavos: dados.valorCentavos,
      dataVencimento: dados.dataVencimento,
      updatedAt: new Date().toISOString(),
    };
    const auditoria: Auditoria = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      entidadeTipo: "contasPagar",
      entidadeId: id,
      acao: "editado",
      antes: anterior,
      depois: atualizada,
    };
    await validarRegistroPersistido("contasPagar", atualizada, db);
    await db.contasPagar.put(atualizada);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    return atualizada;
  });
}
