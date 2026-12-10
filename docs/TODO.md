# TODO — Reparto de Tareas (Equipo de 4)

Este documento organiza las tareas del proyecto para un equipo de **4
integrantes**, alineado con `PROYECTO_PLATAFORMA_PROFESIONAL.pdf`, `Readme.md`,
el contrato de datos [`DATA_CONTRACT.md`](./DATA_CONTRACT.md) y el plan de
persistencia [`PLAN_SQLITE.md`](./PLAN_SQLITE.md).

## Cómo usar este documento

- Marca cada tarea completada cambiando `- [ ]` por `- [x]`.
- El checkbox es la única confirmación; no hay IDs ni columnas de fecha/PR.
- Trabaja en una rama propia por tarea/módulo (ej. `feat/profiles-ssr`) y abre
  Pull Request hacia `main`.
- Antes de empezar, revisa la **ruta crítica** y las dependencias.
- No usar `git commit --no-verify`.

## Asignación del equipo

| Rol          | Nombre / GitHub | Módulo                                       |
| ------------ | --------------- | -------------------------------------------- |
| Integrante 1 | _Por asignar_   | Core SSR, Layout, Sesión y Contrato de datos |
| Integrante 2 | _Por asignar_   | Perfiles profesionales (SSR)                 |
| Integrante 3 | _Por asignar_   | Ofertas de empleo y CRUD (SSR)               |
| Integrante 4 | _Por asignar_   | Postulaciones y Adjuntos (IndexedDB)         |

> El Integrante 1 concentra la base y la ruta crítica. Es una decisión del
> equipo: la base se mergea primero y después se paraleliza.

## Contrato de datos

El detalle completo está en [`DATA_CONTRACT.md`](./DATA_CONTRACT.md). Resumen:

- **Entidades:** `UserProfile`, `AuthCredential`, `SessionRecord`, `JobOffer`,
  `Application`, `AttachmentMeta`, `Database`.
- **Persistencia:** interfaz `Repository`; `JsonRepository` en la Fase 0 y
  `SqliteRepository` real en la Fase 2.5; factory `getRepository()`
  seleccionable con `DATA_STORE=json|sqlite`. El detalle está en
  [`PLAN_SQLITE.md`](./PLAN_SQLITE.md).
- **Sesión:** cookie `sessionToken` (token opaco) + `Astro.locals.user`.
- **APIs:** `POST /api/auth/register`, `POST /api/auth/login`,
  `GET/DELETE /api/session`, `PATCH /api/profiles/[id]`, `POST /api/offers`,
  `PATCH/DELETE /api/offers/[id]`, `POST /api/applications`.
- **Adjuntos:** metadata en el servidor; `Blob` en IndexedDB.
- **Errores:** `{ error: { code, message, fieldErrors? } }`.

## Ruta crítica

1. **Fase 0 (I1):** configuración SSR + Preact + Tailwind → tipos compartidos →
   contrato de datos → interfaz `Repository` + implementación JSON → seed.
2. **I1:** `BaseLayout` → componentes comunes → sesión (cookie + middleware +
   API + isla) → inicio → 404/500.
3. **I2:** `/perfiles` (índice obligatorio) → `/perfiles/[id]` → edición → API
   de perfil.
4. **I3:** `/ofertas` → filtros → detalle → API de ofertas →
   crear/editar/retirar.
5. **I4:** IndexedDB + validación de archivos → API de postulaciones →
   `ApplyForm`/`FilePicker` → `/postulaciones` → `AttachmentOpener`.
6. **Integración:** `ApplyForm` dentro de `/ofertas/[id]` (I3 + I4) → SSR →
   persistencia tras recarga → adjuntos → permisos/duplicados → responsive/a11y
   → CI.
7. **Fase 2.5 (I1, no bloqueante para features):** SQLite real → seed/reset →
   migración JSON → SQLite → paridad entre drivers. Se ejecuta después de la
   Fase 2 y antes de la entrega final.
8. **Tests (no bloqueante):** se configuran y escriben después de cerrar las
   features y la paridad de SQLite.

