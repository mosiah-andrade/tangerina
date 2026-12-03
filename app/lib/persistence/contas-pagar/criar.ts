import type { TangerinaDatabase } from "../database.ts";
import type { Auditoria, ContaPagar, DataISO, JsonValue } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import type { ConfiguracaoRepeticao } from "../entities.ts";
import { sincronizarContasComRepeticao } from "./repeticao.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";

export interface DadosNovaContaPagar {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  dataVencimento: DataISO;
  repeticao?: ConfiguracaoRepeticao;
}

export async function criarContaPagar(
  db: TangerinaDatabase,
  dados: DadosNovaContaPagar,
): Promise<ContaPagar> {
  const agora = new Date().toISOString();
  const id = crypto.randomUUID();
  const conta: ContaPagar = {
    id,
    chaveOcorrencia: `manual:${id}`,
    descricao: dados.descricao.trim(),
    categoria: dados.categoria.trim(),
    valorCentavos: dados.valorCentavos,
    dataVencimento: dados.dataVencimento,
    status: "pendente",
    ...(dados.repeticao ? { repeticao: dados.repeticao } : {}),
    createdAt: agora,
    updatedAt: agora,
  };
  const auditoria: Auditoria = {
    id: crypto.randomUUID(),
    createdAt: agora,
    entidadeTipo: "contasPagar",
    entidadeId: id,
    acao: "criado",
    depois: JSON.parse(JSON.stringify(conta)) as unknown as JsonValue,
  };
  const tabelas = [
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  await executarTransacaoPersistencia(db, tabelas, async () => {
    await validarRegistroPersistido("contasPagar", conta, db);
    await db.contasPagar.add(conta);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
  });
  if (conta.repeticao?.ativa) {
    const referencia = new Date().toISOString().slice(0, 10) as DataISO;
    await sincronizarContasComRepeticao(db, referencia);
  }
  return conta;
}
