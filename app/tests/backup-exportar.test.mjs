import assert from "node:assert/strict";
import test from "node:test";

test("cria envelope de backup com formato, versão Dexie, data e as 11 tabelas", async () => {
  const { criarEnvelopeBackup, BACKUP_TABLES } = await import("../lib/persistence/backup/exportar.ts");
  const data = Object.fromEntries(BACKUP_TABLES.map((name) => [name, [{ id: name }]]));
  const backup = criarEnvelopeBackup(data, 5, "2026-12-18T12:00:00.000Z");

  assert.equal(backup.format, "tangerina-backup");
  assert.equal(backup.formatVersion, 1);
  assert.equal(backup.app, "Tangerina Financeiro");
  assert.equal(backup.schemaVersion, 5);
  assert.equal(backup.exportedAt, "2026-12-18T12:00:00.000Z");
  assert.deepEqual(Object.keys(backup.data).sort(), [...BACKUP_TABLES].sort());
  assert.equal(backup.data.movimentos[0].id, "movimentos");
});

test("preserva registros vazios e estados históricos sem filtragem", async () => {
  const { criarEnvelopeBackup, BACKUP_TABLES } = await import("../lib/persistence/backup/exportar.ts");
  const data = Object.fromEntries(BACKUP_TABLES.map((name) => [name, []]));
  data.movimentos = [
    { id: "cancelado", status: "cancelado" },
    { id: "rascunho", status: "rascunho" },
    { id: "confirmado", status: "confirmado" },
  ];
  const backup = criarEnvelopeBackup(data, 5, "2026-12-18T12:00:00.000Z");
  assert.equal(backup.data.movimentos.length, 3);
  assert.deepEqual(backup.data.auditorias, []);
});

test("rejeita versão do banco inválida, data inválida e tabela ausente", async () => {
  const { criarEnvelopeBackup, BACKUP_TABLES } = await import("../lib/persistence/backup/exportar.ts");
  const data = Object.fromEntries(BACKUP_TABLES.map((name) => [name, []]));
  assert.throws(() => criarEnvelopeBackup(data, 0), /Versão do banco inválida/);
  assert.throws(() => criarEnvelopeBackup(data, 5, "data-inválida"), /Data de exportação inválida/);
  assert.throws(() => criarEnvelopeBackup({ ...data, contas: null }, 5), /tabela contas/);
});

test("gera backup completo a partir do IndexedDB local", async () => {
  await import("fake-indexeddb/auto");
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { TangerinaDatabase } = await import("../lib/persistence/database.ts");
  const db = new TangerinaDatabase();
  await db.open();
  await db.contas.add({
    id: "backup-conta",
    nome: "Conta backup",
    tipo: "bancaria",
    saldoInicialCentavos: 12500,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  });
  await db.movimentos.add({
    id: "backup-cancelado",
    tipo: "despesa",
    status: "cancelado",
    descricao: "Registro histórico",
    valorCentavos: 1000,
    dataMovimento: "2026-12-02",
    idempotencyKey: "backup-cancelado",
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
  });

  const { gerarBackup } = await import("../lib/persistence/backup/exportar.ts");
  const backup = await gerarBackup();
  assert.equal(backup.schemaVersion, 5);
  assert.equal(backup.data.contas.length, 1);
  assert.equal(backup.data.contas[0].id, "backup-conta");
  assert.equal(backup.data.movimentos[0].status, "cancelado");

  db.close();
  await db.delete();
  delete globalThis.window;
});
