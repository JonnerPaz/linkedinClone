# Linkedin Clone

El propósito de este proyecto es crear un clon de LinkedIn enfocado en el
frontend utilizando un framework con SSR (Server-Side Rendering). Este proyecto
servirá como plataforma de aprendizaje para comprender cómo funcionan las
aplicaciones web modernas y cómo implementar flujos profesionales y de empleo
con renderizado real en servidor.

## Documentación

- [`docs/TODO.md`](./docs/TODO.md): reparto de tareas, ruta crítica y Definition
  of Done.
- [`docs/DATA_CONTRACT.md`](./docs/DATA_CONTRACT.md): tipos, APIs, repositorio,
  errores y validación.
- [`docs/PLAN_SQLITE.md`](./docs/PLAN_SQLITE.md): implementación real de SQLite,
  esquema, migraciones y paridad con JSON.

## Características principales

- **Registro e inicio de sesión con email y contraseña**: Cuentas demo con
  credenciales conocidas y sesiones opacas del lado del servidor que adaptan las
  vistas y acciones disponibles según la sesión actual.
- **Perfiles profesionales**: Visualización pública del perfil (nombre, foto,
  presentación, experiencia, formación y habilidades) y edición de los datos del
  usuario activo, reflejando los cambios al consultar su perfil.
- **Ofertas de empleo y filtros**: Listado de oportunidades (título, empresa o
  responsable, ubicación, modalidad y descripción resumida) con búsqueda por
  texto y filtros por ubicación o modalidad, además de vista de detalle.
- **Publicación y gestión de ofertas**: Cualquier usuario activo puede crear,
  editar y retirar sus propias ofertas (evitando una separación rígida de roles,
  aunque con perfiles demo de candidato y reclutador).
- **Postulación con archivos adjuntos**: Envío de candidaturas asociadas al
  usuario activo y a la oferta (impidiendo postularse a ofertas propias o enviar
  duplicados), con mensaje de presentación y archivo adjunto (agregar, cambiar,
  quitar, validar tipo/tamaño, conservar y abrir después).
- **Mis postulaciones**: Ruta para consultar candidaturas realizadas, estado de
  confirmación y acceso posterior al archivo adjunto desde el navegador.
- **Navegación SSR, validación y accesibilidad**: Rutas directas en servidor
  (`/perfiles/[id]`, `/ofertas/[id]`, `/ofertas`, `/postulaciones`), validación
  por campo, estados diferenciados (carga, vacío, éxito y error), diseño
  adaptable y navegación por teclado.

### Cuentas demo

El seed incluye cuatro cuentas con la contraseña `Demo1234!`:

- `ana@conectapanas.dev`
- `luis@conectapanas.dev`
- `maria@conectapanas.dev`
- `carlos@conectapanas.dev`

## Herramientas y Tecnologías

- **Framework**: Astro con SSR real (opción de `output: 'server'` y
  `@astrojs/node`), generando el HTML en cada solicitud en las rutas públicas y
  de detalle.
- **Librería de islas**: Preact, utilizado únicamente en islas interactivas
  puntuales (formularios de autenticación y perfil, menú de cuenta y manejo de
  adjuntos).
- **Lenguaje de programación**: TypeScript.
- **Estilos**: Tailwind CSS.
- **Calidad y equipo**: Prettier (con plugins para Astro y Tailwind),
  EditorConfig, Husky, `lint-staged`, Commitlint, `czg`, GitHub Actions y
  `semantic-release`.

## Arquitectura conceptual (SSR y Persistencia)

Para cumplir con el renderizado en servidor al abrir rutas directas y, conservar
cambios y archivos adjuntos al recargar en el mismo navegador sin un backend
externo separado, el flujo funciona en tres capas:

1. **Astro BFF (`src/pages/api/*`) y almacenamiento ligero en servidor**: El
   servidor de Astro expone endpoints internos que leen y actualizan un store
   ligero en servidor (JSON por defecto o SQLite, intercambiables con
   `DATA_STORE`) para perfiles, ofertas y metadatos de postulaciones. Así, al
   recargar o abrir directamente `/perfiles/[id]` o `/ofertas/[id]`, el servidor
   ya conoce los cambios y entrega el HTML actualizado desde la primera
   respuesta.
