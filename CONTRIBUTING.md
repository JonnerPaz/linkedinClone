# Guía de Contribución

Gracias por contribuir a **ConectaPanas (LinkedIn Clone)**. Esta guía reúne las
reglas de entorno, arquitectura, estilo, pruebas y Pull Requests que seguimos en
el repositorio para mantener calidad y consistencia entre todo el equipo.

---

## 1. Requisitos previos y configuración local

- **Node.js:** `>= 22.23.4` (en CI se utiliza Node 26).
- **Gestor de paquetes:** **solo `pnpm`** (`pnpm@11.18.0`). No utilices `npm` ni
  `yarn` ni generes otros lockfiles.

```bash
# Clonar e instalar dependencias (activa automáticamente los hooks de Husky)
pnpm install

# Iniciar el servidor de desarrollo SSR
pnpm dev

# Reiniciar la base de datos local desde data/seed.json si hace falta
pnpm db:reset
```

### Cuentas de demostración

El seed inicial (`data/seed.json`) incluye cuatro cuentas con la contraseña
`Demo1234!`:

- `ana@conectapanas.dev`
- `luis@conectapanas.dev`
- `maria@conectapanas.dev`
- `carlos@conectapanas.dev`

> Nunca commitees `data/db.json`, `data/app.db`, `data/app.db-wal`,
> `data/app.db-shm` ni datos personales o credenciales reales.

---

## 2. Documentación clave antes de empezar

Antes de modificar tipos, endpoints o flujos principales, revisa:

- [`Readme.md`](./Readme.md): visión general, stack y restricciones.
- [`docs/DATA_CONTRACT.md`](./docs/DATA_CONTRACT.md): fuente de verdad para
  tipos, repositorio, APIs, códigos de error y reglas de validación.
- [`docs/EXPLICACION_PROYECTO.md`](./docs/EXPLICACION_PROYECTO.md): arquitectura
  SSR, componentes y flujos de extremo a extremo.
- [`docs/TODO.md`](./docs/TODO.md): reparto de tareas y Definition of Done.
- [`docs/PLAN_SQLITE.md`](./docs/PLAN_SQLITE.md): plan opcional de persistencia
  SQLite.

---

## 3. Flujo de trabajo con Git y Pull Requests

1. Actualiza tu rama `main` local antes de empezar:
   ```bash
   git checkout main
   git pull origin main
   ```
2. Crea una rama descriptiva por tarea o módulo:
   - `feat/<modulo-o-feature>` (ej. `feat/offers-ssr`)
   - `fix/<problema>` (ej. `fix/session-cookie-clear`)
   - `test/<alcance>` (ej. `test/repository-contract`)
   - `docs/<tema>` (ej. `docs/contributing-guide`)
   - `refactor/<alcance>`
3. Haz **commits pequeños, lógicos y atómicos** (cada commit debe representar un
   cambio coherente y dejar el proyecto compilando y pasando los tests).
4. Abre un Pull Request hacia `main` describiendo:
   - Qué problema resuelve o qué funcionalidad agrega.
   - Cómo se verificó (tests, SSR, responsive/accesibilidad).
   - Capturas o ejemplos si modifica la interfaz.
5. Todo PR debe pasar **GitHub Actions CI** (`format:check`, `test`, `build` y
   `commitlint`) y contar con revisión de al menos otro integrante antes del
   merge.

---

## 4. Convención de commits, hooks y releases

### Conventional Commits

Todos los mensajes de commit son validados por `commitlint`
(`@commitlint/config-conventional`) con el formato:

```text
tipo(alcance opcional): descripción en minúsculas y sin punto final
```

Tipos habituales:

| Tipo                              | Uso                                         | Impacto en `semantic-release` |
| :-------------------------------- | :------------------------------------------ | :---------------------------- |
| `feat`                            | Nueva funcionalidad visible para el usuario | `MINOR` (`X.Y+1.0`)           |
| `fix`                             | Corrección de un error                      | `PATCH` (`X.Y.Z+1`)           |
| `feat!:` / `BREAKING CHANGE:`     | Cambio incompatible hacia atrás             | `MAJOR` (`X+1.0.0`)           |
| `docs`                            | Solo documentación                          | Sin release                   |
| `style`                           | Formato o espacios sin cambios de lógica    | Sin release                   |
| `refactor`                        | Mejora interna sin cambiar comportamiento   | Sin release                   |
| `test`                            | Creación o actualización de pruebas         | Sin release                   |
| `chore` / `ci` / `build` / `perf` | Mantenimiento, CI, build o rendimiento      | Según configuración           |

