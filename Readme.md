# Linkedin Clone

El propósito de este proyecto es crear un clon de LinkedIn enfocado en el
frontend utilizando un framework con SSR (Server-Side Rendering). Este proyecto
servirá como plataforma de aprendizaje para comprender cómo funcionan las
aplicaciones web modernas y cómo implementar flujos profesionales y de empleo
con renderizado real en servidor.

## Características principales

- **Inicio y cierre de sesión simulados**: Selector de usuario activo (sin
  credenciales reales) que adapta las vistas y acciones disponibles según la
  sesión actual.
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

## Herramientas y Tecnologías

- **Framework**: Astro con SSR real (opción de `output: 'server'` y
  `@astrojs/node`), generando el HTML en cada solicitud en las rutas públicas y
  de detalle.
- **Librería de islas**: Preact, utilizado únicamente en islas interactivas
  puntuales (formularios, selector de sesión y manejo de adjuntos).
- **Lenguaje de programación**: TypeScript.
- **Estilos**: Tailwind CSS.
- **Calidad y equipo**: Prettier (con plugins para Astro y Tailwind),
  EditorConfig, Husky y `lint-staged`.

## Arquitectura conceptual (SSR y Persistencia)

Para cumplir con el renderizado en servidor al abrir rutas directas y, conservar
cambios y archivos adjuntos al recargar en el mismo navegador sin un backend
externo separado, el flujo funciona en tres capas:

1. **Astro BFF (`src/pages/api/*`) y almacenamiento ligero en servidor**: El
   servidor de Astro expone endpoints internos que leen y actualizan un store
   ligero en servidor (JSON o SQLite, por definir) para perfiles, ofertas y
   metadatos de postulaciones. Así, al recargar o abrir directamente
   `/perfiles/[id]` o `/ofertas/[id]`, el servidor ya conoce los cambios y
   entrega el HTML actualizado desde la primera respuesta.
2. **Sesión simulada mediante cookies (`Astro.cookies`)**: El identificador del
   usuario activo se guarda en una cookie HTTP. De esta forma, el servidor sabe
   quién está conectado antes de renderizar la página y muestra directamente las
   acciones permitidas sin parpadeos de hidratación.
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
├── .husky/                   # Hooks de Git (formato y tests)
├── .vscode/                  # Ajustes y extensiones recomendadas de VS Code
├── public/                   # Recursos estáticos y archivos de demo
├── src/
│   ├── components/
│   │   ├── common/           # UI base Astro (Header, Alert, EmptyState)
│   │   ├── islands/          # Islas Preact (SessionSwitcher, FilePicker)
│   │   ├── offers/           # Tarjetas, filtros y formularios de ofertas
│   │   └── profiles/         # Secciones de perfil y edición
│   ├── layouts/
│   │   └── BaseLayout.astro  # Layout base accesible y adaptable
│   ├── lib/
│   │   ├── client/           # Helpers de navegador (indexeddb, validadores)
│   │   ├── server/           # Store servidor, cookies de sesión y consultas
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
├── astro.config.mjs          # SSR (`output: 'server'`), Node y Preact
├── package.json              # Scripts y dependencias gestionadas con pnpm
└── tsconfig.json             # Configuración estricta de TypeScript
```

## Flujo de trabajo y calidad

- `pnpm format`: Formatea los archivos del repositorio con Prettier.
- `pnpm format:check`: Verifica que todos los archivos cumplan el formato.
- `pnpm test`: Ejecuta la suite de pruebas (`node --test` por defecto, listo
  para sustituirse o ampliarse con Vitest o Playwright).
- **Hook `pre-commit` (Husky)**: Ejecuta `lint-staged` (`prettier --check`) y
  `pnpm test` antes de confirmar cada commit.

## Alcance del proyecto

El proyecto se centra **principalmente en el frontend con SSR**, utilizando
datos de demostración y priorizando la calidad de las vistas SSR, validación de
formularios, estados de interfaz y accesibilidad sobre la complejidad de
infraestructura.

## Restricciones

- Este proyecto utilizará **SÓLO** PNPM para la gestión de dependencias.

### Mejoras futuras (Opcionales)

Si se completan los objetivos principales y queda tiempo al final, se pueden
añadir de forma opcional las siguientes características:

- Feed de publicaciones de conexiones y empresas seguidas.
- Capacidad de conectar con otros usuarios y seguir empresas.
- Sección de publicaciones propias dentro del perfil.
- Mensajería entre usuarios.
