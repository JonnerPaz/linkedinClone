# Plan de Implementación Real de SQLite

> **Estado:** planificado, todavía no implementado. **Fase:** 2.5, después de
> cerrar las features y antes de la entrega final. **Responsable:**
> Integrante 1. **Contrato de datos:** [`DATA_CONTRACT.md`](./DATA_CONTRACT.md).
> **Driver elegido:** `node:sqlite` (`DatabaseSync`).

## 1. Objetivo

Implementar `SqliteRepository` de verdad detrás de la interfaz `Repository`, con
la misma funcionalidad y los mismos errores que `JsonRepository`, para que
`DATA_STORE=sqlite` funcione sin tocar páginas, APIs ni islas.

**No es objetivo de esta fase:**

- Agregar un ORM.
- Implementar autenticación real.
- Guardar archivos binarios en la base.
- Soportar despliegue serverless o múltiples procesos.
- Cambiar el contrato de tipos o de APIs.

## 2. Decisiones técnicas

| Decisión      | Elección                      | Motivo                                                                             |
| ------------- | ----------------------------- | ---------------------------------------------------------------------------------- |
| Driver        | `node:sqlite`                 | Viene incluido en Node 22.5+; el repo y CI usan Node 26; sin dependencias nativas. |
| Archivo       | `data/app.db`                 | Separado de `data/db.json`; se puede cambiar con `DATA_DIR`.                       |
| Esquema       | Normalizado con tablas hijas  | Integridad referencial y orden explícito de arrays.                                |
| Búsqueda      | Columnas normalizadas         | Paridad exacta con los filtros de `JsonRepository`.                                |
| Migraciones   | `PRAGMA user_version` + array | Simple, sin dependencias, fácil de auditar.                                        |
| Transacciones | `BEGIN IMMEDIATE`             | Evita escrituras concurrentes parciales.                                           |
| Concurrencia  | WAL + `busy_timeout`          | Lecturas concurrentes y espera acotada en escrituras.                              |
| Seed          | `data/seed.json` canónico     | Una sola fuente de datos para JSON y SQLite.                                       |
| Scripts       | `tsx`                         | Ejecuta TypeScript con los imports del proyecto.                                   |
| Default       | JSON hasta verificar paridad  | No bloquea los carriles 2, 3 y 4.                                                  |

**Limitaciones aceptadas:**

- `node:sqlite` es síncrono y bloquea el event loop durante cada consulta. Es
  aceptable para la demo y el volumen de datos del proyecto.
- El archivo SQLite requiere un sistema de archivos persistente. No sirve para
  serverless con filesystem efímero.
- La demo asume un solo proceso de Astro. WAL y `busy_timeout` cubren el caso de
  un script de reset o migración ejecutándose en paralelo, no un clúster.
- La búsqueda por subcadena no usa índice; el dataset es pequeño y se prioriza
  la paridad con JSON.

## 3. Estructura de archivos

```text
src/lib/server/
├── config.ts                    # DATA_STORE y DATA_DIR
├── errors.ts                    # errores de dominio
├── repository.ts                # interfaz Repository
├── json-repository.ts           # implementación JSON
├── index.ts                     # getRepository() y closeRepository()
├── seed.ts                      # loadSeed() y validateDatabase()
└── sqlite/
    ├── connection.ts            # apertura, PRAGMAs y migraciones
    ├── migrations.ts            # esquema v1 y migraciones futuras
    ├── mapper.ts                # fila SQLite ↔ tipo de dominio
    ├── seed.ts                  # insertar/resetear datos
    └── sqlite-repository.ts     # implementación de Repository

scripts/
├── db-reset.ts                  # reinicia JSON o SQLite
└── migrate-json-to-sqlite.ts    # migra data/db.json a data/app.db

data/
├── seed.json                    # versionado
├── db.json                      # local, ignorado por Git
└── app.db                       # local, ignorado por Git (+ -wal y -shm)
```

## 4. Esquema v1

