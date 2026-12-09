import test from "node:test";
import assert from "node:assert/strict";
import { construirHistoricoMovimentos } from "../lib/persistence/movimentos/historico.ts";

const movimento = (id, tipo, dataMovimento, extras = {}) => ({
  id,
  createdAt: `2026-12-01T10:00:00.000Z`,
  updatedAt: `2026-12-01T10:00:00.000Z`,
  tipo,
  status: "confirmado",
  descricao: `Registro ${id}`,
  valorCentavos: 12500,
  dataMovimento,
  idempotencyKey: `key-${id}`,
  ...extras,
});

test("monta histórico unificado com contas, caixinhas, efeitos e auditoria", () => {
  const movimentos = [
    movimento("receita-1", "receita", "2026-11-29", { contaDestinoId: "conta-1" }),
    movimento("transferencia-1", "transferencia_contas", "2026-12-01", {
      contaOrigemId: "conta-1",
      contaDestinoId: "conta-2",
    }),
    movimento("retirada-1", "retirada_caixinha", "2026-11-30", { caixinhaId: "caixinha-1" }),
  ];

  const historico = construirHistoricoMovimentos({
    movimentos,
    contas: [
      { id: "conta-1", nome: "Conta principal" },
      { id: "conta-2", nome: "Conta reserva" },
    ],
    caixinhas: [{ id: "caixinha-1", nome: "Reserva" }],
    alocacoes: [{
      id: "alocacao-1",
      createdAt: "2026-12-01T10:00:00.000Z",
      movimentoId: "retirada-1",
      caixinhaId: "caixinha-1",
      tipo: "retirada_manual",
      valorCentavos: 12500,
    }],
    efeitos: [{
      id: "efeito-1",
      createdAt: "2026-12-01T10:00:00.000Z",
      movimentoId: "transferencia-1",
      tipoAlvo: "conta",
      alvoId: "conta-1",
      valorCentavosAssinado: -12500,
      estado: "ativo",
    }],
    auditorias: [
      {
        id: "auditoria-movimento",
        createdAt: "2026-12-01T10:01:00.000Z",
        entidadeTipo: "movimentos",
        entidadeId: "transferencia-1",
        acao: "criado",
      },
      {
        id: "auditoria-conta",
        createdAt: "2026-12-01T10:02:00.000Z",
        entidadeTipo: "contas",
        entidadeId: "conta-1",
        acao: "editado",
      },
    ],
  });

  assert.deepEqual(
    historico.map((item) => item.movimento.id),
    ["transferencia-1", "retirada-1", "receita-1"],
  );
  assert.equal(historico[0].contaOrigem, "Conta principal");
  assert.equal(historico[0].contaDestino, "Conta reserva");
  assert.equal(historico[0].efeitos[0].valorCentavosAssinado, -12500);
  assert.equal(historico[0].auditorias.length, 1);
  assert.equal(historico[1].caixinha, "Reserva");
  assert.equal(historico[1].alocacoes[0].tipo, "retirada_manual");
  assert.equal(historico[2].contaDestino, "Conta principal");
});

test("mantém registros mesmo quando uma referência relacionada não existe mais", () => {
  const historico = construirHistoricoMovimentos({
    movimentos: [movimento("despesa-1", "despesa", "2026-12-01", { contaOrigemId: "conta-removida" })],
    contas: [],
    caixinhas: [],
    alocacoes: [],
    efeitos: [],
    auditorias: [],
  });

  assert.equal(historico.length, 1);
  assert.equal(historico[0].contaOrigem, undefined);
});

test("history ordering is deterministic for same-day movements and audits exclude unrelated entities", () => {
  const historico = construirHistoricoMovimentos({
    movimentos: [
      movimento("mais-antigo", "receita", "2026-12-01", { createdAt: "2026-12-01T09:00:00.000Z" }),
      movimento("mais-recente", "despesa", "2026-12-01", { createdAt: "2026-12-01T11:00:00.000Z" }),
    ],
    contas: [], caixinhas: [], alocacoes: [], efeitos: [],
    auditorias: [
      { id: "audit-mov", createdAt: "2026-12-01T12:00:00.000Z", entidadeTipo: "movimentos", entidadeId: "mais-recente", acao: "criado" },
      { id: "audit-meta", createdAt: "2026-12-01T12:01:00.000Z", entidadeTipo: "metas", entidadeId: "meta-1", acao: "editado" },
    ],
  });
  assert.deepEqual(historico.map(item => item.movimento.id), ["mais-recente", "mais-antigo"]);
  assert.deepEqual(historico[0].auditorias.map(item => item.id), ["audit-mov"]);
  assert.equal(historico[1].auditorias.length, 0);
});
