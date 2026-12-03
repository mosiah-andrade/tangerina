import assert from "node:assert/strict";
import test from "node:test";
import { calcularDataOcorrencia, calcularLimiteHorizonte, listarDatasOcorrencias } from "../lib/persistence/contas-pagar/recorrencia.ts";

const base = {
  dataInicio: "2026-01-31",
  diaVencimento: 31,
  frequencia: "mensal",
};

test("monthly recurrence clamps short months without drifting the original day", () => {
  assert.deepEqual(
    [0,1,2,3,4].map(i => calcularDataOcorrencia(base, i)),
    ["2026-01-31","2026-02-28","2026-03-31","2026-04-30","2026-05-31"],
  );
});

test("monthly recurrence handles leap February", () => {
  assert.equal(calcularDataOcorrencia({ ...base, dataInicio: "2028-01-31" }, 1), "2028-02-29");
});

test("annual recurrence returns to February 29 on leap years", () => {
  const annual = { dataInicio: "2024-02-29", diaVencimento: 29, frequencia: "anual" };
  assert.deepEqual([0,1,2,3,4].map(i => calcularDataOcorrencia(annual, i)), [
    "2024-02-29","2025-02-28","2026-02-28","2027-02-28","2028-02-29",
  ]);
});

test("weekly recurrence advances in seven-day increments", () => {
  const weekly = { dataInicio: "2026-12-02", diaVencimento: 2, frequencia: "semanal" };
  assert.deepEqual([0,1,2].map(i => calcularDataOcorrencia(weekly, i)), [
    "2026-12-02","2026-12-09","2026-12-16",
  ]);
});

test("custom recurrence supports intervals in days, weeks, months and years", () => {
  const custom = { dataInicio: "2026-01-31", diaVencimento: 31, frequencia: "personalizada", intervaloPersonalizado: 2 };
  assert.equal(calcularDataOcorrencia({ ...custom, unidadePersonalizada: "dias" }, 1), "2026-02-02");
  assert.equal(calcularDataOcorrencia({ ...custom, unidadePersonalizada: "semanas" }, 1), "2026-02-14");
  assert.equal(calcularDataOcorrencia({ ...custom, unidadePersonalizada: "meses" }, 1), "2026-03-31");
  assert.equal(calcularDataOcorrencia({ ...custom, unidadePersonalizada: "anos" }, 1), "2028-01-31");
});

test("rejects invalid occurrence indices and incomplete custom recurrence", () => {
  assert.throws(() => calcularDataOcorrencia(base, -1));
  assert.throws(() => calcularDataOcorrencia({ ...base, frequencia: "personalizada" }, 1));
});

test("lists only dates in the rolling future window and respects end date", () => {
  const monthly = { ...base, dataInicio: "2020-01-31", dataFim: "2027-03-31" };
  assert.deepEqual(
    listarDatasOcorrencias(monthly, "2027-04-01", 600, "2027-01-01"),
    ["2027-01-31","2027-02-28","2027-03-31"],
  );
});

test("calculates a twelve-month rolling horizon with month-end clamping", () => {
  assert.equal(calcularLimiteHorizonte("2026-01-31"), "2027-01-31");
  assert.equal(calcularLimiteHorizonte("2028-02-29"), "2029-02-28");
});
