export const BACKUP_FORMAT = "tangerina-backup" as const;
export const BACKUP_FORMAT_VERSION = 1;

export const BACKUP_TABLES = [
  "contas",
  "caixinhas",
  "movimentos",
  "efeitosSaldo",
  "alocacoes",
  "regrasDistribuicao",
  "contasPagar",
  "metas",
  "aportesMeta",
  "auditorias",
  "metadados",
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];
export type BackupData = Record<BackupTableName, unknown[]>;

export interface TangerinaBackup {
  format: typeof BACKUP_FORMAT;
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  app: "Tangerina Financeiro";
  schemaVersion: number;
  exportedAt: string;
  data: BackupData;
}

/** Monta um envelope versionado e independente da versão interna do Dexie. */
export function criarEnvelopeBackup(
  data: BackupData,
  schemaVersion: number,
  exportedAt = new Date().toISOString(),
): TangerinaBackup {
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new Error("Versão do banco inválida para exportação.");
  }
  if (Number.isNaN(Date.parse(exportedAt))) {
    throw new Error("Data de exportação inválida.");
  }

  for (const table of BACKUP_TABLES) {
    if (!Array.isArray(data[table])) {
      throw new Error(`Dados inválidos na tabela ${table}.`);
    }
  }

  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    app: "Tangerina Financeiro",
    schemaVersion,
    exportedAt,
    data,
  };
}

/** Lê todas as tabelas locais sem filtrar estados ou registros históricos. */
export async function gerarBackup(): Promise<TangerinaBackup> {
  const { getDatabase } = await import("../database.ts");
  const db = getDatabase();
  if (!db.isOpen()) await db.open();

  const entries = await Promise.all(
    BACKUP_TABLES.map(async (name) => [
      name,
      await db.table(name).toArray(),
    ] as const),
  );

  const data = Object.fromEntries(entries) as BackupData;
  return criarEnvelopeBackup(data, db.verno);
}

export function baixarBackup(backup: TangerinaBackup): void {
  const conteudo = JSON.stringify(backup, null, 2);
  const blob = new Blob([conteudo], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const data = backup.exportedAt.slice(0, 10);

  link.href = url;
  link.download = `tangerina-backup-${data}.json`;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