2. **Autenticación y sesión con cookies (`Astro.cookies`)**: Las contraseñas se
   validan contra hashes `scrypt` y se emite un token de sesión opaco que se
   guarda en una cookie HTTP (`sessionToken`). El servidor almacena solo el hash
   SHA-256 del token y resuelve el usuario antes de renderizar la página, así
   muestra directamente las acciones permitidas sin parpadeos de hidratación.
3. **Archivos adjuntos en `IndexedDB` (navegador)**: El servidor de Astro no lee
   `IndexedDB`, pero tampoco lo necesita: al adjuntar un CV, el archivo binario
   (`File`/`Blob`) se guarda en `IndexedDB` del navegador bajo un ID único
   (evitando el límite de `localStorage` y que un `ObjectURL` caduque al
   recargar). Al servidor solo se envían los metadatos (ID, nombre, tamaño y
   tipo) para renderizar la postulación en SSR; cuando el usuario abre el
   archivo desde _Mis postulaciones_, el navegador recupera el `Blob` desde
   `IndexedDB` y lo abre bajo demanda.

## Estructura ideal del proyecto (sujeta a cambios)

```text
.
├── .github/workflows/        # CI (formato, tests, commitlint) y release
├── .husky/                   # Hooks de Git (pre-commit y commit-msg)
├── .vscode/                  # Ajustes y extensiones recomendadas de VS Code
├── data/                     # seed.json versionado; db.json/app.db locales
├── docs/                     # TODO, contrato de datos y plan de SQLite
├── public/                   # Recursos estáticos y archivos de demo
├── scripts/                  # db-reset.ts y migrate-json-to-sqlite.ts
├── src/
│   ├── components/
│   │   ├── common/           # UI base Astro (Header, Alert, EmptyState)
│   │   ├── islands/          # Islas Preact (LoginForm, UserMenu, FilePicker)
│   │   ├── offers/           # Tarjetas, filtros y formularios de ofertas
│   │   └── profiles/         # Secciones de perfil y edición
│   ├── layouts/
│   │   └── BaseLayout.astro  # Layout base accesible y adaptable
│   ├── lib/
│   │   ├── client/           # Helpers de navegador (indexeddb, validadores)
│   │   ├── server/           # Repositorios JSON/SQLite, sesión y seed
│   │   ├── shared/           # Validación y búsqueda compartidas
│   │   └── types/            # Tipos TypeScript compartidos
│   ├── pages/
│   │   ├── api/              # Endpoints BFF (session, profiles, offers...)
│   │   ├── ofertas/          # index.astro, nueva.astro, [id].astro...
│   │   ├── perfiles/         # index.astro, [id].astro, editar.astro
│   │   ├── postulaciones.astro
│   │   └── index.astro
│   └── styles/
│       └── global.css        # Configuración y utilidades de Tailwind CSS
├── tests/                    # Pruebas unitarias y de integración/SSR
├── .editorconfig             # Reglas básicas de editor entre sistemas
├── .gitignore                # Archivos ignorados por Git
├── .prettierignore           # Exclusiones de formateo
├── .prettierrc               # Reglas de formato (80 cols, Astro, Tailwind)
├── .releaserc.json           # Configuración automática de semantic-release
├── astro.config.mjs          # SSR (`output: 'server'`), Node y Preact
├── commitlint.config.mjs     # Validación de Conventional Commits
├── package.json              # Scripts y dependencias gestionadas con pnpm
├── pnpm-workspace.yaml       # Configuración de builds permitidos en pnpm
├── tsconfig.json             # Configuración estricta de TypeScript
└── vitest.config.ts          # Configuración de pruebas unitarias e integración
```

## Flujo de trabajo, SemVer y CI/CD

### Scripts y hooks locales

- `pnpm format`: Formatea los archivos del repositorio con Prettier.
- `pnpm format:check`: Verifica que todos los archivos cumplan el formato.
- `pnpm test`: Ejecuta la suite de pruebas en una sola pasada (`vitest run`).
- `pnpm test:watch`: Ejecuta Vitest en modo observador durante el desarrollo.
- `pnpm db:reset`: Reinicia la base del driver activo (`DATA_STORE`).
- `pnpm db:reset:json` / `pnpm db:reset:sqlite`: Reinicia el driver indicado.
- `pnpm db:migrate:sqlite`: Migra `data/db.json` a `data/app.db` y verifica los
  conteos.