El esquema usa `TEXT` para IDs y fechas ISO 8601, `INTEGER` para años y tamaños,
y tablas hijas con `position` para conservar el orden de los arrays.

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  headline TEXT NOT NULL,
  photo_url TEXT,
  about TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE experiences (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  role TEXT NOT NULL,
  company TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  description TEXT,
  UNIQUE (user_id, position)
);

CREATE INDEX idx_experiences_user
  ON experiences(user_id, position);

CREATE TABLE education (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  degree TEXT NOT NULL,
  institution TEXT NOT NULL,
  start_year INTEGER NOT NULL,
  end_year INTEGER,
  UNIQUE (user_id, position)
);

CREATE INDEX idx_education_user
  ON education(user_id, position);

CREATE TABLE skills (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (user_id, position)
);

CREATE TABLE offers (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL,
  modality TEXT NOT NULL
    CHECK (modality IN ('remote', 'hybrid', 'onsite')),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'withdrawn')),
  search_text TEXT NOT NULL,
  location_search TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_offers_status_created
  ON offers(status, created_at DESC);

CREATE INDEX idx_offers_owner
  ON offers(owner_id);

CREATE TABLE offer_requirements (
  offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (offer_id, position)
);

CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  attachment_id TEXT NOT NULL,
  attachment_name TEXT NOT NULL,
  attachment_size INTEGER NOT NULL CHECK (attachment_size >= 0),
  attachment_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed')),
  created_at TEXT NOT NULL,
  UNIQUE (user_id, offer_id)
);

CREATE INDEX idx_applications_user_created
  ON applications(user_id, created_at DESC);

CREATE INDEX idx_applications_offer
  ON applications(offer_id);
```

### 4.1 Columnas de búsqueda

`search_text` y `location_search` son columnas derivadas que no se exponen en el
dominio. Se calculan con la misma función que usa `JsonRepository`:

```ts
// src/lib/shared/search.ts
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export function buildOfferSearchText(offer: {
  title: string;
  company: string;
  description: string;
}): string {
  return normalizeSearchText(
    `${offer.title} ${offer.company} ${offer.description}`
  );
}
```

- `search_text` = `buildOfferSearchText(offer)`.
- `location_search` = `normalizeSearchText(offer.location)`.
- Se recalculan en `createOffer()` y `updateOffer()`.
- `JsonRepository` usa las mismas funciones para filtrar, así la paridad no
  depende del collation de SQLite.
- La búsqueda SQL usa `LIKE` con `ESCAPE '\'` y escapa `%`, `_` y `\`.

### 4.2 Orden

- Usuarios: `name COLLATE NOCASE ASC, id ASC`.
- Ofertas: `created_at DESC, id DESC`.
- Postulaciones: `created_at DESC, id DESC`.
- Hijos: `position ASC`.

Las fechas ISO 8601 en UTC ordenan lexicográficamente igual que
cronológicamente. `JsonRepository` aplica exactamente los mismos criterios.

## 5. Migraciones

Archivo: `src/lib/server/sqlite/migrations.ts`.

```ts
import type { DatabaseSync } from 'node:sqlite';

export interface Migration {
  version: number;
  name: string;
  up: (db: DatabaseSync) => void;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial-schema',
    up: (db) => {
      db.exec(`
        -- DDL de la sección 4
      `);
    },
  },
];

export function runMigrations(db: DatabaseSync): void {
  const row = db.prepare('PRAGMA user_version').get() as {
    user_version: number;
  };
  const current = row.user_version;
  const latest = migrations.at(-1)?.version ?? 0;

  if (current > latest) {
    throw new Error(
      `La base usa el esquema v${current}, pero el código sólo conoce v${latest}.`
    );
  }

  for (const migration of migrations) {
    if (migration.version <= current) continue;

    db.exec('BEGIN IMMEDIATE');
    try {
      migration.up(db);
      db.exec(`PRAGMA user_version = ${migration.version}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}
