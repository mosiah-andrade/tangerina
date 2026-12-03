import type { TangerinaDatabase } from "../database.ts";
import type {
  Auditoria,
  ContaPagar,
  DataISO,
  FrequenciaRecorrencia,
  Recorrencia,
  UnidadeRecorrenciaPersonalizada,
} from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";

export interface DadosNovaRecorrencia {
  descricao: string;
  categoria: string;
  valorCentavos: number;
  dataInicio: DataISO;
  dataFim?: DataISO;
  frequencia: FrequenciaRecorrencia;
  intervaloPersonalizado?: number;
  unidadePersonalizada?: UnidadeRecorrenciaPersonalizada;
}

const MS_DIA = 86_400_000;
const QUANTIDADE_FUTURA = 12;

function parseData(data: DataISO): Date {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function formatarData(data: Date): DataISO {
  return data.toISOString().slice(0, 10);
}

function diasNoMes(ano: number, mesZeroBased: number): number {
  return new Date(Date.UTC(ano, mesZeroBased + 1, 0)).getUTCDate();
}

function dataComDiaLimitado(ano: number, mesZeroBased: number, dia: number): Date {
  return new Date(Date.UTC(ano, mesZeroBased, Math.min(dia, diasNoMes(ano, mesZeroBased))));
}

/** Calcula a ocorrência pelo calendário, sem acumular desvios de meses curtos. */
export function calcularDataOcorrencia(
  regra: Pick<Recorrencia, "dataInicio" | "diaVencimento" | "frequencia" | "intervaloPersonalizado" | "unidadePersonalizada">,
  indice: number,
): DataISO {
  if (!Number.isSafeInteger(indice) || indice < 0) throw new Error("Índice de ocorrência inválido.");
  const inicio = parseData(regra.dataInicio);
  if (regra.frequencia === "semanal") {
    return formatarData(new Date(inicio.getTime() + indice * 7 * MS_DIA));
  }
  if (regra.frequencia === "mensal") {
    const totalMes = inicio.getUTCFullYear() * 12 + inicio.getUTCMonth() + indice;
    return formatarData(dataComDiaLimitado(Math.floor(totalMes / 12), totalMes % 12, regra.diaVencimento));
  }
  if (regra.frequencia === "anual") {
    return formatarData(dataComDiaLimitado(inicio.getUTCFullYear() + indice, inicio.getUTCMonth(), regra.diaVencimento));
  }
  const intervalo = regra.intervaloPersonalizado;
  const unidade = regra.unidadePersonalizada;
  if (!intervalo || !Number.isSafeInteger(intervalo) || intervalo < 1 || !unidade) {
    throw new Error("Configure um intervalo personalizado válido.");
  }
  if (unidade === "dias" || unidade === "semanas") {
    const dias = intervalo * (unidade === "semanas" ? 7 : 1) * indice;
    return formatarData(new Date(inicio.getTime() + dias * MS_DIA));
  }
  if (unidade === "meses") {
    const totalMes = inicio.getUTCFullYear() * 12 + inicio.getUTCMonth() + intervalo * indice;
    return formatarData(dataComDiaLimitado(Math.floor(totalMes / 12), totalMes % 12, regra.diaVencimento));
  }
  return formatarData(dataComDiaLimitado(inicio.getUTCFullYear() + intervalo * indice, inicio.getUTCMonth(), regra.diaVencimento));
}

function indiceInicial(regra: Recorrencia, hoje: DataISO): number {
  if (hoje <= regra.dataInicio) return 0;
  let baixo = 0;
  let alto = 1;
  while (calcularDataOcorrencia(regra, alto) < hoje && alto < 1_000_000) alto *= 2;
  while (baixo < alto) {
    const meio = Math.floor((baixo + alto) / 2);
    if (calcularDataOcorrencia(regra, meio) < hoje) baixo = meio + 1;
    else alto = meio;
  }
  return baixo;
}

function criarContaDaOcorrencia(regra: Recorrencia, data: DataISO, agora: string): ContaPagar {
  const id = crypto.randomUUID();
  return {
    id,
    recorrenciaId: regra.id,
    chaveOcorrencia: `recorrencia:${regra.id}:${data}`,
    descricao: regra.descricao,
    categoria: regra.categoria,
    valorCentavos: regra.valorCentavos,
    dataVencimento: data,
    status: "pendente",
    createdAt: agora,
    updatedAt: agora,
  };
}

function criarAuditoria(regra: Recorrencia, acao: Auditoria["acao"], agora: string, antes?: Recorrencia): Auditoria {
  return {
    id: crypto.randomUUID(),
    createdAt: agora,
    entidadeTipo: "recorrencias",
    entidadeId: regra.id,
    acao,
    ...(antes ? { antes: JSON.parse(JSON.stringify(antes)) } : {}),
    depois: JSON.parse(JSON.stringify(regra)),
  };
}

const tabelasRecorrencia = (db: TangerinaDatabase) => [
  ...obterTabelasDaValidacao("recorrencias", db),
  ...obterTabelasDaValidacao("contasPagar", db),
  ...obterTabelasDaValidacao("auditorias", db),
];

/** Cria a regra e as 12 primeiras ocorrências em uma única transação. */
export async function criarRecorrenciaContasPagar(
  db: TangerinaDatabase,
  dados: DadosNovaRecorrencia,
): Promise<Recorrencia> {
  const agora = new Date().toISOString();
  const regra: Recorrencia = {
    id: crypto.randomUUID(),
    descricao: dados.descricao.trim(),
    categoria: dados.categoria.trim(),
    valorCentavos: dados.valorCentavos,
    diaVencimento: Number(dados.dataInicio.slice(8, 10)),
    dataInicio: dados.dataInicio,
    ...(dados.dataFim ? { dataFim: dados.dataFim } : {}),
    frequencia: dados.frequencia,
    ...(dados.frequencia === "personalizada" ? {
      intervaloPersonalizado: dados.intervaloPersonalizado,
      unidadePersonalizada: dados.unidadePersonalizada,
    } : {}),
    ativa: true,
    createdAt: agora,
    updatedAt: agora,
  };
  await executarTransacaoPersistencia(db, tabelasRecorrencia(db), async () => {
    await validarRegistroPersistido("recorrencias", regra, db);
    await db.recorrencias.add(regra);
    const contas: ContaPagar[] = [];
    for (let i = 0; i < QUANTIDADE_FUTURA; i++) {
      const data = calcularDataOcorrencia(regra, i);
      if (regra.dataFim && data > regra.dataFim) break;
      contas.push(criarContaDaOcorrencia(regra, data, agora));
    }
    for (const conta of contas) {
      await validarRegistroPersistido("contasPagar", conta, db);
      await db.contasPagar.add(conta);
    }
    const auditoria = criarAuditoria(regra, "criado", agora);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
  });
  return regra;
}

/** Mantém 12 ocorrências futuras por regra ativa. Chaves únicas tornam a operação idempotente. */
export async function sincronizarRecorrenciasContasPagar(
  db: TangerinaDatabase,
  hoje: DataISO,
): Promise<number> {
  let criadas = 0;
  await executarTransacaoPersistencia(db, tabelasRecorrencia(db), async () => {
    const regras = await db.recorrencias.where("ativa").equals(1).toArray().catch(async () =>
      (await db.recorrencias.toArray()).filter((r) => r.ativa));
    for (const regra of regras) {
      const inicio = indiceInicial(regra, hoje);
      let futuras = 0;
      for (let i = inicio; futuras < QUANTIDADE_FUTURA; i++) {
        const data = calcularDataOcorrencia(regra, i);
        if (regra.dataFim && data > regra.dataFim) break;
        const chave = `recorrencia:${regra.id}:${data}`;
        const existente = await db.contasPagar.where("chaveOcorrencia").equals(chave).first();
        if (!existente) {
          const conta = criarContaDaOcorrencia(regra, data, new Date().toISOString());
          await validarRegistroPersistido("contasPagar", conta, db);
          await db.contasPagar.add(conta);
          criadas++;
        }
        futuras++;
      }
    }
  });
  return criadas;
}

/** Atualiza a regra e somente ocorrências futuras ainda pendentes. */
export async function editarRecorrenciaContasPagar(
  db: TangerinaDatabase,
  id: string,
  dados: DadosNovaRecorrencia,
  hoje: DataISO,
): Promise<Recorrencia | undefined> {
  return executarTransacaoPersistencia(db, tabelasRecorrencia(db), async () => {
    const anterior = await db.recorrencias.get(id);
    if (!anterior || !anterior.ativa) return undefined;
    const atualizada: Recorrencia = {
      ...anterior,
      descricao: dados.descricao.trim(),
      categoria: dados.categoria.trim(),
      valorCentavos: dados.valorCentavos,
      dataInicio: dados.dataInicio,
      diaVencimento: Number(dados.dataInicio.slice(8, 10)),
      dataFim: dados.dataFim,
      frequencia: dados.frequencia,
      intervaloPersonalizado: dados.frequencia === "personalizada" ? dados.intervaloPersonalizado : undefined,
      unidadePersonalizada: dados.frequencia === "personalizada" ? dados.unidadePersonalizada : undefined,
      updatedAt: new Date().toISOString(),
    };
    await validarRegistroPersistido("recorrencias", atualizada, db);
    await db.recorrencias.put(atualizada);
    const futuras = await db.contasPagar.where("recorrenciaId").equals(id).toArray();
    for (const conta of futuras) {
      if (conta.status !== "pendente" || conta.dataVencimento <= hoje) continue;
      const cancelada = { ...conta, status: "cancelada" as const, updatedAt: new Date().toISOString() };
      await db.contasPagar.put(cancelada);
    }
    const auditoria = criarAuditoria(atualizada, "editado", new Date().toISOString(), anterior);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    const inicio = indiceInicial(atualizada, hoje);
    for (let i = inicio, quantidade = 0; quantidade < QUANTIDADE_FUTURA; i++, quantidade++) {
      const data = calcularDataOcorrencia(atualizada, i);
      if (atualizada.dataFim && data > atualizada.dataFim) break;
      const conta = criarContaDaOcorrencia(atualizada, data, new Date().toISOString());
      await validarRegistroPersistido("contasPagar", conta, db);
      await db.contasPagar.add(conta);
    }
    return atualizada;
  });
}

/** Desativa a regra e cancela somente ocorrências pendentes com vencimento futuro. */
export async function cancelarRecorrenciaContasPagar(
  db: TangerinaDatabase,
  id: string,
  hoje: DataISO,
): Promise<Recorrencia | undefined> {
  return executarTransacaoPersistencia(db, tabelasRecorrencia(db), async () => {
    const anterior = await db.recorrencias.get(id);
    if (!anterior || !anterior.ativa) return undefined;
    const cancelada = { ...anterior, ativa: false, updatedAt: new Date().toISOString() };
    await validarRegistroPersistido("recorrencias", cancelada, db);
    await db.recorrencias.put(cancelada);
    const contas = await db.contasPagar.where("recorrenciaId").equals(id).toArray();
    for (const conta of contas) {
      if (conta.status !== "pendente" || conta.dataVencimento <= hoje) continue;
      await db.contasPagar.put({ ...conta, status: "cancelada", updatedAt: new Date().toISOString() });
    }
    const auditoria = criarAuditoria(cancelada, "cancelado", new Date().toISOString(), anterior);
    await validarRegistroPersistido("auditorias", auditoria, db);
    await db.auditorias.add(auditoria);
    return cancelada;
  });
}
