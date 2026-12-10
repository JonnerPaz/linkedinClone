# Contrato de Datos — Plataforma Profesional y de Empleo

> **Versión:** 1.1 · **Fecha:** 2026-12-09 **Fuente de verdad** para tipos,
> repositorio, APIs y validación. Cualquier cambio se actualiza acá antes de
> tocar código y se avisa al equipo.

## 1. Principios

1. Los tipos compartidos viven en `src/lib/types/`.
2. El servidor es la fuente de verdad para perfiles, ofertas y metadatos de
   postulaciones.
3. Las páginas SSR leen el repositorio directamente; las APIs son para
   mutaciones e islas.
4. El repositorio está detrás de una interfaz: JSON por defecto y SQLite real en
   la Fase 2.5, sin cambiar páginas ni APIs.
5. Los adjuntos viven en IndexedDB; el servidor solo guarda metadata.
6. La autenticación usa email y contraseña con hashes `scrypt`; la sesión se
   persiste como token opaco y cookie HTTP.
7. IDs opacos (`string`), fechas ISO 8601 y validación compartida.
8. Todas las APIs devuelven la misma forma de éxito o de error.

## 2. Tipos compartidos

Archivo: `src/lib/types/index.ts`

```ts
export type ISODateString = string; // "2026-11-21T15:30:00.000Z"
export type YearMonthString = string; // "2026-11"
export type UUID = string; // UUID o slug estable para datos demo

export type Modality = 'remote' | 'hybrid' | 'onsite';
export type OfferStatus = 'active' | 'withdrawn';
export type ApplicationStatus = 'confirmed';

export const MODALITY_LABELS: Record<Modality, string> = {
  remote: 'Remoto',
  hybrid: 'Híbrido',
  onsite: 'Presencial',
};

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  active: 'Activa',
  withdrawn: 'Retirada',
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  confirmed: 'Confirmada',
};

export interface Experience {
  id: UUID;
  role: string;
  company: string;
  startDate: YearMonthString; // "YYYY-MM"
  endDate: YearMonthString | null; // null = actualidad
  description?: string;
}

export interface Education {
  id: UUID;
  degree: string;
  institution: string;
  startYear: number;
  endYear: number | null; // null = en curso
}

export interface UserProfile {
  id: UUID;
  name: string;
  headline: string;
  photoUrl: string | null;
  about: string;
  location: string;
  experience: Experience[];
  education: Education[];
  skills: string[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface UserSummary {
  id: UUID;
  name: string;
  headline: string;
  photoUrl: string | null;
}

export interface AuthCredential {
  userId: UUID;
  email: string; // normalizado a minúsculas
  passwordHash: string; // scrypt$N$r$p$saltB64url$hashB64url
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface SessionRecord {
  tokenHash: string; // SHA-256 del token, nunca el token en claro
  userId: UUID;
  createdAt: ISODateString;
  expiresAt: ISODateString;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface JobOffer {
  id: UUID;
  ownerId: UUID;
  title: string;
  company: string;
  location: string;
  modality: Modality;
  description: string;
  requirements: string[];
  status: OfferStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface AttachmentMeta {
  id: UUID;
  name: string;
  size: number; // bytes
  type: string; // MIME
}

export interface Application {
  id: UUID;
  offerId: UUID;
  userId: UUID;
  message: string;
  attachment: AttachmentMeta;
  status: ApplicationStatus;
  createdAt: ISODateString;
}

/** Vista de lectura para /postulaciones: evita N+1 en la página. */
export interface ApplicationWithOffer extends Application {
  offer: Pick<JobOffer, 'id' | 'title' | 'company' | 'status'>;
}

export interface Database {
  version: number; // v2 desde autenticación
  users: UserProfile[];
  credentials: AuthCredential[];
  sessions: SessionRecord[];
  offers: JobOffer[];
  applications: Application[];
}

export interface ProfileUpdateInput {
  name: string;
  headline: string;
  photoUrl: string | null;
  about: string;
  location: string;
  experience: Experience[];
  education: Education[];
  skills: string[];
}

export interface OfferInput {
  title: string;
  company: string;
  location: string;
  modality: Modality;
  description: string;
  requirements: string[];
}

export interface ApplicationInput {
  offerId: UUID;
  message: string;
  attachment: AttachmentMeta;
}

export interface OfferFilters {
  q?: string;
  location?: string; // query param público: ubicacion
  modality?: Modality; // query param público: modalidad
  includeWithdrawn?: boolean; // por defecto false
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'OWN_OFFER'
  | 'NOT_FOUND'
  | 'DUPLICATE_APPLICATION'
  | 'OFFER_WITHDRAWN'
  | 'EMAIL_TAKEN'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: Record<string, string>;
  };
}

export type ApiResponse<T> = { data: T } | ApiErrorBody;
```

