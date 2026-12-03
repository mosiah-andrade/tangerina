import type { TangerinaDatabase } from "../database.ts";
import type {
  Auditoria,
  ContaPagar,
  DataISO,
  JsonValue,
  Recorrencia,
} from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";
import { calcularLimiteHorizonte, listarDatasOcorrencias } from "./recorrencia.ts";

export interface DadosNovaRecorrencia {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  diaVencimento: number;
  dataInicio: DataISO;
  dataFim?: DataISO;
  frequencia: Recorrencia["frequencia"];
  intervaloPersonalizado?: number;
  unidadePersonalizada?: Recorrencia["unidadePersonalizada"];
  contaId?: string;
}

function clonarJson(valor: unknown): JsonValue {
  return JSON.parse(JSON.stringify(valor)) as JsonValue;
}

function chaveDaOcorrencia(recorrenciaId: string, data: DataISO): string {
  return `recorrencia:${recorrenciaId}:${data}`;
}

async function gerarOcorrenciasNaTransacao(
  db: TangerinaDatabase,
  recorrencia: Recorrencia,
  limite: DataISO,
  dataReferencia: DataISO,
): Promise<ContaPagar[]> {
  const datas = listarDatasOcorrencias(recorrencia, limite, 600, dataReferencia);
  const existentes = new Set(
    (await db.contasPagar.where("recorrenciaId").equals(recorrencia.id).toArray())
      .map((conta) => conta.dataVencimento),
  );
  const criadas: ContaPagar[] = [];

  for (const dataVencimento of datas) {
    if (existentes.has(dataVencimento)) continue;
    const agora = new Date().toISOString();
    const conta: ContaPagar = {
      id: crypto.randomUUID(),
      recorrenciaId: recorrencia.id,
      chaveOcorrencia: chaveDaOcorrencia(recorrencia.id, dataVencimento),
      descricao: recorrencia.descricao,
      categoria: recorrencia.categoria,
      valorCentavos: recorrencia.valorCentavos,
      dataVencimento,
      status: "pendente",
      createdAt: agora,
      updatedAt: agora,
    };
    const auditoria: Auditoria = {
      id: crypto.randomUUID(),
      createdAt: agora,
      entidadeTipo: "contasPagar",
      entidadeId: conta.id,
      acao: "criado",
      depois: clonarJson(conta),
      motivo: "Ocorrência gerada automaticamente por recorrência.",
    };
    await validarRegistroPersistido("contasPagar", conta, db);
    await db.contasPagar.add(conta);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    existentes.add(dataVencimento);
    criadas.push(conta);
  }
  return criadas;
}