**Dependencias que no se pueden saltar:**

- Tipos + contrato de datos → todas las APIs.
- Interfaz `Repository` + seed → todas las páginas SSR y APIs.
- `BaseLayout` + sesión → todas las páginas.
- Detalle de oferta + API de ofertas → `ApplyForm`.
- IndexedDB + validación de archivos → `ApplyForm`.
- `ApplyForm` integrado → verificación E2E de postulaciones.
- Interfaz `Repository` + seed → implementación real de SQLite.
- Paridad JSON/SQLite → cambio de driver por defecto (si el equipo lo decide).
- SQLite real no bloquea los carriles 2, 3 y 4; sí forma parte de la entrega
  final.

## Fase 0 — Base común (Bloqueante)

> **Responsable:** Integrante 1. Completar y mergear a `main` primero para que
> los 4 carriles trabajen en paralelo con mínimos conflictos.

**Archivos propios:** `astro.config.mjs`, `tsconfig.json`, `.gitignore`,
`src/styles/global.css`, `src/lib/types/`, `src/lib/server/`,
`src/lib/shared/validation.ts`, `src/lib/shared/search.ts`, `data/seed.json`,
`scripts/`, `docs/DATA_CONTRACT.md`, `docs/PLAN_SQLITE.md`.

- [x] Instalar y configurar `@astrojs/node` con `output: 'server'` en
      `astro.config.mjs`.
- [x] Instalar y configurar `@astrojs/preact` + `preact` y actualizar
      `tsconfig.json` (`jsxImportSource: 'preact'`).
- [x] Instalar y configurar Tailwind CSS (`@tailwindcss/vite` y
      `src/styles/global.css`) y verificar `.prettierrc`.
- [x] Agregar `@types/node` como devDependency para los tipos de `node:fs`,
      `node:path`, `node:crypto` y `node:sqlite`.
- [x] Definir los tipos TypeScript compartidos en `src/lib/types/` según
      `DATA_CONTRACT.md`.
- [x] Crear `src/lib/server/config.ts` con `DATA_STORE` (`json|sqlite`) y
      `DATA_DIR` validados.
- [x] Crear la interfaz `Repository` en `src/lib/server/repository.ts` con las
      operaciones de perfiles, ofertas y postulaciones, más `close?(): void`
      opcional.
- [x] Implementar `JsonRepository` con opciones de constructor (`filePath`,
      `seed`) para poder instanciarlo en tests; lee/escribe `data/db.json` con
      escritura atómica.
- [x] Dejar `SqliteRepository` como stub que lance un error claro; la
      implementación real se planifica en `PLAN_SQLITE.md` y se ejecuta en la
      Fase 2.5.
- [x] Agregar el factory `getRepository()` seleccionable por
      `DATA_STORE=json|sqlite`, con singleton en `globalThis` durante desarrollo
      y `closeRepository()` para tests/scripts.
- [x] Crear `data/seed.json` con datos de demostración, el cargador que
      inicializa la base si no existe y el script `pnpm db:reset` para el driver
      activo.
- [x] Agregar `data/db.json`, `data/app.db`, `data/app.db-wal` y
      `data/app.db-shm` a `.gitignore`.
- [x] Crear la capa de validación compartida `src/lib/shared/validation.ts` con
      las reglas del contrato.
- [x] Crear `src/lib/shared/search.ts` con `normalizeSearchText()` y
      `buildOfferSearchText()` para que JSON y SQLite filtren igual.
- [x] Documentar el contrato en `DATA_CONTRACT.md`, el plan de SQLite en
      `PLAN_SQLITE.md` y linkear ambos desde el README y este TODO.
- [x] Verificar que `pnpm build` y una ruta SSR mínima funcionan con la base
      JSON inicial.

**Nota:** la suite de tests no se configura en esta fase; queda para la Fase 3.

## Fase 1 — Desarrollo en paralelo (4 carriles)

### Integrante 1 — Core SSR, Layout común, Inicio y Autenticación