```

Reglas:

- Una migración aplicada no se edita nunca; se agrega una nueva versión.
- El DDL y el cambio de `user_version` van en la misma transacción.
- Si la base tiene una versión mayor que el código, se aborta con un error
  claro.
- `PRAGMA user_version = N` se ejecuta con un entero validado del array, nunca
  con input del usuario.
- El `Database.version` de `seed.json` es la versión del formato de datos, no la
  del esquema. Son números independientes.

## 6. Conexión y configuración

### 6.1 `src/lib/server/config.ts`

```ts
import path from 'node:path';

export type DataStore = 'json' | 'sqlite';

export function getDataStore(): DataStore {
  const value = (process.env.DATA_STORE ?? 'json').toLowerCase();

  if (value !== 'json' && value !== 'sqlite') {
    throw new Error(`DATA_STORE inválido: "${value}". Usá "json" o "sqlite".`);
  }

  return value;
}

export function getDataDir(): string {
  return path.resolve(process.env.DATA_DIR ?? path.join(process.cwd(), 'data'));
}

export function getJsonPath(): string {
  return path.join(getDataDir(), 'db.json');
}

export function getSqlitePath(): string {
  return path.join(getDataDir(), 'app.db');
}
```

### 6.2 `src/lib/server/sqlite/connection.ts`

```ts
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getSqlitePath } from '../config';
import { runMigrations } from './migrations';

export function openSqliteDatabase(
  filePath: string = getSqlitePath()
): DatabaseSync {
  if (filePath !== ':memory:') {
    mkdirSync(path.dirname(filePath), { recursive: true });
  }

  const db = new DatabaseSync(filePath);

  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');

  runMigrations(db);
  return db;
}
```

- Los PRAGMAs se ejecutan con `exec`, no con parámetros.
- `foreign_keys` se activa antes de las migraciones y del seed.
- `journal_mode = WAL` no se ejecuta dentro de una transacción.
- En `:memory:` (tests) WAL devuelve `memory`; no es un error.
- Si el directorio no se puede crear o el archivo no se puede abrir, el error
  debe incluir la ruta para facilitar el diagnóstico.

### 6.3 `src/lib/server/index.ts`

```ts
import { getDataStore } from './config';
import { JsonRepository } from './json-repository';
import type { Repository } from './repository';
import { SqliteRepository } from './sqlite/sqlite-repository';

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
```

- En producción el singleton es el módulo; en desarrollo se guarda en
  `globalThis` para sobrevivir al HMR.
- `closeRepository()` existe para tests y scripts; no lo usan las páginas.
- La interfaz `Repository` agrega `close?(): void` opcional.
- `JsonRepository` y `SqliteRepository` aceptan opciones de constructor
  (`filePath`, `seed`) para poder instanciarlos en tests sin tocar variables de
  entorno.

## 7. Mapeo entre filas y dominio

Archivo: `src/lib/server/sqlite/mapper.ts`.

| Dominio                          | Columna SQLite                | Regla                               |
| -------------------------------- | ----------------------------- | ----------------------------------- |
| `UserProfile.photoUrl`           | `photo_url`                   | `null` se conserva como `null`.     |
| `Experience.description`         | `description`                 | `null` se convierte en `undefined`. |
| `Experience.endDate`             | `end_date`                    | `null` significa "actualidad".      |
| `Education.endYear`              | `end_year`                    | `null` significa "en curso".        |
| `JobOffer.requirements`          | `offer_requirements.value`    | Se ordena por `position`.           |
| `Application.attachment`         | `attachment_*`                | Se reconstruye el objeto anidado.   |
| `ApplicationWithOffer.offer`     | `offers.title/company/status` | Se reconstruye en el `JOIN`.        |
| `search_text`, `location_search` | columnas internas             | No se exponen.                      |

Reglas:

- Las filas de `node:sqlite` son objetos con prototipo nulo; se mapean de forma
  explícita a los tipos de dominio, sin `as` sobre la fila completa.
- Los timestamps se guardan y devuelven como strings ISO 8601, sin convertirlos
  a `Date`.
- Los IDs nuevos se generan con `randomUUID()` de `node:crypto`.
- Los arrays se escriben con `position = index` y se leen con
  `ORDER BY position ASC`.

## 8. Implementación de métodos

Archivo: `src/lib/server/sqlite/sqlite-repository.ts`.

```ts
import type { DatabaseSync } from 'node:sqlite';
import type { Repository } from '../repository';