Puedes usar el asistente interactivo para redactar commits válidos:

```bash
pnpm commit
```

### Hooks locales de Husky (obligatorios)

- **`pre-commit`**: ejecuta `lint-staged` (`prettier --check`) y `pnpm test`.
- **`commit-msg`**: ejecuta `commitlint` sobre el mensaje del commit.

> **Regla estricta:** queda **prohibido** usar `git commit --no-verify` (o `-n`)
> para saltarse los hooks locales.

---

## 5. Estándares de arquitectura y código

### Renderizado en servidor (SSR) e islas

- El proyecto usa Astro con `output: 'server'` (`@astrojs/node`).
- **Las páginas SSR (`src/pages/*.astro`) deben leer `getRepository()`
  directamente en el servidor**; no hagas `fetch('/api/*')` desde páginas SSR.
- Usa **componentes `.astro` (0 JS)** para todo lo que sea presentación. Reserva
  las **islas Preact (`.tsx`)** únicamente para controles interactivos
  (formularios, menú de usuario, retiro de ofertas, adjuntos).
- Los endpoints BFF (`src/pages/api/*`) deben devolver siempre el formato del
  contrato (`{ data }` o `{ error: { code, message, fieldErrors? } }`) usando
  los helpers de `src/lib/server/http.ts`.

### Contrato de datos, validación y adjuntos

- No cambies tipos ni contratos de API sin actualizar primero
  [`docs/DATA_CONTRACT.md`](./docs/DATA_CONTRACT.md) y avisar al equipo.
- Las reglas de validación viven centralizadas en `src/lib/shared/validation.ts`
  y `src/lib/shared/authValidation.ts`. Los validadores de cliente
  (`src/lib/client/*Validation.ts`) solo adaptan estado y mensajes del
  formulario; no duplican reglas.
- Los archivos binarios adjuntos se guardan únicamente en **`IndexedDB`**
  (`src/lib/client/indexeddb.ts`); el servidor solo almacena su metadata
  (`AttachmentMeta`).

### Estilo y formateo

El repositorio usa **Prettier** con `prettier-plugin-astro` y
`prettier-plugin-tailwindcss` (80 columnas, comillas simples, 2 espacios, LF):

```bash
pnpm format        # Formatea todo el repositorio
pnpm format:check  # Verifica el formato (igual que CI)
```

---

## 6. Accesibilidad y diseño adaptable

Todo componente o página nueva debe cumplir:

- **HTML5 semántico:** landmarks claros (`<header>`, `<nav>`, `<main>`,
  `<article>`, `<aside>`, `<footer>`) y jerarquía ordenada de encabezados.
- **Formularios accesibles:** cada control con `<label>` asociado, errores junto
  al campo (`FieldError`, `aria-invalid`, `aria-describedby`) y foco al primer
  error al enviar.
- **Navegación por teclado:** operable con `Tab`, `Shift+Tab`, `Enter` y
  `Escape`, con `:focus-visible` claro y respeto por `prefers-reduced-motion`.
- **Estados diferenciados:** contempla carga (`LoadingState`), vacío
  (`EmptyState`), éxito y error (`Alert`).
- **Diseño responsive:** sin desbordamientos horizontales en `360 px`, `768 px`
  y `1280 px`.

---

## 7. Pruebas y verificación

Todos los componentes, utilidades y endpoints deben contar con pruebas en
`tests/` usando **Vitest**, `happy-dom`, `@testing-library/preact` y Astro
Container API. Los PRs con componentes sin pruebas serán rechazados.

### Scripts disponibles

```bash
pnpm test           # Ejecuta toda la suite una vez
pnpm test:watch     # Modo observador durante desarrollo
pnpm test:coverage  # Genera reporte de cobertura
pnpm build          # Verifica el build SSR completo
```

### Checklist antes de abrir tu Pull Request

- [ ] `pnpm format:check` pasa sin errores.
- [ ] `pnpm test` pasa con todos los tests en verde y cubre los cambios nuevos.
- [ ] `pnpm build` compila sin errores ni advertencias críticas de TypeScript.
- [ ] Las rutas SSR nuevas o modificadas devuelven el contenido principal al
      abrirse directamente (verificable con `curl` o recargando con `F5`).
- [ ] Los cambios cumplen accesibilidad por teclado y diseño adaptable
      (`360 / 768 / 1280 px`).
- [ ] Si completaste tareas listadas en [`docs/TODO.md`](./docs/TODO.md),
      marcaste sus checkboxes correspondientes.
- [ ] Todos los commits siguen Conventional Commits sin usar `--no-verify`.