**Archivos propios:** `src/layouts/`, `src/components/common/`,
`src/components/islands/LoginForm.tsx`, `RegisterForm.tsx`, `UserMenu.tsx`,
`src/lib/server/session.ts`, `src/lib/server/password.ts`, `src/middleware.ts`,
`src/pages/api/session.ts`, `src/pages/api/auth/`, `src/pages/login.astro`,
`src/pages/registro.astro`, `src/pages/index.astro`, `src/pages/404.astro`,
`src/pages/500.astro`.

- [x] Crear `src/layouts/BaseLayout.astro` con HTML semántico, enlace de salto
      accesible, navegación por teclado y diseño adaptable.
- [x] Crear componentes comunes en `src/components/common/`: `Header.astro`,
      `Alert.astro`, `EmptyState.astro`, `LoadingState.astro` y
      `FieldError.astro`.
- [x] Implementar `src/middleware.ts` para resolver la cookie `sessionToken` y
      cargar `Astro.locals.user`; redirigir rutas protegidas a `/login`.
- [x] Implementar sesiones opacas en `src/lib/server/session.ts`: token
      aleatorio, cookie HTTP y persistencia solo del hash SHA-256.
- [x] Implementar hashing de contraseñas con `scrypt` en
      `src/lib/server/password.ts`.
- [x] Crear endpoints BFF de autenticación (`POST /api/auth/register`,
      `POST /api/auth/login`) y `GET/DELETE /api/session`.
- [x] Crear islas Preact `LoginForm.tsx`, `RegisterForm.tsx` y `UserMenu.tsx`
      para iniciar sesión, registrarse y cerrar sesión.
- [x] Crear páginas `/login` y `/registro` con validación por campo, estados de
      carga/error y redirección segura mediante `next`.
- [x] Implementar página de inicio `src/pages/index.astro` con acceso rápido a
      perfiles, ofertas y postulaciones.
- [x] Crear páginas `src/pages/404.astro` y `src/pages/500.astro` con el layout
      base.
- [x] Verificar que el header muestra el usuario activo desde el servidor, sin
      parpadeo de hidratación.

### Integrante 2 — Perfiles profesionales (Visualización SSR y Edición)

**Archivos propios:** `src/pages/perfiles/*`, `src/pages/api/profiles/*`,
`src/components/profiles/*`, `src/lib/client/profileValidation.ts`.

- [x] Crear el índice de perfiles en SSR (`src/pages/perfiles/index.astro`) con
      enlace a cada perfil público y estado vacío. **Obligatorio.**
- [x] Crear vista pública de perfil en **SSR obligatorio**
      (`src/pages/perfiles/[id].astro`) mostrando nombre, fotografía,
      presentación, experiencia, formación y habilidades.
- [x] Garantizar que abrir `/perfiles/[id]` directamente devuelve los datos
      principales en el HTML del servidor y maneja estado `404`/error si no
      existe.
- [x] Crear endpoints BFF `src/pages/api/profiles/index.ts` y
      `src/pages/api/profiles/[id].ts` para consultar y actualizar el perfil del
      usuario activo (validando la sesión autenticada).
- [x] Crear página y formulario de edición (`src/pages/perfiles/editar.astro` e
      isla `ProfileEditForm.tsx`) para editar datos básicos (nombre, headline,
      foto, presentación y ubicación), experiencia, formación y habilidades del
      usuario activo.
- [x] Implementar validación por campo mostrando errores junto a cada control,
      estados diferenciados (carga, éxito, error) y accesibilidad por teclado.
- [x] Verificar que los cambios de perfil se reflejan en `/perfiles/[id]` y se
      conservan al recargar la página.
- [x] Verificar que las páginas SSR de perfiles lean el repositorio directamente
      y no hagan `fetch` a `/api/*`.

### Integrante 3 — Ofertas de empleo (Listado SSR, Filtros, Detalle y CRUD)

**Archivos propios:** `src/pages/ofertas/*`, `src/pages/api/offers/*`,
`src/components/offers/*`, `src/lib/client/offerValidation.ts`.

