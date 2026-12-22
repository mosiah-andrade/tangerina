import test from "node:test";
import assert from "node:assert/strict";

import { formatLocalDateISO } from "../lib/dates.ts";

test("formata a data local no padrão ISO esperado por input date", () => {
  const data = new Date(2026, 11, 22, 9, 30, 0);

  assert.equal(formatLocalDateISO(data), "2026-12-22");
});

test("preenche mês e dia com dois dígitos", () => {
  const data = new Date(2026, 0, 5, 9, 30, 0);

  assert.equal(formatLocalDateISO(data), "2026-01-05");
});