### 2.1 Reglas de los tipos

- `id` es un string opaco. Los datos demo usan slugs estables (`user-ana`,
  `offer-001`); las entidades nuevas usan `crypto.randomUUID()`.
- `createdAt` y `updatedAt` son ISO 8601 en UTC.
- `photoUrl` acepta una URL `http(s)` o una ruta local que empiece con `/`. Si
  no hay foto, es `null`.
- `experience[].startDate` y `endDate` usan `YearMonthString` (`YYYY-MM`);
  `endDate: null` significa "actualidad".
- `education[].endYear: null` significa "en curso".
- `JobOffer.status` lo controla el servidor; el cliente nunca lo envía.
- `Application.status` se crea como `confirmed` en esta simulación.
- `ApplicationWithOffer` es solo una vista de lectura; no se persiste.
- `AuthCredential.email` se normaliza con `trim` y minúsculas; es único.
- `AuthCredential.passwordHash` usa el formato
  `scrypt$16384$8$1$<saltB64url>$<hashB64url>`.
- `SessionRecord.tokenHash` es el SHA-256 hexadecimal del token enviado en la
  cookie; el token en claro nunca se persiste.

## 3. Repositorio

Archivo: `src/lib/server/repository.ts`

```ts
import type {
  Application,
  ApplicationInput,
  ApplicationWithOffer,
  AuthCredential,
  JobOffer,
  OfferFilters,
  OfferInput,
  ProfileUpdateInput,
  RegisterInput,
  SessionRecord,
  UserProfile,
} from '../types';

export interface Repository {
  // Perfiles
  listUsers(): Promise<UserProfile[]>;
  getUser(id: string): Promise<UserProfile | null>;
  updateProfile(id: string, input: ProfileUpdateInput): Promise<UserProfile>;

  // Autenticación y sesiones
  findCredentialByEmail(email: string): Promise<AuthCredential | null>;
  createUserWithCredential(
    input: RegisterInput,
    passwordHash: string
  ): Promise<UserProfile>;
  createSession(session: SessionRecord): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteExpiredSessions(now: string): Promise<void>;

  // Ofertas
  listOffers(filters?: OfferFilters): Promise<JobOffer[]>;
  getOffer(id: string): Promise<JobOffer | null>;
  createOffer(ownerId: string, input: OfferInput): Promise<JobOffer>;
  updateOffer(
    id: string,
    ownerId: string,
    input: OfferInput
  ): Promise<JobOffer>;
  withdrawOffer(id: string, ownerId: string): Promise<JobOffer>;

  // Postulaciones
  listApplicationsByUser(userId: string): Promise<ApplicationWithOffer[]>;
  findApplication(userId: string, offerId: string): Promise<Application | null>;
  createApplication(
    userId: string,
    input: ApplicationInput
  ): Promise<Application>;

  /** Libera recursos (SQLite). Opcional para JSON. */
  close?(): void;
}
```

### 3.1 Errores de dominio

Archivo: `src/lib/server/errors.ts`

```ts
export class NotFoundError extends Error {
  constructor(message = 'Recurso no encontrado') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ForbiddenError extends Error {
  constructor(
    message = 'No tenés permiso para esta acción',
    public code: 'FORBIDDEN' | 'OWN_OFFER' = 'FORBIDDEN'
  ) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends Error {
  constructor(
    message = 'La operación entra en conflicto con el estado actual',
    public code:
      | 'DUPLICATE_APPLICATION'
      | 'OFFER_WITHDRAWN'
      | 'EMAIL_TAKEN' = 'DUPLICATE_APPLICATION'
  ) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class ValidationError extends Error {
  constructor(public fieldErrors: Record<string, string>) {
    super('Revisá los campos marcados');
    this.name = 'ValidationError';
  }
}
```

### 3.2 Implementaciones

