import fs from 'node:fs';
import { getSeedPath } from './config';
import type { Database } from '../types';

export function validateDatabase(data: unknown): Database {
  if (!data || typeof data !== 'object') {
    throw new Error(
      'La base de datos no tiene un formato JSON de objeto válido.'
    );
  }

  const candidate = data as Partial<Database>;

  if (
    typeof candidate.version !== 'number' ||
    !Array.isArray(candidate.users) ||
    !Array.isArray(candidate.offers) ||
    !Array.isArray(candidate.applications)
  ) {
    throw new Error(
      'La estructura de Database es inválida (se requieren version, users, offers y applications).'
    );
  }

  return {
    ...candidate,
    version: candidate.version,
    users: candidate.users,
    credentials: Array.isArray(candidate.credentials)
      ? candidate.credentials
      : [],
    sessions: Array.isArray(candidate.sessions) ? candidate.sessions : [],
    offers: candidate.offers,
    applications: candidate.applications,
  } as Database;
}

export function loadSeed(seedPath = getSeedPath()): Database {
  if (!fs.existsSync(seedPath)) {
    throw new Error(`No se encontró el archivo seed en: ${seedPath}`);
  }

  const raw = fs.readFileSync(seedPath, 'utf-8');
  const parsed: unknown = JSON.parse(raw);
  return structuredClone(validateDatabase(parsed));
}
