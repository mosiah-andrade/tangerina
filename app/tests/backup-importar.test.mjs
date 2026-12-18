import assert from "node:assert/strict";
import test from "node:test";

function backupValido() {
  const tabelas = ["contas","caixinhas","movimentos","efeitosSaldo","alocacoes","regrasDistribuicao","contasPagar","metas","aportesMeta","auditorias","metadados"];
  const data = Object.fromEntries(tabelas.map((nome) => [nome, []]));
  data.contas = [{ id: "conta-1" }];
  data.caixinhas = [{ id: "caixinha-1" }];
  data.movimentos = [{ id: "mov-1", idempotencyKey: "mov-chave", contaOrigemId: "conta-1" }];
  data.efeitosSaldo = [{ id: "efeito-1", movimentoId: "mov-1", tipoAlvo: "conta", alvoId: "conta-1" }];
  data.alocacoes = [{ id: "aloc-1", movimentoId: "mov-1", caixinhaId: "caixinha-1" }];
  data.regrasDistribuicao = [{ id: "regra-1", caixinhaId: "caixinha-1" }];
  data.contasPagar = [{ id: "pagar-1", chaveOcorrencia: "ocorrencia-1", movimentoPagamentoId: "mov-1" }];
  data.metas = [{ id: "meta-1", caixinhaId: "caixinha-1" }];
  data.aportesMeta = [{ id: "aporte-1", metaId: "meta-1", movimentoId: "mov-1" }];
  data.auditorias = [{ id: "aud-1", entidadeTipo: "contas", entidadeId: "conta-1" }];
  data.metadados = [{ chave: "preferencias", valor: {} }];
  return { format: "tangerina-backup", formatVersion: 1, app: "Tangerina Financeiro", schemaVersion: 5, exportedAt: "2026-12-18T12:00:00.000Z", data };
}

test("valida backup completo e gera contagens para a prévia", async () => {
  const { validarBackup } = await import("../lib/persistence/backup/importar.ts");
  const resultado = validarBackup(backupValido(), 5);
  assert.equal(resultado.totalRegistros, 10);
  assert.equal(resultado.contagens.contas, 1);
  assert.equal(resultado.contagens.movimentos, 1);
});

test("rejeita formato, versão de schema e estrutura incompatíveis", async () => {
  const { validarBackup } = await import("../lib/persistence/backup/importar.ts");
  const backup = backupValido();
  assert.throws(() => validarBackup({ ...backup, format: "outro" }, 5), /formato de backup/);
  assert.throws(() => validarBackup({ ...backup, schemaVersion: 4 }, 5), /schema 4/);
  assert.throws(() => validarBackup({ ...backup, data: { ...backup.data, contas: null } }, 5), /tabela contas/);
});

test("rejeita IDs duplicados, chaves idempotentes duplicadas e referências órfãs", async () => {
  const { validarBackup } = await import("../lib/persistence/backup/importar.ts");
  const duplicado = backupValido();
  duplicado.data.contas.push({ id: "conta-1" });
  assert.throws(() => validarBackup(duplicado, 5), /Registro duplicado em contas/);

  const chaveDuplicada = backupValido();
  chaveDuplicada.data.movimentos.push({ id: "mov-2", idempotencyKey: "mov-chave" });
  assert.throws(() => validarBackup(chaveDuplicada, 5), /Chave duplicada em movimentos/);

  const orfao = backupValido();
  orfao.data.metas[0].caixinhaId = "nao-existe";
  assert.throws(() => validarBackup(orfao, 5), /Referência inválida em metas/);
});

test("restaura todas as tabelas no IndexedDB local", async () => {
  await import("fake-indexeddb/auto");
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { TangerinaDatabase } = await import("../lib/persistence/database.ts");
  const db = new TangerinaDatabase();
  await db.open();
  await db.contas.add({ id: "antiga" });

  const { validarBackup, restaurarBackup } = await import("../lib/persistence/backup/importar.ts");
  await restaurarBackup(validarBackup(backupValido(), 5));
  assert.deepEqual((await db.contas.toArray()).map((item) => item.id), ["conta-1"]);
  assert.equal(await db.movimentos.count(), 1);
  assert.equal(await db.auditorias.count(), 1);
  assert.equal(await db.metadados.count(), 1);

  db.close();
  await db.delete();
  delete globalThis.window;
});

test("rollback preserva os dados atuais se uma gravação falhar durante a restauração", async () => {
  await import("fake-indexeddb/auto");
  globalThis.window = { indexedDB: globalThis.indexedDB };
  const { TangerinaDatabase } = await import("../lib/persistence/database.ts");
  const db = new TangerinaDatabase();
  await db.open();
  await db.contas.add({ id: "preservar" });

  const { restaurarBackup, validarBackup } = await import("../lib/persistence/backup/importar.ts");
  const validacao = validarBackup(backupValido(), 5);
  validacao.backup.data.contas = [{ id: "duplicado" }, { id: "duplicado" }];
  await assert.rejects(() => restaurarBackup(validacao));
  assert.deepEqual((await db.contas.toArray()).map((item) => item.id), ["preservar"]);

  db.close();
  await db.delete();
  delete globalThis.window;
});
