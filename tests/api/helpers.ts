import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { APIContext } from 'astro';
import { createContext } from 'astro/middleware';
import { vi } from 'vitest';
import { closeRepository } from '../../src/lib/server';
import type { UserProfile } from '../../src/lib/types';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

export function useTempRepository(): { cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-api-'));
  fs.copyFileSync(SEED_SOURCE, path.join(dir, 'seed.json'));
  vi.stubEnv('DATA_STORE', 'json');
  vi.stubEnv('DATA_DIR', dir);
  closeRepository();

  return {
    cleanup() {
      closeRepository();
      vi.unstubAllEnvs();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

export function createApiContext(options: {
  url: string;
  method?: string;
  params?: Record<string, string>;
  body?: unknown;
  rawBody?: string;
  user?: UserProfile | null;
}): APIContext {
  const headers = new Headers();
  let body: string | undefined;

  if (options.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
  }
  if (body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  return createContext({
    request: new Request(options.url, {
      method: options.method ?? 'GET',
      headers,
      body,
    }),
    params: options.params,
    defaultLocale: 'es',
    locals: { user: options.user ?? null },
  });
}