export class SqliteRepository implements Repository {
  private readonly db: DatabaseSync;

  constructor(options: { filePath?: string; seed?: Database } = {}) {
    this.db = openSqliteDatabase(options.filePath);
    seedSqliteIfEmpty(this.db, options.seed ?? loadSeed());
  }

  close(): void {
    this.db.close();
  }

  // ...
}
```

### 8.1 Transacciones

```ts
function inTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Si el rollback falla, se propaga el error original.
    }
    throw error;
  }
}
```

- Todas las escrituras usan `BEGIN IMMEDIATE`.
- No se hace `await` dentro de la transacción: `node:sqlite` es síncrono.
- Las lecturas no abren transacción.
- Las operaciones que necesitan devolver la entidad actualizada vuelven a
  consultarla después del `COMMIT`.

### 8.2 Perfiles

| Método                     | Consulta / transacción                                                                                   | Errores                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `listUsers()`              | 4 consultas: usuarios, experiencias, formación y habilidades; agrupar en `Map` por `user_id`.            | —                             |
| `getUser(id)`              | Usuario + hijos por `user_id`, ordenados por `position`.                                                 | Devuelve `null` si no existe. |
| `updateProfile(id, input)` | `BEGIN IMMEDIATE`; verificar usuario; actualizar `users`; borrar y reinsertar hijos; `updated_at = now`. | `NotFoundError` si no existe. |

`updateProfile()` reemplaza los arrays completos, conserva los IDs de
experiencia y formación enviados por el cliente, y actualiza `updatedAt` en el
servidor.

### 8.3 Ofertas

| Método                            | Consulta / transacción                                                                                                                          | Errores                                                                |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `listOffers(filters)`             | `WHERE` dinámico; sólo `active` por defecto; `search_text` y `location_search` para `q` y `ubicacion`; `modality` exacta; requisitos agrupados. | —                                                                      |
| `getOffer(id)`                    | Oferta + requisitos por `offer_id`.                                                                                                             | Devuelve `null` si no existe.                                          |
| `createOffer(ownerId, input)`     | `BEGIN IMMEDIATE`; verificar owner; insertar oferta y requisitos; calcular columnas de búsqueda.                                                | `NotFoundError` si el owner no existe.                                 |
| `updateOffer(id, ownerId, input)` | `BEGIN IMMEDIATE`; verificar existencia, owner y estado; actualizar; borrar/reinsertar requisitos; recalcular búsqueda.                         | `NotFoundError`, `ForbiddenError`, `ConflictError('OFFER_WITHDRAWN')`. |
| `withdrawOffer(id, ownerId)`      | `BEGIN IMMEDIATE`; verificar existencia y owner; si está activa, pasar a `withdrawn` y actualizar `updated_at`.                                 | `NotFoundError`, `ForbiddenError`.                                     |

`withdrawOffer()` es idempotente: si la oferta ya está retirada, la devuelve sin
cambiar `updated_at`.

### 8.4 Postulaciones

| Método                             | Consulta / transacción                                                                                                | Errores                                                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `listApplicationsByUser(userId)`   | `JOIN offers`; devuelve `ApplicationWithOffer[]`; orden por `created_at DESC, id DESC`.                               | —                                                                                                                             |
| `findApplication(userId, offerId)` | `SELECT` por `user_id` y `offer_id`.                                                                                  | Devuelve `null` si no existe.                                                                                                 |
| `createApplication(userId, input)` | `BEGIN IMMEDIATE`; validar oferta, estado, owner y duplicado; insertar; capturar violación de unicidad como respaldo. | `NotFoundError`, `ForbiddenError('OWN_OFFER')`, `ConflictError('OFFER_WITHDRAWN')`, `ConflictError('DUPLICATE_APPLICATION')`. |

Orden exacto de validación de `createApplication()`:

1. La oferta existe.
2. La oferta está `active`.
3. La oferta no es del usuario activo.
4. No existe otra postulación del mismo usuario a la misma oferta.
5. Se inserta con `status = 'confirmed'` y `created_at = now`.

La restricción `UNIQUE (user_id, offer_id)` es la última barrera ante una
condición de carrera. Si `node:sqlite` lanza `errcode` 2067 (unicidad) o 1555
(clave primaria), se traduce a `ConflictError('DUPLICATE_APPLICATION')`.

### 8.5 Consultas y filtros

`listOffers()` construye el `WHERE` con parámetros nombrados:

```ts
const conditions: string[] = [];
const params: Record<string, string> = {};