- `pnpm commit`: Abre el asistente interactivo de `czg` para crear commits
  válidos sin memorizar la sintaxis.
- **Hook `pre-commit` (Husky)**: Ejecuta `lint-staged` (`prettier --check`) y
  `pnpm test` antes de confirmar cada commit.
- **Hook `commit-msg` (Husky)**: Ejecuta `commitlint` para rechazar mensajes que
  no sigan Conventional Commits.

### Versionado semántico (SemVer) y `semantic-release`

El proyecto sigue **SemVer** (`MAJOR.MINOR.PATCH`) y automatiza por completo las
versiones con **`semantic-release`** sin necesidad de aprobar Release PRs:

- **`PATCH` (`X.Y.Z+1`)**: Correcciones de errores (`fix:`) que no rompen
  funcionalidad.
- **`MINOR` (`X.Y+1.0`)**: Nuevas características (`feat:`) compatibles hacia
  atrás.
- **`MAJOR` (`X+1.0.0`)**: Cambios incompatibles (`feat!:` o `BREAKING CHANGE:`
  en el cuerpo del commit).

Cada `push` o merge a `main` ejecuta `.github/workflows/release.yml`: verifica
formato y pruebas, analiza los commits nuevos desde el último tag y, si aplica,
actualiza `package.json`, genera/actualiza `CHANGELOG.md`, crea el tag `vX.Y.Z`
y publica el Release en GitHub de forma automática. (Nota: si no existe un tag
previo `v0.1.0`, la primera release automática inicia en `1.0.0`).

### Conventional Commits

Todos los commits deben seguir el formato `tipo(alcance opcional): descripción`
en minúsculas y sin punto final. Tipos permitidos:

- `feat`: Nueva funcionalidad para el usuario (ej. `feat(offers): add filters`).
- `fix`: Corrección de un error (ej. `fix(session): clear cookie on logout`).
- `docs`: Cambios en documentación (ej. `docs: update readme`).
- `style`: Formato o espacios sin cambios de lógica.
- `refactor`: Mejora interna de código sin nuevas funciones ni fixes.
- `test`: Creación o actualización de pruebas.
- `chore`: Tareas de mantenimiento, dependencias o configuración.
- `ci`: Cambios en flujos de GitHub Actions o scripts de CI.
- `build`: Cambios en el sistema de compilación o empaquetado.
- `perf`: Mejoras de rendimiento.

## Alcance del proyecto

El proyecto se centra **principalmente en el frontend con SSR**, utilizando
datos de demostración y priorizando la calidad de las vistas SSR, validación de
formularios, estados de interfaz y accesibilidad sobre la complejidad de
infraestructura.

## Restricciones

- Este proyecto utilizará **SÓLO** PNPM para la gestión de dependencias.
- Queda **estrictamente prohibido** usar `git commit --no-verify` (o `-n`) para
  saltarse los hooks de formato, pruebas o validación de commits. Además, el
  workflow de CI en GitHub Actions valida formato, tests y mensajes en cada Pull
  Request hacia `main`, bloqueando cualquier cambio que incumpla estas reglas.
- Absolutamente **TODOS** los componentes deben ser accesibles y adaptables,
  siguiendo buenas prácticas de HTML semántico, ARIA y navegación por teclado.
- Todos los componentes deben ser **testables** y contar con pruebas unitarias
  que cubran los flujos principales de la aplicación. Si se detecta un
  componente sin pruebas, el Pull Request será rechazado. Para este proyecto, he
  decidido utilizar Vitest como framework de pruebas.

### Mejoras futuras (Opcionales)

Si se completan los objetivos principales y queda tiempo al final, se pueden
añadir de forma opcional las siguientes características:

- Feed de publicaciones de conexiones y empresas seguidas.
- Capacidad de conectar con otros usuarios y seguir empresas.
- Sección de publicaciones propias dentro del perfil.
- Mensajería entre usuarios.