- [x] Crear listado de ofertas en SSR (`src/pages/ofertas/index.astro`) con
      título, empresa o responsable, ubicación, modalidad y descripción
      resumida.
- [x] Implementar búsqueda por texto y filtros por ubicación y modalidad
      mediante query params (`/ofertas?q=&ubicacion=&modalidad=`) resueltos en
      SSR, incluyendo estado "sin resultados".
- [x] Verificar que los filtros funcionan sin JavaScript: formulario `GET` y
      servidor filtrando.
- [x] Crear detalle de oferta en **SSR obligatorio**
      (`src/pages/ofertas/[id].astro`) con información completa, requisitos,
      punto de acceso a postulación y estado `404`/error si no existe.
- [x] Crear endpoints BFF `src/pages/api/offers/index.ts` y
      `src/pages/api/offers/[id].ts` para crear, editar y retirar ofertas del
      usuario activo.
- [x] Crear formularios accesibles para publicar
      (`src/pages/ofertas/nueva.astro`) y editar
      (`src/pages/ofertas/[id]/editar.astro`) ofertas con validación por campo y
      estados diferenciados (carga, éxito, error).
- [x] Implementar acción para retirar una oferta propia (con confirmación
      accesible) reflejando el cambio en listado y detalle tras recargar.
- [x] Verificar que una oferta retirada no se pueda editar y no permita
      postulación; el detalle debe mostrar un aviso.
- [x] Verificar que las páginas SSR de ofertas lean el repositorio directamente
      y no hagan `fetch` a `/api/*`.

### Integrante 4 — Postulaciones, Adjuntos (`IndexedDB`) y Mis postulaciones

**Archivos propios:** `src/pages/postulaciones.astro`,
`src/pages/api/applications/*`, `src/components/applications/*`,
`src/lib/client/indexeddb.ts`, `src/lib/client/fileValidation.ts`.

- [x] Implementar `src/lib/client/indexeddb.ts` para guardar, recuperar y borrar
      archivos (`File`/`Blob`) por `attachmentId` en el navegador y abrirlos
      bajo demanda (`URL.createObjectURL`).
- [x] Implementar `src/lib/client/fileValidation.ts` para comprobar tipo y
      tamaño permitidos (PDF/DOC/DOCX, máximo 5 MB) y formatear nombre y tamaño
      del archivo.
- [x] Crear endpoints BFF `src/pages/api/applications/index.ts` para listar las
      postulaciones del usuario activo y registrar nuevas candidaturas
      (impidiendo duplicados a la misma oferta, auto-postulación y postulación a
      ofertas retiradas).
- [x] Crear isla Preact `ApplyForm.tsx` / `FilePicker.tsx` para postularse con
      mensaje de presentación y archivo adjunto: agregar, cambiar y quitar el
      archivo antes de enviar, mostrando nombre, tamaño y errores por campo.
- [x] Crear vista SSR `src/pages/postulaciones.astro` (_Mis postulaciones_)
      mostrando candidaturas enviadas, oferta asociada, confirmación de envío y
      estados diferenciados (sin sesión, vacío, error).
- [x] Crear componente/isla `AttachmentOpener.tsx` para abrir el archivo adjunto
      conservado en `IndexedDB` desde _Mis postulaciones_ después de recargar.
- [x] Manejar el caso de archivo faltante en IndexedDB con un error claro, sin
      romper la página.
- [x] Verificar que `/postulaciones` lea el repositorio directamente y no haga
      `fetch` a `/api/*`.

## Fase 2 — Integración y Checklist de Aceptación (Todo el equipo)

- [x] Integrar `ApplyForm.tsx` dentro de `src/pages/ofertas/[id].astro`
      (Integrantes 3 y 4).
- [ ] Verificar **SSR real** con `curl` abriendo directamente `/perfiles`,
      `/perfiles/[id]`, `/ofertas`, `/ofertas/[id]` y `/postulaciones`,
      confirmando que el HTML inicial incluye el contenido principal.