```text
src/lib/server/
├── config.ts             # DATA_STORE y DATA_DIR
├── repository.ts         # interfaz Repository
├── json-repository.ts    # implementación JSON
├── errors.ts             # errores de dominio
├── seed.ts               # carga/validación del seed
├── index.ts              # getRepository() y closeRepository()
└── sqlite/               # implementación real (Fase 2.5)
    ├── connection.ts     # DatabaseSync + PRAGMAs
    ├── migrations.ts     # esquema v1 y user_version
    ├── mapper.ts         # fila SQLite ↔ dominio
    ├── seed.ts           # insert/reset del seed
    └── sqlite-repository.ts
```

- **`JsonRepository`** lee y escribe `data/db.json`.
  - Si el directorio `data/` no existe, lo crea.
  - La ruta de `data/` se resuelve desde la raíz del proyecto (por ejemplo,
    `process.cwd()`), no desde el directorio del build.
  - Si `data/db.json` no existe, lo inicializa desde `data/seed.json`.
  - Las escrituras se serializan con una cola en memoria y se hacen de forma
    atómica: escribir en `db.json.tmp` y renombrar a `db.json`.
  - Acepta opciones de constructor (`filePath`, `seed`) para tests.
  - No expone detalles del archivo a las páginas.
  - Las credenciales y sesiones viven en los arrays `credentials` y `sessions`;
    una base v1 se normaliza al cargar con ambos arrays vacíos.
  - `createUserWithCredential()` crea el perfil y la credencial en una sola
    escritura; `email` se compara normalizado y duplicado lanza
    `ConflictError('EMAIL_TAKEN')`.
- **`SqliteRepository`** implementa la misma interfaz sobre `node:sqlite`
  (`DatabaseSync`).
  - En la Fase 0 queda como **stub** que lanza
    `Error('SqliteRepository no implementado todavía')`.
  - En la Fase 2.5 se implementa de verdad según
    [`PLAN_SQLITE.md`](./PLAN_SQLITE.md): esquema normalizado, migraciones,
    seed, reset y migración desde JSON.
  - Acepta opciones de constructor (`filePath`, `seed`) para tests.
- **Factory:**

```ts
// src/lib/server/index.ts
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
```

- En desarrollo, usar un singleton en `globalThis` si el HMR crea múltiples
  instancias.
- `getRepository()` debe garantizar que la base esté inicializada antes de la
  primera lectura/escritura.
- `DATA_STORE` inválido lanza un error claro al iniciar; no se acepta un valor
  desconocido en silencio.
- `closeRepository()` se usa en tests y scripts; las páginas no lo llaman.

### 3.3 Reglas del repositorio

- `listUsers()` ordena por `name` ascendente (case-insensitive) y, ante empate,
  por `id` ascendente.
- `listOffers()` devuelve solo ofertas `active` por defecto; con
  `includeWithdrawn: true` incluye retiradas. Ordena por `createdAt` descendente
  y, ante empate, por `id` descendente.
- `listApplicationsByUser()` devuelve `ApplicationWithOffer[]` ordenadas por
  `createdAt` descendente y, ante empate, por `id` descendente.
- Los arrays de experiencia, formación, habilidades y requisitos conservan el
  orden de `position`.
- `updateOffer()` lanza `ConflictError('OFFER_WITHDRAWN')` si la oferta está
  retirada.
- `withdrawOffer()` es idempotente: si ya está retirada, devuelve la oferta sin
  error.
- `createApplication()` valida en este orden:
  1. La oferta existe → `NotFoundError`.
  2. La oferta está `active` → `ConflictError('OFFER_WITHDRAWN')`.
  3. La oferta no es del usuario → `ForbiddenError` (código API `OWN_OFFER`).
  4. No existe postulación previa del mismo usuario a la misma oferta →
     `ConflictError('DUPLICATE_APPLICATION')`.
  5. Crea la postulación con `status: 'confirmed'`.
- `updateProfile()` reemplaza los arrays de experiencia, formación y habilidades
  con lo recibido; el servidor actualiza `updatedAt`.
- Los IDs de sub-entidades (`Experience.id`, `Education.id`) se generan en el
  cliente con `crypto.randomUUID()` al agregar una fila; el servidor los
  conserva.

## 4. Autenticación y sesión

- **Registro:** `POST /api/auth/register` crea `UserProfile` + `AuthCredential`
  y abre sesión. El email debe ser único (`409 EMAIL_TAKEN`).
- **Login:** `POST /api/auth/login` valida email/contraseña contra el hash
  `scrypt`; credenciales incorrectas responden `401 UNAUTHORIZED` con mensaje
  genérico.
