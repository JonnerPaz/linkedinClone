import { getDataStore } from './config';
import { JsonRepository } from './json-repository';
import { SqliteRepository } from './sqlite/sqlite-repository';
import type { Repository } from './repository';

const globalForRepository = globalThis as typeof globalThis & {
  __repository?: Repository;
};

export function getRepository(): Repository {
  if (globalForRepository.__repository) {
    return globalForRepository.__repository;
  }

  const repository =
    getDataStore() === 'sqlite' ? new SqliteRepository() : new JsonRepository();

  if (process.env.NODE_ENV !== 'production') {
    globalForRepository.__repository = repository;
  }

  return repository;
}

export function closeRepository(): void {
  globalForRepository.__repository?.close?.();
  globalForRepository.__repository = undefined;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    closeRepository();
  });
}

export * from './config';
export * from './errors';
export * from './repository';
export { JsonRepository } from './json-repository';
export { SqliteRepository } from './sqlite/sqlite-repository';
export { loadSeed, validateDatabase } from './seed';
