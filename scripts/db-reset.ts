import fs from 'node:fs';
import path from 'node:path';
import {
  getDataStore,
  getJsonDbPath,
  getSeedPath,
  type DataStoreDriver,
} from '../src/lib/server/config';
import { loadSeed } from '../src/lib/server/seed';

function parseArgs(argv: string[]): {
  store?: DataStoreDriver;
  dataDir?: string;
} {
  let store: DataStoreDriver | undefined;
  let dataDir: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--store' && argv[i + 1]) {
      const value = argv[i + 1].trim().toLowerCase();
      if (value !== 'json' && value !== 'sqlite') {
        throw new Error(
          `Valor inválido para --store: "${argv[i + 1]}". Usa "json" o "sqlite".`
        );
      }
      store = value;
      i += 1;
    } else if (arg === '--data-dir' && argv[i + 1]) {
      dataDir = argv[i + 1];
      i += 1;
    }
  }

  return { store, dataDir };
}

function main(): void {
  const { store, dataDir } = parseArgs(process.argv.slice(2));
  const driver = store ?? getDataStore();

  if (driver === 'sqlite') {
    throw new Error(
      'El reset de SQLite se implementa en la Fase 2.5 (ver PLAN_SQLITE.md).'
    );
  }

  const seedPath = getSeedPath(dataDir);
  const dbPath = getJsonDbPath(dataDir);
  const seedData = loadSeed(seedPath);

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(seedData, null, 2)}\n`, 'utf-8');
  fs.renameSync(tmpPath, dbPath);

  console.log(
    `Base JSON reiniciada en ${dbPath} (${seedData.users.length} usuarios, ${seedData.offers.length} ofertas, ${seedData.applications.length} postulaciones).`
  );
}

main();
