import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');
const SCRIPT_PATH = path.resolve(process.cwd(), 'scripts/db-reset.ts');
// Se ejecuta el CLI de tsx con el propio node: en Windows, execFileSync no
// puede lanzar archivos .cmd directamente (error EINVAL).
const TSX_CLI = path.resolve(process.cwd(), 'node_modules/tsx/dist/cli.mjs');

describe('scripts/db-reset.ts (JSON)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'db-reset-test-'));
    fs.copyFileSync(SEED_SOURCE, path.join(tempDir, 'seed.json'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('reinicia db.json a partir de seed.json usando --store json y --data-dir', () => {
    const dbPath = path.join(tempDir, 'db.json');
    fs.writeFileSync(
      dbPath,
      JSON.stringify({ version: 1, users: [], offers: [], applications: [] }),
      'utf-8'
    );

    const output = execFileSync(
      process.execPath,
      [TSX_CLI, SCRIPT_PATH, '--store', 'json', '--data-dir', tempDir],
      { encoding: 'utf-8' }
    );

    expect(output).toContain('Base JSON reiniciada');
    const restored = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    const seed = JSON.parse(fs.readFileSync(SEED_SOURCE, 'utf-8'));
    expect(restored.users).toHaveLength(seed.users.length);
    expect(restored.offers).toHaveLength(seed.offers.length);
    expect(restored.applications).toHaveLength(seed.applications.length);
  });
});