- **Hash de contraseña:** `scrypt$16384$8$1$<saltB64url>$<hashB64url>` con salt
  aleatorio de 16 bytes y clave de 64 bytes.
- **Cookie:** `sessionToken` con un token aleatorio de 32 bytes en base64url.
- **Atributos:** `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `secure` en
  producción, `maxAge` de 7 días.
- **Persistencia:** solo se guarda `tokenHash` (SHA-256) en `sessions`; las
  sesiones vencidas se eliminan al crear una nueva sesión.
- **Logout:** `DELETE /api/session` elimina la sesión del store y borra la
  cookie.
- **Middleware:** `src/middleware.ts` resuelve el token y carga
  `Astro.locals.user`.

```ts
// src/middleware.ts (resumen)
import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from './lib/server/session';

const PROTECTED_ROUTES = [
  /^\/app\/?$/,
  /^\/perfiles\/editar\/?$/,
  /^\/ofertas\/nueva\/?$/,
  /^\/ofertas\/[^/]+\/editar\/?$/,
  /^\/postulaciones\/?$/,
];

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = await getSessionUser(context.cookies);

  if (
    !context.locals.user &&
    PROTECTED_ROUTES.some((route) => route.test(context.url.pathname))
  ) {
    const nextPath = `${context.url.pathname}${context.url.search}`;
    return context.redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  return next();
});
```

```ts
// src/env.d.ts
/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    user: import('./lib/types').UserProfile | null;
  }
}
```

- **Rutas que requieren sesión:** `/app`, `/perfiles/editar`, `/ofertas/nueva`,
  `/ofertas/[id]/editar` y `/postulaciones`. Sin sesión redirigen a
  `/login?next=<ruta>`; `next` solo acepta rutas internas.
- **APIs:** si no hay sesión, responden `401 UNAUTHORIZED`.
- **Cuentas demo:** `ana@conectapanas.dev`, `luis@conectapanas.dev`,
  `maria@conectapanas.dev` y `carlos@conectapanas.dev`, todas con contraseña
  `Demo1234!`.

## 5. API

### 5.1 Convenciones

- Base: `/api`.
- `Content-Type: application/json`.
- **Éxito:** `{ "data": ... }`.
- **Error:** `{ "error": { "code", "message", "fieldErrors"? } }`.
- Los mensajes de `message` son aptos para mostrar en UI (español).
- Los `code` son estables para lógica (inglés).
- `fieldErrors` usa el nombre del campo del formulario como clave: `name`,
  `title`, `experience.0.role`, `attachment.type`.

### 5.2 Endpoints

| Método   | Ruta                 | Sesión | Body                                 | Respuesta OK                              | Errores                 |
| :------- | :------------------- | :----- | :----------------------------------- | :---------------------------------------- | :---------------------- |
| `POST`   | `/api/auth/register` | No     | `RegisterInput`                      | `201 { data: { user: UserSummary } }`     | 409, 422, 500           |
| `POST`   | `/api/auth/login`    | No     | `LoginInput`                         | `{ data: { user: UserSummary } }`         | 401, 422, 500           |
| `GET`    | `/api/session`       | No     | —                                    | `{ data: { user: UserSummary \| null } }` | 500                     |
| `DELETE` | `/api/session`       | No     | —                                    | `{ data: { ok: true } }`                  | 500                     |
| `GET`    | `/api/profiles`      | No     | —                                    | `{ data: UserProfile[] }`                 | 500                     |
| `GET`    | `/api/profiles/[id]` | No     | —                                    | `{ data: UserProfile }`                   | 404                     |
| `PATCH`  | `/api/profiles/[id]` | Sí     | `ProfileUpdateInput`                 | `{ data: UserProfile }`                   | 401, 403, 404, 422      |
| `GET`    | `/api/offers`        | No     | Query: `q`, `ubicacion`, `modalidad` | `{ data: JobOffer[] }`                    | 500                     |
| `GET`    | `/api/offers/[id]`   | No     | —                                    | `{ data: JobOffer }`                      | 404                     |
| `POST`   | `/api/offers`        | Sí     | `OfferInput`                         | `201 { data: JobOffer }`                  | 401, 422                |
| `PATCH`  | `/api/offers/[id]`   | Sí     | `OfferInput`                         | `{ data: JobOffer }`                      | 401, 403, 404, 409, 422 |
| `DELETE` | `/api/offers/[id]`   | Sí     | —                                    | `{ data: JobOffer }` (retirada)           | 401, 403, 404           |
| `GET`    | `/api/applications`  | Sí     | —                                    | `{ data: ApplicationWithOffer[] }`        | 401                     |
| `POST`   | `/api/applications`  | Sí     | `ApplicationInput`                   | `201 { data: Application }`               | 401, 403, 404, 409, 422 |

**Query params de ofertas:**

- La URL pública usa `q`, `ubicacion` y `modalidad`:
  `/ofertas?q=frontend&ubicacion=buenos&modalidad=hybrid`.
- El handler los mapea a `OfferFilters.location` y `OfferFilters.modality`.
- Valores de `modalidad`: `remote`, `hybrid`, `onsite` (las etiquetas visibles
  son Remoto, Híbrido y Presencial).

**Uso recomendado:**

- Las páginas SSR (`/perfiles`, `/perfiles/[id]`, `/ofertas`, `/ofertas/[id]`,
  `/postulaciones`) leen el repositorio directamente. No hacen `fetch` a
  `/api/*`.
- Los endpoints `GET` quedan disponibles para islas, refrescos o depuración,
  pero no son obligatorios para el SSR.
- Los endpoints de mutación (`PATCH`, `POST`, `DELETE`) son los que usan las
  islas y formularios.

### 5.3 Ejemplos

**Error de validación:**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Revisá los campos marcados.",
    "fieldErrors": {
      "title": "El título debe tener entre 3 y 100 caracteres.",
      "requirements.0": "El requisito no puede estar vacío."
    }
  }
}
```

**Postulación duplicada:**

```json
{
  "error": {
    "code": "DUPLICATE_APPLICATION",
    "message": "Ya te postulaste a esta oferta."
  }
}
```

**Crear oferta:**

```http
POST /api/offers
Content-Type: application/json
Cookie: sessionToken=&lt;token-opaco&gt;

{
  "title": "Frontend Developer",
  "company": "Acme",
  "location": "Buenos Aires, Argentina",
  "modality": "hybrid",
  "description": "Buscamos una persona para el equipo de producto...",
  "requirements": ["TypeScript", "Astro", "3 años de experiencia"]
}
```

```json
{
  "data": {
    "id": "b3c2...",
    "ownerId": "user-maria",
    "title": "Frontend Developer",
    "company": "Acme",
    "location": "Buenos Aires, Argentina",
    "modality": "hybrid",
    "description": "Buscamos una persona para el equipo de producto...",
    "requirements": ["TypeScript", "Astro", "3 años de experiencia"],
    "status": "active",
    "createdAt": "2026-11-21T15:30:00.000Z",
    "updatedAt": "2026-11-21T15:30:00.000Z"
  }
}
```

### 5.4 Mapa de errores

| Situación                          | HTTP | `code`                  |
| :--------------------------------- | :--: | :---------------------- |
| Sin cookie/sesión válida           | 401  | `UNAUTHORIZED`          |
| Email o contraseña incorrectos     | 401  | `UNAUTHORIZED`          |
| Usuario activo distinto al recurso | 403  | `FORBIDDEN`             |
| Email ya registrado                | 409  | `EMAIL_TAKEN`           |
| Postularse a una oferta propia     | 403  | `OWN_OFFER`             |
| Recurso inexistente                | 404  | `NOT_FOUND`             |
| Postulación duplicada              | 409  | `DUPLICATE_APPLICATION` |
| Oferta retirada                    | 409  | `OFFER_WITHDRAWN`       |
| Validación de campos               | 422  | `VALIDATION_ERROR`      |
| Error inesperado                   | 500  | `INTERNAL_ERROR`        |

## 6. Validación

Archivo: `src/lib/shared/validation.ts`

Las mismas funciones se usan en el cliente (islas) y en el servidor (APIs).
Devuelven `Record<string, string>` con errores por campo.

### 6.1 Perfil

| Campo                      | Regla                                                                      |
| :------------------------- | :------------------------------------------------------------------------- |
| `name`                     | Requerido, 2-80 caracteres, `trim`.                                        |
| `headline`                 | Requerido, 2-120 caracteres.                                               |
| `photoUrl`                 | Opcional; URL `http(s)` o ruta que empiece con `/`; si está vacío, `null`. |
| `about`                    | Opcional, máximo 2000 caracteres.                                          |
| `location`                 | Opcional, máximo 80 caracteres.                                            |
| `experience`               | Array de máximo 10.                                                        |
| `experience[].role`        | Requerido, 2-80.                                                           |
| `experience[].company`     | Requerido, 2-80.                                                           |
| `experience[].startDate`   | Requerido, formato `YYYY-MM`.                                              |
| `experience[].endDate`     | `YYYY-MM` o `null`; si existe, debe ser >= `startDate`.                    |
| `experience[].description` | Opcional, máximo 500.                                                      |
| `education`                | Array de máximo 10.                                                        |
| `education[].degree`       | Requerido, 2-80.                                                           |
| `education[].institution`  | Requerido, 2-80.                                                           |
| `education[].startYear`    | Requerido, entero entre 1950 y año actual + 5.                             |
| `education[].endYear`      | `null` o entero >= `startYear` y <= año actual + 5.                        |
| `skills`                   | Array de máximo 20; cada skill 1-30; sin duplicados (case-insensitive).    |

### 6.2 Oferta

| Campo          | Regla                                                   |
| :------------- | :------------------------------------------------------ |
| `title`        | Requerido, 3-100.                                       |
| `company`      | Requerido, 2-80.                                        |
| `location`     | Requerido, 2-80.                                        |
| `modality`     | Requerido; `remote`, `hybrid` u `onsite`.               |
| `description`  | Requerido, 20-2000.                                     |
| `requirements` | Array de 1-10; cada requisito 3-200.                    |
| `status`       | No se acepta desde el cliente; lo controla el servidor. |

### 6.3 Postulación

| Campo         | Regla                                                                  |
| :------------ | :--------------------------------------------------------------------- |
| `offerId`     | Requerido; la oferta debe existir y estar `active`.                    |
| `message`     | Requerido, 10-1000.                                                    |
| `attachment`  | Requerido; metadata válida (ver sección 7).                            |
| Duplicado     | No puede existir otra postulación del mismo usuario a la misma oferta. |
| Oferta propia | El usuario activo no puede postularse a su propia oferta.              |

### 6.4 Autenticación

**Registro (`RegisterInput`)**

| Campo      | Regla                                                        |
| :--------- | :----------------------------------------------------------- |
| `name`     | Requerido, 2-80 caracteres, `trim` y espacios colapsados.    |
| `email`    | Requerido, formato de email válido, máximo 254, minúsculas.  |
| `password` | Requerido, 8-72 caracteres; se guarda solo como hash scrypt. |
| Duplicado  | Email existente → `409 EMAIL_TAKEN` con `fieldErrors.email`. |

**Login (`LoginInput`)**

| Campo      | Regla                                        |
| :--------- | :------------------------------------------- |
| `email`    | Requerido, formato de email válido.          |
| `password` | Requerido, no vacío.                         |
| Credencial | Email/contraseña inválidos → `401` genérico. |

### 6.5 Normalización

- Todos los strings se recortan (`trim`) y se colapsan espacios internos.
- `skills` se comparan sin distinguir mayúsculas/minúsculas para detectar
  duplicados.
- `modality` se compara contra el enum exacto.
- Los errores se devuelven con la ruta del campo: `experience.0.role`,
  `requirements.2`, etc.

## 7. Adjuntos e IndexedDB

### 7.1 Reglas de archivo

```ts
export const ALLOWED_FILE_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const;

export const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
```

- Validar extensión y MIME. Si el navegador no informa MIME, usar la extensión.
- Mostrar el tamaño formateado (KB/MB).
- El servidor valida la metadata (`name`, `size`, `type`), pero **no puede
  verificar el binario** porque el archivo no se sube. Es una limitación
  aceptada de la demo.

### 7.2 IndexedDB

- **Base:** `linkedin-clone`.
- **Versión:** `1`.
- **Object store:** `attachments`, `keyPath: 'id'`.

```ts
export interface StoredAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  blob: Blob;
}

export interface AttachmentStore {
  save(file: File): Promise<AttachmentMeta>;
  get(id: string): Promise<StoredAttachment | null>;
  delete(id: string): Promise<void>;
  open(id: string): Promise<void>;
}
```

Flujo:

1. El usuario elige un archivo en `FilePicker`.
2. Se valida tipo/tamaño.
3. Se genera `id = crypto.randomUUID()`.
4. Se guarda `{ id, name, size, type, blob }` en IndexedDB.
5. El formulario envía solo `{ id, name, size, type }` a
   `POST /api/applications`.
6. Al abrir desde `/postulaciones`, se recupera el `Blob` por `id`, se crea un
   `ObjectURL`, se abre y se revoca.
7. Si el `Blob` no existe (otro navegador, datos borrados), se muestra un error
   claro.

Reglas de limpieza:

- Si el usuario quita o cambia el archivo antes de enviar, se borra el blob
  anterior.
- Si la postulación se envía con éxito, el blob se conserva para poder abrirlo
  después.
- Si la postulación falla, el blob se conserva para reintentar; solo se borra si
  el usuario quita el archivo.

## 8. Seed y datos demo

Archivo: `data/seed.json` con la forma `Database`.

- **Usuarios:** 4 perfiles demo (2 candidatos y 2 reclutadores), con
  experiencia, formación y habilidades completas.
- **Ofertas:** 6-8 ofertas activas, repartidas entre los usuarios, con distintas
  ubicaciones y modalidades.
- **Postulaciones:** 2-3 postulaciones de ejemplo, con metadata de adjunto.
- **IDs estables:** `user-ana`, `user-luis`, `user-maria`, `user-carlos`,
  `offer-001`, etc.
- **Fechas fijas:** ISO 8601, para que las capturas y la demo sean
  reproducibles.
- **Credenciales demo:** `credentials` incluye una cuenta por usuario con hash
  `scrypt` de la contraseña `Demo1234!`; `sessions` empieza vacío.
- **Sin datos sensibles:** no hay documentos reales ni información personal; las
  credenciales son de demostración y la contraseña es pública.

Ejemplo mínimo:

```json
{
  "version": 2,
  "users": [
    {
      "id": "user-ana",
      "name": "Ana Torres",
      "headline": "Frontend Developer",
      "photoUrl": null,
      "about": "Desarrolladora frontend enfocada en experiencias accesibles.",
      "location": "Buenos Aires, Argentina",
      "experience": [],
      "education": [],
      "skills": ["TypeScript", "Astro", "Accesibilidad"],
      "createdAt": "2026-01-10T12:00:00.000Z",
      "updatedAt": "2026-01-10T12:00:00.000Z"
    }
  ],
  "credentials": [
    {
      "userId": "user-ana",
      "email": "ana@conectapanas.dev",
      "passwordHash": "scrypt$16384$8$1$<salt>$<hash>",
      "createdAt": "2026-01-10T12:00:00.000Z",
      "updatedAt": "2026-01-10T12:00:00.000Z"
    }
  ],
  "sessions": [],
  "offers": [],
  "applications": []
}
```

- `data/seed.json` es la única fuente de datos demo y **sí se commitea**.
- `data/db.json`, `data/app.db`, `data/app.db-wal` y `data/app.db-shm` se
  generan al iniciar y **no se commitean**.
- `pnpm db:reset` reinicia el driver activo (`DATA_STORE`); `pnpm db:reset:json`
  y `pnpm db:reset:sqlite` fuerzan uno.
- `pnpm db:migrate:sqlite` copia `data/db.json` a `data/app.db` y verifica
  conteos.

## 9. Persistencia SQLite (implementación real)

El plan detallado, el DDL completo y los pasos de implementación están en
[`PLAN_SQLITE.md`](./PLAN_SQLITE.md). Esta sección fija el contrato mínimo.

### 9.1 Driver y configuración

- **Driver:** `node:sqlite` (`DatabaseSync`), incluido en Node 22.5+. El repo y
  CI usan Node 26.
- **Archivo:** `data/app.db`; se puede cambiar con `DATA_DIR`.
- **Selección:** `DATA_STORE=json|sqlite`; el default es `json` hasta verificar
  paridad.
- **PRAGMAs:** `foreign_keys = ON`, `journal_mode = WAL`,
  `synchronous = NORMAL`, `busy_timeout = 5000`.
- **Escrituras:** transacciones `BEGIN IMMEDIATE` con `COMMIT`/`ROLLBACK`.
- **Migraciones:** `PRAGMA user_version` y un array de migraciones versionadas.
- **Seed:** `data/seed.json`; si la base está vacía, se inserta en una
  transacción.
- **Reset:** `pnpm db:reset:sqlite` borra y reinserta el seed.
- **Migración:** `pnpm db:migrate:sqlite` copia el JSON local y verifica
  conteos.

### 9.2 Esquema v1

| Tabla                | Columnas clave                                                                                                                                      | Restricciones                                            |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `users`              | `id`, `name`, `headline`, `photo_url`, `about`, `location`, `created_at`, `updated_at`                                                              | PK `id`.                                                 |
| `experiences`        | `id`, `user_id`, `position`, `role`, `company`, `start_date`, `end_date`, `description`                                                             | FK `user_id`; UNIQUE (`user_id`, `position`).            |
| `education`          | `id`, `user_id`, `position`, `degree`, `institution`, `start_year`, `end_year`                                                                      | FK `user_id`; UNIQUE (`user_id`, `position`).            |
| `skills`             | `user_id`, `position`, `name`                                                                                                                       | FK `user_id`; PK (`user_id`, `position`).                |
| `offers`             | `id`, `owner_id`, `title`, `company`, `location`, `modality`, `description`, `status`, `search_text`, `location_search`, `created_at`, `updated_at` | FK `owner_id`; CHECK de `modality` y `status`.           |
| `offer_requirements` | `offer_id`, `position`, `value`                                                                                                                     | FK `offer_id`; PK (`offer_id`, `position`).              |
| `applications`       | `id`, `offer_id`, `user_id`, `message`, `attachment_id`, `attachment_name`, `attachment_size`, `attachment_type`, `status`, `created_at`            | FK `offer_id`/`user_id`; UNIQUE (`user_id`, `offer_id`). |

- `search_text` y `location_search` son columnas internas normalizadas para que
  los filtros de SQLite coincidan con JSON.
- Los arrays se normalizan en tablas hijas con `position`; la interfaz devuelve
  siempre los tipos de dominio.
- `applications` tiene `UNIQUE (user_id, offer_id)` como última barrera contra
  duplicados.
- Las fechas se guardan como strings ISO 8601 en UTC.
- **Autenticación pendiente en SQLite:** mientras `SqliteRepository` siga siendo
  un stub, las credenciales y sesiones viven solo en JSON. Antes de habilitar
  `DATA_STORE=sqlite` se agregarán las tablas `credentials` (email único) y
  `sessions` (hash de token único, FK a `users`) con migración y paridad.

### 9.3 Paridad obligatoria

`SqliteRepository` y `JsonRepository` deben devolver lo mismo para el mismo
seed:

- Mismos datos, orden, filtros y timestamps.
- Mismos errores de dominio y códigos de API.
- Misma semántica de `null`/`undefined`.
- Misma prevención de duplicados, auto-postulación y ofertas retiradas.

La suite de contrato compartida y los tests de paridad se agregan en la Fase 3.
El cambio de driver por defecto solo se hace después de que esa paridad esté
verificada.

## 10. Criterios de aceptación del contrato

- [x] Los tipos de `src/lib/types/` se importan sin errores en `pnpm build` (y
      en `astro check` si se agrega el script).
- [x] `Repository` está definido y `JsonRepository` lo implementa.
- [x] `getRepository()` cambia de driver con `DATA_STORE` sin tocar páginas ni
      APIs.
- [ ] `SqliteRepository` implementa `Repository` sobre `node:sqlite` y
      `DATA_STORE=sqlite` funciona.
- [ ] El esquema SQLite v1 se aplica con migraciones basadas en
      `PRAGMA user_version`.
- [ ] El seed se carga si no existe `data/db.json` o `data/app.db`, y
      `pnpm db:reset` funciona para ambos drivers.
- [ ] `pnpm db:migrate:sqlite` migra el JSON local y verifica los conteos.
- [ ] JSON y SQLite devuelven los mismos datos, orden, filtros y errores para el
      mismo seed.
- [x] `data/db.json`, `data/app.db`, `data/app.db-wal` y `data/app.db-shm` están
      en `.gitignore`.
- [x] La cookie `sessionToken` y `Astro.locals.user` funcionan.
- [ ] Las APIs devuelven `{ data }` o `{ error }` según el contrato.
- [x] Las validaciones de perfil, oferta y postulación están implementadas en
      `src/lib/shared/validation.ts`.
- [x] Las páginas SSR leen el repositorio directamente.
- [ ] Los adjuntos se guardan en IndexedDB y el servidor solo recibe metadata.
- [x] Las credenciales del seed son de demostración, usa hash `scrypt` y no
      incluye datos personales sensibles.
- [x] Este documento está linkeado desde el `README.md` y el `TODO.md`.
