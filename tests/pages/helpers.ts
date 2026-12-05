import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import preactRenderer from '@astrojs/preact/server.js';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { vi } from 'vitest';
import { closeRepository } from '../../src/lib/server';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

export async function createPageContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    name: '@astrojs/preact',
    renderer: preactRenderer,
  });
  container.addClientRenderer({
    name: '@astrojs/preact',
    entrypoint: '@astrojs/preact/client.js',
  });
  return container;
}

/** Copia el seed a un directorio temporal y apunta el repositorio JSON ahí. */
export function useTempSeed(): { dir: string; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-page-'));
  fs.copyFileSync(SEED_SOURCE, path.join(dir, 'seed.json'));
  vi.stubEnv('DATA_STORE', 'json');
  vi.stubEnv('DATA_DIR', dir);
  closeRepository();

  return {
    dir,
    cleanup() {
      closeRepository();
      vi.unstubAllEnvs();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
