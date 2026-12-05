import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JsonRepository } from '../../src/lib/server/json-repository';
import { runRepositoryContractTests } from './contract';

runRepositoryContractTests('JsonRepository', (seed) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-json-test-'));
  const filePath = path.join(tempDir, 'db.json');

  return {
    repository: new JsonRepository({ filePath, seed }),
    cleanup: () => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
});