- [ ] Verificar conservación de cambios tras recargar (`F5`) en edición de
      perfil, creación/edición/retiro de ofertas y postulaciones.
- [ ] Verificar flujo completo de adjuntos: validación de tipo/tamaño, cambiar y
      quitar antes de enviar, recargar navegador y abrir archivo desde
      `/postulaciones`.
- [ ] Verificar prevención de postulaciones duplicadas, auto-postulación y
      postulación a ofertas retiradas.
- [ ] Verificar permisos al iniciar/cerrar sesión: solo el dueño edita/retira su
      oferta, solo el usuario autenticado edita su perfil y las rutas protegidas
      redirigen a `/login`.
- [ ] Auditar diseño responsive (móvil, tablet, escritorio), controles
      identificables (`label`/`aria-*`) y navegación completa por teclado.
- [ ] Confirmar que `pnpm format:check`, `pnpm build` y, cuando exista la suite,
      `pnpm test` pasan sin errores en local y en GitHub Actions CI.

## Fase 2.5 — SQLite real (No bloqueante para features)

> **Responsable:** Integrante 1. Se ejecuta después de la Fase 2 y antes de la
> entrega final. El plan detallado está en [`PLAN_SQLITE.md`](./PLAN_SQLITE.md).

**Archivos propios:** `src/lib/server/config.ts`, `src/lib/server/sqlite/`,
`src/lib/server/seed.ts`, `src/lib/server/index.ts`, `scripts/`, `package.json`,
`data/seed.json`, `docs/PLAN_SQLITE.md`.

- [ ] Agregar `tsx` como devDependency y los scripts `db:reset`,
      `db:reset:json`, `db:reset:sqlite` y `db:migrate:sqlite`.
- [ ] Crear `src/lib/server/sqlite/connection.ts` con `DatabaseSync`,
      `foreign_keys`, `busy_timeout`, WAL y apertura de `data/app.db`.
- [ ] Crear `src/lib/server/sqlite/migrations.ts` con el esquema v1 y
      migraciones basadas en `PRAGMA user_version`.
- [ ] Crear `src/lib/server/sqlite/mapper.ts` para mapear filas de `node:sqlite`
      a los tipos de dominio y viceversa.
- [ ] Implementar `SqliteRepository` con todos los métodos de `Repository`:
      perfiles, ofertas, postulaciones y `close()`.
- [ ] Implementar transacciones `BEGIN IMMEDIATE`, rollback ante error y
      traducción de violaciones de unicidad a `ConflictError`.
- [ ] Crear `src/lib/server/sqlite/seed.ts` para insertar `data/seed.json` si la
      base está vacía y para resetearla.
- [ ] Implementar `scripts/db-reset.ts` para JSON y SQLite, con `--store` y
      `--data-dir`.
- [ ] Implementar `scripts/migrate-json-to-sqlite.ts` con `--from`, `--to`,
      `--force` y verificación de conteos.
- [ ] Actualizar el factory `getRepository()` para abrir SQLite cuando
      `DATA_STORE=sqlite`, manteniendo JSON como default.
- [ ] Verificar paridad JSON/SQLite: mismos datos, orden, filtros, errores,
      timestamps y arrays.
- [ ] Ejecutar `PRAGMA integrity_check` y `PRAGMA foreign_key_check` sobre la
      base migrada.
- [ ] Documentar los comandos y el esquema en `PLAN_SQLITE.md`,
      `DATA_CONTRACT.md` y `Readme.md`.
- [ ] Decidir en equipo si SQLite pasa a ser el driver por defecto después de la
      paridad; si no, queda como opción documentada.

## Fase 3 — Tests (No bloqueante, después de las features)

> **Responsable:** Integrante 1 (coordina) o quien el equipo asigne. No bloquea
> el merge de features; sí es parte de la entrega final.

- [x] Configurar `happy-dom`, `@testing-library/preact`, `fake-indexeddb` y
      Astro Container API.
- [ ] Escribir una suite de contrato compartida para `Repository` y correrla
      contra JSON y SQLite. (JSON listo en `tests/repository/json.test.ts`;
      falta SQLite opcional).
