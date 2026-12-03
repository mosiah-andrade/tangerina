import type {
  DataISO,
  FrequenciaRecorrencia,
  Recorrencia,
  UnidadeRecorrenciaPersonalizada,
} from "../entities.ts";

const DIA_MS = 86_400_000;

function paraUTC(data: DataISO): Date {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function formatarUTC(data: Date): DataISO {
  return [
    data.getUTCFullYear(),
    String(data.getUTCMonth() + 1).padStart(2, "0"),
    String(data.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function diasNoMes(ano: number, mesZeroBased: number): number {
  return new Date(Date.UTC(ano, mesZeroBased + 1, 0)).getUTCDate();
}

function dataNoMes(ano: number, mesZeroBased: number, dia: number): Date {
  return new Date(Date.UTC(ano, mesZeroBased, Math.min(dia, diasNoMes(ano, mesZeroBased))));
}

function adicionarMesesComDia(data: Date, meses: number, dia: number): Date {
  const totalMes = data.getUTCFullYear() * 12 + data.getUTCMonth() + meses;
  const ano = Math.floor(totalMes / 12);
  const mes = totalMes % 12;
  return dataNoMes(ano, mes, dia);
}

function adicionarAnosComDia(data: Date, anos: number, dia: number): Date {
  return dataNoMes(data.getUTCFullYear() + anos, data.getUTCMonth(), dia);
}

/** Calcula a data de uma ocorrência pelo índice, sem deriva de datas curtas. */
export function calcularDataOcorrencia(
  recorrencia: Pick<Recorrencia, "dataInicio" | "diaVencimento" | "frequencia" | "intervaloPersonalizado" | "unidadePersonalizada">,
  indice: number,
): DataISO {
  if (!Number.isSafeInteger(indice) || indice < 0) {
    throw new Error("O índice da ocorrência deve ser um inteiro não negativo.");
  }

  const inicio = paraUTC(recorrencia.dataInicio);
  const frequencia: FrequenciaRecorrencia = recorrencia.frequencia;

  if (frequencia === "semanal") {
    return formatarUTC(new Date(inicio.getTime() + indice * 7 * DIA_MS));
  }

  if (frequencia === "mensal") {
    return formatarUTC(adicionarMesesComDia(inicio, indice, recorrencia.diaVencimento));
  }

  if (frequencia === "anual") {
    return formatarUTC(adicionarAnosComDia(inicio, indice, recorrencia.diaVencimento));
  }

  const intervalo = recorrencia.intervaloPersonalizado;
  const unidade: UnidadeRecorrenciaPersonalizada | undefined = recorrencia.unidadePersonalizada;
  if (!intervalo || !unidade) {
    throw new Error("Recorrência personalizada exige intervalo e unidade.");
  }

  const passo = indice * intervalo;
  if (unidade === "dias") return formatarUTC(new Date(inicio.getTime() + passo * DIA_MS));
  if (unidade === "semanas") return formatarUTC(new Date(inicio.getTime() + passo * 7 * DIA_MS));
  if (unidade === "meses") return formatarUTC(adicionarMesesComDia(inicio, passo, recorrencia.diaVencimento));
  return formatarUTC(adicionarAnosComDia(inicio, passo, recorrencia.diaVencimento));
}

export function listarDatasOcorrencias(
  recorrencia: Pick<Recorrencia, "dataInicio" | "dataFim" | "diaVencimento" | "frequencia" | "intervaloPersonalizado" | "unidadePersonalizada">,
  limite: DataISO,
  maximo = 600,
  aPartirDe: DataISO = recorrencia.dataInicio,
): DataISO[] {
  const datas: DataISO[] = [];
  let indice = 0;
  // Avança o índice sem materializar anos de ocorrências já passadas.
  while (indice < 100_000) {
    const data = calcularDataOcorrencia(recorrencia, indice);
    if (data >= aPartirDe) break;
    indice += 1;
  }
  if (indice === 100_000) throw new Error("Não foi possível localizar o início do horizonte da recorrência.");

  for (; indice < 100_000 && datas.length < maximo; indice += 1) {
    const data = calcularDataOcorrencia(recorrencia, indice);
    if (recorrencia.dataFim && data > recorrencia.dataFim) break;
    if (data > limite) break;
    datas.push(data);
  }
  if (datas.length === maximo && calcularDataOcorrencia(recorrencia, indice) <= limite) {
    throw new Error("A recorrência excede o limite seguro de ocorrências.");
  }
  return datas;
}

/** Mantém um horizonte móvel de 12 meses a partir da data de referência. */
export function calcularLimiteHorizonte(dataReferencia: DataISO): DataISO {
  return formatarUTC(adicionarMesesComDia(paraUTC(dataReferencia), 12, paraUTC(dataReferencia).getUTCDate()));
}
