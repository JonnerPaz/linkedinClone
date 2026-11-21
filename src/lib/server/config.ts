import path from 'node:path';

export type DataStoreDriver = 'json' | 'sqlite';

const VALID_DRIVERS: ReadonlySet<DataStoreDriver> = new Set(['json', 'sqlite']);

export function getDataStore(): DataStoreDriver {
  const raw = (process.env.DATA_STORE ?? 'json').trim().toLowerCase();

  if (!VALID_DRIVERS.has(raw as DataStoreDriver)) {
    throw new Error(
      `DATA_STORE inválido: "${process.env.DATA_STORE}". Valores permitidos: "json" o "sqlite".`
    );
  }

  return raw as DataStoreDriver;
}

export function getDataDir(customDir?: string): string {
  const dir = customDir ?? process.env.DATA_DIR;
  if (dir && dir.trim().length > 0) {
    return path.resolve(process.cwd(), dir.trim());
  }

  return path.resolve(process.cwd(), 'data');
}

export function getSeedPath(dataDir?: string): string {
  return path.join(getDataDir(dataDir), 'seed.json');
}

export function getJsonDbPath(dataDir?: string): string {
  return path.join(getDataDir(dataDir), 'db.json');
}

export function getSqliteDbPath(dataDir?: string): string {
  return path.join(getDataDir(dataDir), 'app.db');
}
