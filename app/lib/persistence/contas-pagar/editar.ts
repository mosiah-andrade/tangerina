import type { TangerinaDatabase } from "../database.ts";
import type { ContaPagar, DataISO, JsonValue } from "../entities.ts";
import type { Auditoria } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";
import type { ConfiguracaoRepeticao } from "../entities.ts";
import { atualizarRepeticaoContaPagar } from "./repeticao.ts";

export interface DadosEdicaoContaPagar {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  dataVencimento: DataISO;
  repeticao?: ConfiguracaoRepeticao;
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
  const resultado = await executarTransacaoPersistencia(db, tabelas, async () => {
    const anterior = await db.contasPagar.get(id);
    if (!anterior || anterior.status !== "pendente") return undefined;
    const atualizada: ContaPagar = {
      ...anterior,
      descricao: dados.descricao.trim(),
      categoria: dados.categoria.trim(),
      valorCentavos: dados.valorCentavos,
      dataVencimento: dados.dataVencimento,
      ...(dados.repeticao ? { repeticao: dados.repeticao } : { repeticao: undefined }),
      updatedAt: new Date().toISOString(),
    };
    const auditoria: Auditoria = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      entidadeTipo: "contasPagar",
      entidadeId: id,
      acao: "editado",
      antes: JSON.parse(JSON.stringify(anterior)) as unknown as JsonValue,
      depois: JSON.parse(JSON.stringify(atualizada)) as unknown as JsonValue,
    };
    await validarRegistroPersistido("contasPagar", atualizada, db);
    await db.contasPagar.put(atualizada);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    return { anterior, atualizada };
  });
  if (!resultado) return undefined;
  await atualizarRepeticaoContaPagar(
    db,
    resultado.atualizada,
    resultado.atualizada.repeticao,
    new Date().toISOString().slice(0, 10) as DataISO,
  );
  return resultado.atualizada;
}