/** Cria a regra e suas ocorrências iniciais na mesma transação. */
export async function criarRecorrenciaContaPagar(
  db: TangerinaDatabase,
  dados: DadosNovaRecorrencia,
  dataReferencia: DataISO,
): Promise<{ recorrencia: Recorrencia; ocorrencias: ContaPagar[] }> {
  const agora = new Date().toISOString();
  const recorrencia: Recorrencia = {
    id: crypto.randomUUID(),
    descricao: dados.descricao.trim(),
    categoria: dados.categoria.trim(),
    valorCentavos: dados.valorCentavos,
    diaVencimento: dados.diaVencimento,
    dataInicio: dados.dataInicio,
    ...(dados.dataFim ? { dataFim: dados.dataFim } : {}),
    frequencia: dados.frequencia,
    ...(dados.intervaloPersonalizado ? { intervaloPersonalizado: dados.intervaloPersonalizado } : {}),
    ...(dados.unidadePersonalizada ? { unidadePersonalizada: dados.unidadePersonalizada } : {}),
    ativa: true,
    ...(dados.contaId ? { contaId: dados.contaId } : {}),
    createdAt: agora,
    updatedAt: agora,
  };
  const auditoria: Auditoria = {
    id: crypto.randomUUID(),
    createdAt: agora,
    entidadeTipo: "recorrencias",
    entidadeId: recorrencia.id,
    acao: "criado",
    depois: clonarJson(recorrencia),
  };
  const tabelas = [
    ...obterTabelasDaValidacao("recorrencias", db),
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  return executarTransacaoPersistencia(db, tabelas, async () => {
    await validarRegistroPersistido("recorrencias", recorrencia, db);
    await db.recorrencias.add(recorrencia);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    const limite = calcularLimiteHorizonte(dataReferencia);
    const ocorrencias = await gerarOcorrenciasNaTransacao(db, recorrencia, limite, dataReferencia);
    return { recorrencia, ocorrencias };
  });
}

/** Expande todas as regras ativas até o horizonte móvel de 12 meses. */
export async function sincronizarRecorrenciasContasPagar(
  db: TangerinaDatabase,
  dataReferencia: DataISO,
): Promise<number> {
  const limite = calcularLimiteHorizonte(dataReferencia);
  const tabelas = [
    ...obterTabelasDaValidacao("recorrencias", db),
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  return executarTransacaoPersistencia(db, tabelas, async () => {
    const ativas = await db.recorrencias.where("ativa").equals(true).toArray();
    let total = 0;
    for (const recorrencia of ativas) {
      total += (await gerarOcorrenciasNaTransacao(db, recorrencia, limite, dataReferencia)).length;
    }
    return total;
  });
}

/** Atualiza a regra e só propaga mudanças para ocorrências futuras ainda pendentes. */
export async function editarRecorrenciaContaPagar(
  db: TangerinaDatabase,
  id: string,
  dados: DadosNovaRecorrencia,
  dataReferencia: DataISO,
): Promise<Recorrencia | undefined> {
  const tabelas = [
    ...obterTabelasDaValidacao("recorrencias", db),
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  return executarTransacaoPersistencia(db, tabelas, async () => {
    const anterior = await db.recorrencias.get(id);
    if (!anterior || !anterior.ativa) return undefined;
    const atualizada: Recorrencia = {
      ...anterior,
      descricao: dados.descricao.trim(),
      categoria: dados.categoria.trim(),
      valorCentavos: dados.valorCentavos,
      diaVencimento: dados.diaVencimento,
      dataInicio: dados.dataInicio,
      ...(dados.dataFim ? { dataFim: dados.dataFim } : { dataFim: undefined }),
      frequencia: dados.frequencia,
      ...(dados.frequencia === "personalizada"
        ? { intervaloPersonalizado: dados.intervaloPersonalizado, unidadePersonalizada: dados.unidadePersonalizada }
        : { intervaloPersonalizado: undefined, unidadePersonalizada: undefined }),
      ...(dados.contaId ? { contaId: dados.contaId } : { contaId: undefined }),
      updatedAt: new Date().toISOString(),
    };
    await validarRegistroPersistido("recorrencias", atualizada, db);
    await db.recorrencias.put(atualizada);

    const limite = calcularLimiteHorizonte(dataReferencia);
    const datasPlanejadas = new Set(listarDatasOcorrencias(atualizada, limite, 600, dataReferencia));
    const futuras = await db.contasPagar.where("recorrenciaId").equals(id).toArray();
    for (const conta of futuras) {
      if (conta.status !== "pendente" || conta.dataVencimento < dataReferencia) continue;
      const dataContinua = datasPlanejadas.has(conta.dataVencimento);
      const alterada: ContaPagar = dataContinua
        ? {
            ...conta,
            descricao: atualizada.descricao,
            categoria: atualizada.categoria,
            valorCentavos: atualizada.valorCentavos,
            updatedAt: new Date().toISOString(),
          }
        : { ...conta, status: "cancelada", updatedAt: new Date().toISOString() };
      const auditoria: Auditoria = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        entidadeTipo: "contasPagar",
        entidadeId: conta.id,
        acao: dataContinua ? "editado" : "cancelado",
        antes: clonarJson(conta),
        depois: clonarJson(alterada),
        motivo: dataContinua
          ? "Atualização propagada pela edição da recorrência."
          : "Ocorrência futura cancelada porque deixou de fazer parte da nova agenda.",
      };
      await validarRegistroPersistido("contasPagar", alterada, db);
      await db.contasPagar.put(alterada);
      await validarRegistroPersistido("auditorias", auditoria, db);
      await db.auditorias.add(auditoria);
    }

    const auditoriaRegra: Auditoria = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      entidadeTipo: "recorrencias",
      entidadeId: id,
      acao: "editado",
      antes: clonarJson(anterior),
      depois: clonarJson(atualizada),
    };
    await validarRegistroPersistido("auditorias", auditoriaRegra, db);
    await db.auditorias.add(auditoriaRegra);
    await gerarOcorrenciasNaTransacao(db, atualizada, calcularLimiteHorizonte(dataReferencia), dataReferencia);
    return atualizada;
  });
}

/** Preserva pagas/vencidas e cancela apenas pendentes com vencimento futuro. */
export async function cancelarRecorrenciaContaPagar(
  db: TangerinaDatabase,
  id: string,
  dataReferencia: DataISO,
): Promise<boolean> {
  const tabelas = [
    ...obterTabelasDaValidacao("recorrencias", db),
    ...obterTabelasDaValidacao("contasPagar", db),
    ...obterTabelasDaValidacao("auditorias", db),
  ];
  return executarTransacaoPersistencia(db, tabelas, async () => {
    const recorrencia = await db.recorrencias.get(id);
    if (!recorrencia || !recorrencia.ativa) return false;
    const cancelada: Recorrencia = {
      ...recorrencia,
      ativa: false,
      updatedAt: new Date().toISOString(),
    };
    await validarRegistroPersistido("recorrencias", cancelada, db);
    await db.recorrencias.put(cancelada);
    const ocorrencias = await db.contasPagar.where("recorrenciaId").equals(id).toArray();
    for (const conta of ocorrencias) {
      if (conta.status !== "pendente" || conta.dataVencimento <= dataReferencia) continue;
      const atualizada: ContaPagar = {
        ...conta,
        status: "cancelada",
        updatedAt: new Date().toISOString(),
      };
      const auditoria: Auditoria = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        entidadeTipo: "contasPagar",
        entidadeId: conta.id,
        acao: "cancelado",
        antes: clonarJson(conta),
        depois: clonarJson(atualizada),
        motivo: "Ocorrência futura cancelada junto com a recorrência.",
      };
      await validarRegistroPersistido("contasPagar", atualizada, db);
      await db.contasPagar.put(atualizada);
      await validarRegistroPersistido("auditorias", auditoria, db);
      await db.auditorias.add(auditoria);
    }
    const auditoriaRegra: Auditoria = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      entidadeTipo: "recorrencias",
      entidadeId: id,
      acao: "cancelado",
      antes: clonarJson(recorrencia),
      depois: clonarJson(cancelada),
    };
    await validarRegistroPersistido("auditorias", auditoriaRegra, db);
    await db.auditorias.add(auditoriaRegra);
    return true;
  });
}