if (!filters?.includeWithdrawn) {
  conditions.push("status = 'active'");
}

if (filters?.q) {
  conditions.push("search_text LIKE :q ESCAPE '\\'");
  params.q = `%${escapeLike(normalizeSearchText(filters.q))}%`;
}

if (filters?.location) {
  conditions.push("location_search LIKE :location ESCAPE '\\'");
  params.location = `%${escapeLike(normalizeSearchText(filters.location))}%`;
}

if (filters?.modality) {
  conditions.push('modality = :modality');
  params.modality = filters.modality;
}

const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

const rows = db
  .prepare(`SELECT * FROM offers ${where} ORDER BY created_at DESC, id DESC`)
  .all(params);
```

- `escapeLike()` escapa `\`, `%` y `_`.
- Los requisitos se cargan con `WHERE offer_id IN (...)` y se agrupan por
  `offer_id`, ordenados por `position`.
- `includeWithdrawn: true` no agrega la condición de estado.
- La búsqueda es por subcadena normalizada, igual que en JSON.

## 9. Seed y reset

### 9.1 Seed canónico

`data/seed.json` sigue siendo la única fuente de datos demo. `loadSeed()` lo lee
con `node:fs`, lo valida y devuelve un `Database`. La ruta se resuelve con
`path.join(getDataDir(), 'seed.json')` para que `DATA_DIR` también mueva el
seed.

Validaciones mínimas:

- `version === 1`.
- `users`, `offers` y `applications` son arrays.
- IDs únicos por entidad.
- `offer.ownerId` referencia un usuario existente.
- `application.userId` y `application.offerId` referencian entidades existentes.
- No hay dos postulaciones del mismo usuario a la misma oferta.
- `modality`, `status` y `attachment.size` son válidos.
- Las fechas ISO se pueden parsear.

Si el seed es inválido, el arranque falla con un mensaje que indica el campo y
el ID afectado. No se debe iniciar con datos a medio cargar.

### 9.2 Inserción

Archivo: `src/lib/server/sqlite/seed.ts`.

```ts
export function seedSqliteIfEmpty(db: DatabaseSync, seed: Database): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as {
    count: number;
  };

  if (row.count > 0) return;

  inTransaction(db, () => insertDatabase(db, seed));
}
```

`insertDatabase(db, data)` inserta en este orden:

1. `users`
2. `experiences`
3. `education`
4. `skills`
5. `offers`
6. `offer_requirements`
7. `applications`

Usa `prepare()` una vez por tabla y reutiliza el statement dentro de la
transacción. Calcula `search_text` y `location_search` para cada oferta.

### 9.3 Reset

`resetSqlite(db, seed)` ejecuta una transacción y borra en orden inverso:

```sql
DELETE FROM applications;
DELETE FROM offer_requirements;
DELETE FROM offers;
DELETE FROM skills;
DELETE FROM education;
DELETE FROM experiences;
DELETE FROM users;
```

Después reinserta el seed. `scripts/db-reset.ts`:

- Acepta `--store json|sqlite`; si no, usa `DATA_STORE` o `json`.
- Acepta `--data-dir`; si no, usa `DATA_DIR` o `./data`.
- Para JSON, escribe `db.json.tmp` y renombra a `db.json`.
- Para SQLite, abre la base, corre migraciones y ejecuta `resetSqlite()`.
- Imprime la ruta y los conteos finales.
- No borra `seed.json`.

Scripts de `package.json`:

```json
{
  "scripts": {
    "db:reset": "tsx scripts/db-reset.ts",
    "db:reset:json": "tsx scripts/db-reset.ts --store json",
    "db:reset:sqlite": "tsx scripts/db-reset.ts --store sqlite",
    "db:migrate:sqlite": "tsx scripts/migrate-json-to-sqlite.ts"
  }
}
```

## 10. Migración JSON → SQLite

Script: `scripts/migrate-json-to-sqlite.ts`.

Pasos:

1. Leer argumentos: `--from` (default `data/db.json`), `--to` (default
   `data/app.db`) y `--force`.
2. Leer y validar el JSON con `validateDatabase()`.
3. Abrir SQLite y ejecutar migraciones.
4. Contar filas existentes. Si hay datos y no se pasó `--force`, abortar con un
   mensaje claro.
5. En una transacción:
   - Borrar todas las tablas en orden inverso.
   - Insertar el `Database` completo con `insertDatabase()`.
   - Verificar que los conteos de usuarios, ofertas y postulaciones coinciden
     con el JSON.
6. Si la verificación falla, hacer `ROLLBACK` y salir con código 1.
7. Imprimir un resumen con la ruta de origen, la ruta de destino y los conteos.
8. No borrar `data/db.json` y no cambiar `DATA_STORE`.

Uso:

```bash
pnpm db:migrate:sqlite
pnpm db:migrate:sqlite --force
DATA_STORE=sqlite pnpm dev
```

Para volver a JSON: `DATA_STORE=json pnpm dev`; el archivo `data/db.json` sigue
intacto.

## 11. Paridad JSON / SQLite

La implementación se considera terminada cuando ambos drivers devuelven lo mismo
para el mismo seed:

- Mismos usuarios, ofertas y postulaciones.
- Mismo orden en listados.
- Mismos filtros por texto, ubicación y modalidad.
- Mismos errores de dominio y mismos códigos de API.
- Mismos `createdAt` y `updatedAt`.
- Mismos arrays de experiencia, formación, habilidades y requisitos, en el mismo
  orden.
- Misma semántica de `null` / `undefined` en los campos opcionales.
- Misma prevención de duplicados, auto-postulación y ofertas retiradas.

Checklist manual:

- [ ] `pnpm db:reset:json` y `pnpm db:reset:sqlite` dejan los mismos conteos.
- [ ] `GET /perfiles`, `/perfiles/[id]`, `/ofertas`, `/ofertas/[id]` y
      `/postulaciones` se ven igual con ambos drivers.
- [ ] Los filtros de `/ofertas` devuelven los mismos resultados.
- [ ] Crear, editar y retirar una oferta persiste tras recargar con SQLite.
- [ ] Editar un perfil persiste tras recargar con SQLite.
- [ ] Postularse, abrir el adjunto y recargar funciona con SQLite.
- [ ] Los errores de duplicado, oferta propia y oferta retirada son iguales.
- [ ] `PRAGMA integrity_check` devuelve `ok`.
- [ ] `PRAGMA foreign_key_check` no devuelve filas.

## 12. Pruebas (Fase 3)

La suite de tests se configura después de las features, según el acuerdo del
equipo. Cuando exista:

- `tests/repository/contract.ts`: suite compartida con todos los casos de
  `Repository`.
- `tests/repository/json.test.ts`: instancia `JsonRepository` con un archivo
  temporal.
- `tests/repository/sqlite.test.ts`: instancia `SqliteRepository` con `:memory:`
  o un archivo temporal.
- `tests/repository/parity.test.ts`: corre el mismo seed y compara resultados
  normalizados de ambos drivers.
- `tests/scripts/migrate-json-to-sqlite.test.ts`: migra un JSON temporal y
  verifica conteos y contenido.
- `tests/scripts/db-reset.test.ts`: verifica reset para ambos drivers.

Los tests de SQLite deben cerrar la base en `afterEach` para liberar el archivo
temporal.

## 13. Rollout

1. **Fase 0:** `Repository` + `JsonRepository` + stub de `SqliteRepository` que
   lanza un error claro. `DATA_STORE=json` es el default.
2. **Fase 2.5:** implementar conexión, migraciones, mapper, repositorio, seed,
   reset y migración. Todo detrás de `DATA_STORE=sqlite`.
3. **Verificación:** paridad funcional y checklist manual.
4. **Decisión:** el equipo decide si `DATA_STORE=sqlite` pasa a ser el default.
   Si no hay consenso, JSON sigue siendo el default y SQLite queda como opción
   documentada.
5. **Entrega:** ambos drivers deben funcionar; los tests de contrato se cierran
   en la Fase 3.

## 14. Riesgos y mitigaciones

| Riesgo                               | Impacto                             | Mitigación                                                                                      |
| ------------------------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| Node menor a 22.5                    | `node:sqlite` no existe.            | `engines` y CI ya usan Node 26; documentar el requisito.                                        |
| Vite intenta bundlear `node:sqlite`. | Falla el build SSR.                 | Es un builtin; si falla, agregar `vite.ssr.external: ['node:sqlite']` y verificar `pnpm build`. |
| API síncrona bloquea el event loop.  | Latencia en consultas grandes.      | Dataset pequeño; documentar la limitación.                                                      |
| Escrituras concurrentes.             | `SQLITE_BUSY`.                      | WAL, `busy_timeout=5000` y transacciones cortas.                                                |
| Búsqueda con acentos.                | Resultados distintos entre drivers. | Columnas normalizadas y misma función de normalización.                                         |
| Deriva de esquema.                   | Datos incompatibles.                | Migraciones versionadas y tests de contrato.                                                    |
| Seed inválido.                       | Arranque a medias.                  | Validación antes de insertar y transacción única.                                               |
| Reset destructivo.                   | Pérdida de datos locales.           | Es una acción explícita de desarrollo; imprime la ruta y los conteos.                           |
| Directorio sin permisos.             | No se puede abrir la base.          | Error con la ruta; `DATA_DIR` configurable.                                                     |

## 15. Criterios de aceptación

- [ ] `pnpm add -D @types/node tsx` y los scripts de base agregados.
- [ ] `DATA_STORE=sqlite` abre `data/app.db` y aplica las migraciones.
- [ ] El esquema v1 coincide con la sección 4.
- [ ] `SqliteRepository` implementa todos los métodos de `Repository`.
- [ ] El seed se carga si la base está vacía.
- [ ] `pnpm db:reset:json` y `pnpm db:reset:sqlite` funcionan.
- [ ] `pnpm db:migrate:sqlite` copia `db.json` y verifica conteos.
- [ ] Los filtros, el orden y los errores coinciden con JSON.
- [ ] `pnpm build` funciona con `DATA_STORE=sqlite`.
- [ ] Las páginas y APIs no necesitan cambios para cambiar de driver.
- [ ] `data/db.json`, `data/app.db`, `data/app.db-wal` y `data/app.db-shm` están
      ignorados por Git.
- [ ] `DATA_CONTRACT.md`, `TODO.md` y `Readme.md` linkean este plan.
- [ ] Los tests de contrato y paridad quedan planificados para la Fase 3.

## 16. Comandos de referencia

```bash
# Dependencias de desarrollo
pnpm add -D @types/node tsx

# Base JSON
pnpm db:reset:json
DATA_STORE=json pnpm dev

# Base SQLite
pnpm db:reset:sqlite
DATA_STORE=sqlite pnpm dev

# Migrar los datos locales de JSON a SQLite
pnpm db:migrate:sqlite

# Verificar el build con SQLite
DATA_STORE=sqlite pnpm build

# Inspección rápida (si se agrega un script db:check)
pnpm db:check
```

## 17. Referencias

- [`DATA_CONTRACT.md`](./DATA_CONTRACT.md): tipos, APIs, errores y validación.
- [`TODO.md`](./TODO.md): reparto de tareas y ruta crítica.
- [`Readme.md`](../Readme.md): arquitectura y stack.
- Documentación de Node.js: `node:sqlite`, `DatabaseSync` y `StatementSync`.
- Documentación de SQLite: `PRAGMA user_version`, WAL, foreign keys y
  `busy_timeout`.