- [ ] Escribir tests de paridad JSON/SQLite con el mismo seed.
- [ ] Escribir tests de `db:reset` y de la migración JSON → SQLite. (`db:reset`
      JSON listo en `tests/scripts/db-reset.test.ts`; falta migración SQLite
      opcional).
- [x] Escribir tests de autenticación, contraseñas, sesión, middleware,
      `/api/auth/*` y `/api/session`.
- [ ] Escribir tests de perfiles (validadores, API, isla, SSR).
- [x] Escribir tests de ofertas (filtros, API, formularios, SSR).
- [x] Escribir tests de postulaciones (IndexedDB, `fileValidation`, API, islas,
      SSR).
- [x] Escribir tests de componentes comunes y layout.
- [ ] Medir cobertura y cerrar huecos de los flujos principales.
- [ ] Confirmar `pnpm test` y CI en verde.

## Fase Opcional — Mejoras futuras (Sin integrante fijo)

> Tareas opcionales fuera de los 15 requisitos obligatorios. Solo tomar una vez
> cerradas la Fase 2 y la Fase 2.5. Anotar responsable al tomar la tarea.

- [ ] **Feed de publicaciones**: mostrar publicaciones de conexiones y empresas
      seguidas en el inicio (_Responsable: Por asignar_).
- [ ] **Conexiones entre usuarios**: buscar usuarios y enviar/aceptar conexiones
      (_Responsable: Por asignar_).
- [ ] **Seguimiento de empresas**: páginas de empresa y acción de seguir/dejar
      de seguir (_Responsable: Por asignar_).
- [ ] **Publicaciones en perfil**: crear y listar publicaciones propias en la
      pestaña de perfil (_Responsable: Por asignar_).
- [ ] **Mensajería entre usuarios**: bandeja de entrada y envío/recepción de
      mensajes simulados (_Responsable: Por asignar_).

## Definition of Done

Una tarea se considera terminada cuando:

- [ ] Está implementada en una rama y mergeada a `main` con Pull Request.
- [ ] `pnpm format:check` y `pnpm build` pasan.
- [ ] La ruta funciona al abrirse directamente y al recargar (SSR).
- [ ] La información principal de perfiles y ofertas se ve sin JavaScript.
- [ ] El HTML es semántico, con labels, `aria-*`, foco visible y navegación por
      teclado.
- [ ] El diseño responde a 360, 768 y 1280 px.
- [ ] Los estados de carga, vacío, éxito y error están implementados cuando
      aplican.
- [ ] La validación existe en cliente y servidor, con errores junto al campo.
- [ ] Si la tarea toca persistencia, `DATA_STORE=json` y `DATA_STORE=sqlite`
      devuelven el mismo resultado (cuando SQLite esté implementado).
- [ ] No se usó `git commit --no-verify`.
- [ ] El PR fue revisado por al menos otro integrante.
- [ ] El checkbox de la tarea quedó marcado en este TODO.
- [ ] Los tests se completan en la Fase 3; no bloquean el cierre de features,
      pero sí la entrega final.

## Notas de coordinación

- El Integrante 1 es la ruta crítica: si la base se atrasa, avisar al equipo el
  mismo día.
- La validación de reglas vive en `src/lib/shared/validation.ts` (I1). Los
  `*Validation.ts` de cada carril solo adaptan mensajes/estado del formulario;
  no duplican reglas.
- No cambiar los tipos ni el contrato sin actualizar `DATA_CONTRACT.md` y
  avisar.
- Las páginas SSR leen el repositorio; no hacen `fetch` a `/api/*`.
- Los adjuntos viven en IndexedDB; el servidor solo guarda metadata.
- La implementación real de SQLite se planifica en `PLAN_SQLITE.md`; el default
  sigue siendo JSON hasta verificar la paridad.
- El seed es la única fuente de datos demo para JSON y SQLite; incluye
  credenciales de demostración con contraseña pública (`Demo1234!`) y no debe
  contener datos personales sensibles.
