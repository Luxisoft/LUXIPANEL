# ARCHITECTURE — LUXIPANEL / frontend

> Infra global y contratos: `/var/www/LP-LICENSE-SERVER/INFRA_LUXIPANEL.md`.
> Este doc cubre solo la **arquitectura modular** de este frontend.

## Rol

UI del panel. **Astro SSR** (`@astrojs/node` standalone) + React (islas) +
Tailwind v4. Proceso pm2 `luxipanel-frontend` en `:4321`. Proxea `/api/*` →
`BACKEND_URL` (`http://127.0.0.1:8080`).

## Estructura

```
src/
├── middleware.ts        # gate SSR de auth/setup
├── pages/
│   ├── api/[...path].ts  # proxy universal → BACKEND_URL
│   ├── panel/<feature>/  # una carpeta por módulo del panel
│   ├── sso/  entry/  error/  index.astro  login.astro
├── layouts/             # layouts SSR
├── components/          # ui/ · layout/ · auth/ · panel-files/ · floating-terminal/
├── lib/                 # api-client, auth, i18n, theme, branding
├── config/tables/       # config declarativa de tablas
├── scripts/extracted/   # JS extraído del SSR (bundeado en build)
└── styles/extracted/
```

## Piezas clave

- **`src/middleware.ts`** — gate SSR. `/api/*` y assets pasan. Resto:
  `needsSetup()` consulta `/api/setup/status` (timeout 2.5s). **Default seguro
  si el backend no responde: redirigir a `/setup`**. `/panel/*` requiere
  sesión (`getSession`) → si no, `/login`. Usuario en `context.locals.user`.
- **`src/pages/api/[...path].ts`** — proxy único a `BACKEND_URL` (leído en
  **runtime**, no `import.meta.env`). Quita headers hop-by-hop, body como
  `ArrayBuffer` (JSON/multipart/octet-stream), `503 Backend unavailable` si
  el upstream falla. **Los WS (terminal/monitor) NO pasan por aquí**: Nginx
  los lleva directo a `:8080`.
- **`pages/panel/index.astro`** — la página de INICIO (`/` público == `/panel`)
  ES el módulo **Agentes IA**: monta `AssistantView` (mismo `AssistantPanel`
  que el drawer flotante). El antiguo Tablero (KPIs/widgets/atajos,
  `dashboard-v2.js`, namespace i18n `dashboard`) se eliminó el 2026-08-25;
  `pages/panel/assistant/index.astro` redirige a `/`. `lib/panel-routes.ts`
  `pathIsAssistantView` incluye `/` para que el asistente flotante se oculte en la
  home. La consola no tiene botón flotante global: se abre desde el chat o el menú
  de módulos, y sus botones flotantes propios solo existen dentro de Terminal.
- **`pages/panel/assistant/market.astro`** — entrada directa al Market. El
  middleware conserva la normalización `/panel/assistant/market` →
  `/assistant/market`, exige sesión y permiso `panel.assistant`, y reescribe
  internamente a la página Astro. Reutiliza el `AssistantView` persistente del
  layout. La vista escucha `astro:page-load`, `popstate` y
  `lxp:internal-modules:route-changed` (apertura/cierre de módulos sin swap);
  las acciones Market / volver usan `astro:transitions/client`, conservando
  chat, borrador y proyecto.
  El drawer mantiene su navegación local. No se monta otra instancia del catálogo.
  El montaje del asistente depende de `hasView(user, "panel.assistant")`,
  separado de la visibilidad del menú. La home admite ese permiso además del
  legado `panel.dashboard`, evitando el bucle `/assistant` → `/` al volver
  desde Market con permiso de asistente únicamente. Sesión y permisos de las
  operaciones siguen validándose por los mecanismos existentes.
- **`pages/panel/<feature>/`** — una carpeta por módulo del backend:
  `files`, `terminal`, `dns`, `ssl`, `mail`, `firewall`, `backups`, `cron`,
  `monitor`, `clamav`, `hosting`, `webhooks`, `users`, `assistant`,
  `modules`, `repository-store`, `preferences`, `settings`,
  `docs`. Espejo de los módulos de `LUXIPANEL/backend`.
- **`components/`** — `ui/` (design system), `layout/`, `auth/`,
  `panel-files/` (explorador, Monaco), `floating-terminal/` (terminal flotante).
- **`lib/`** — `api-client.ts`, `auth.ts`/`confirm.ts`, `i18n`+`locales.ts`,
  `theme.ts`, `layout-branding.ts`/`layout-context.ts`,
  `panel-files-monaco.ts`, `embedded-source.ts`.

## Modelo actual: panel autohospedado y cuenta separada

Firewall conserva Auditoría, Reglas UFW y Fail2ban montados bajo su controlador,
pero muestra solo la pestaña seleccionada. La navegación lateral activa esas
pestañas, conservando permisos y preferencias por usuario y target. Las reglas
y los bloqueos se paginan de diez en diez; Fail2ban agrupa las IP de la página
por jail sin truncarlas. El topbar refleja el estado UFW y las acciones de la
pestaña activa, manteniendo los controles originales dentro de su scope. Sus
acciones usan una fila de ancho completo que se adapta sin scroll horizontal.

El frontend sirve el login y workspace del panel instalado. El backend autentica Linux y ejecuta operaciones locales o SSH directo. No configurar MANAGED_BY_LICENSE_SERVER ni un bridge central de LP. El control API KEY vincula servicios de cuenta mediante una clave con nombre; las funciones protegidas pueden exigir validación online. App móvil consume APIs directas; Desktop abre esta interfaz web en una vista aislada.

## Accesos del asistente y de usuarios: 10 por página

`AccessTab` separa «Últimas invocaciones» y «Aprobación automática» en pestañas y
solo carga la que está abierta. Las invocaciones piden páginas de 10 a
`GET /api/ai/audit` (`limit`, `offset`, `provider`); la respuesta incluye `total`
y `providers`, así que los filtros no dependen de la página visible. La página
anterior se conserva hasta recibir la nueva y las respuestas atrasadas se
descartan. La aprobación automática llega completa con la configuración y se
pagina en pantalla. Usuarios → Configuración → Accesos usa el mismo tamaño de
página sobre los datos ya cargados, necesarios para el resumen y el CSV.

## Drawers de módulos: tablas y navegación

Todas las vistas del registro y sus componentes internos omiten títulos de presentación que repiten el módulo o la
pestaña seleccionada, junto con sus subtítulos genéricos. El nombre accesible se
mantiene en `ModuleShell`; controles, avisos, instrucciones operativas y títulos
de tarjetas que distinguen funciones se conservan. Los contenedores sin título
no reservan una fila vacía cuando sus acciones pasan al topbar. Esto incluye
cabeceras h3/h4 y textos introductorios anidados en las pestañas; las etiquetas
interactivas y el contenido funcional mantienen su significado.


`ModuleShell`, compartido por `InternalModuleHost` y la revisión visual, da a todos
los drawers de módulo el mismo esqueleto, en cualquier tamaño:

- **Barra superior** (56 px): icono y título de la pestaña activa, y cerrar.
- **Menú izquierdo** (`lxp-drawer-nav`): pestañas del módulo y, al final, su
  configuración. En tablet y móvil (≤1024 px) no ocupa columna: `DrawerNav`
  convierte ese mismo `<nav>` en un desplegable que abre un botón flotante abajo a
  la derecha, sin duplicar entradas. Sin al menos dos opciones no hay botón.
- **Cabecera del contenido**: búsqueda y filtros a la izquierda, acciones, estado y
  herramientas a la derecha. Sin controles no ocupa espacio; lo que no cabe pasa al
  desplegable de cada grupo.

Los controles llegan por los mismos slots `data-module-header-*-slot`: las pestañas
y acciones son proxies del nodo original y los campos nativos se trasladan y se
restauran al ocultar el módulo. `module-icons.ts` da icono a las pestañas que no lo
traen. Los slots con `display:contents` no reciben indicador Rubber propio.
Archivos y Terminal conservan su diseño propio: en escritorio (>1024 px) no llevan
menú izquierdo ni barra de título, y una sola barra reúne sus carpetas o sesiones,
Configuración y cerrar. En tablet y móvil usan la barra y el botón flotante comunes.
El cambio es solo CSS, sin remontar el módulo, y su interior no se normaliza. La bandeja y
redactar no llevan menú: sus carpetas ya lo son, o son una sola tarea.
Los drawers de configuración usan también `DrawerNav`, y `useDrawerSection`
pone en su barra el nombre y el icono de la sección activa.

En tablet y móvil (≤1024 px) las cajas decorativas pierden borde y relleno y las
secciones se separan con una línea (`data-module-divided`, y las reglas generales de
`modal-drawer.css` para diálogos). Conservan su caja los avisos, tarjetas
seleccionables, zonas de soltar, código y tablas; `data-keep-box` la fuerza. Dentro
de un drawer las columnas dependen del contenedor (`@xl:`), no de la pantalla.
Revisión: `node scripts/qa-drawer-frame.mjs` (módulos) y
`node scripts/qa-react-drawers.mjs` (asistente y chat), por módulos y nunca junto a
una compilación.

`DataTable.toolbarTargets` mantiene los destinos separados y el toolbar legado.
Los controles nativos conservan su propiedad de scope y se restauran al ocultar
el módulo.

Los drawers mantienen las suscripciones de datos en vivo sin mostrar la fila
genérica «Actualizado · hora / Actualizar» de `watchModuleData`.


`ModuleDataTable` comparte filtros y herramientas de la tabla visible con el topbar.
El modo `DataTable.layout="fill"` mantiene la cabecera y paginación visibles y da
scroll propio a las filas. `module-table-layout` marca únicamente los ancestros
de la tabla activa para quitar rellenos; los formularios y diálogos conservan su
espaciado. Los slots de estado, tabla y controles nativos son independientes.

`ModuleSection` conserva montadas las secciones y alterna su visibilidad desde
`ModuleFrame`: Respaldos, Expo y Monitor utilizan pestañas, y Recibir en Webhooks
separa endpoints de receptores. El menú derecho ofrece submenús solo para rutas
que abren drawers independientes; el catálogo de `workspaceView` sigue disponible.

Las acciones de fila se abren con `contextmenu` (clic derecho o Shift+F10), sin
columna `_actions`. `lib/context-menu` comparte posicionamiento y popover con
Files. `DataTable` conserva `ROW_ACTION`, permisos y filtros por fila; cierra el
menú al cambiar datos, orden, página o visibilidad. Las tablas nativas conservan
sus botones originales conectados al controlador mediante
`native-row-context-menu`; el menú se monta dentro del diálogo propietario.
Verificación: `node scripts/qa-row-context-menus.mjs`.

Los controles nativos trasladados al header se registran con
`ControllerScope.registerOwnedRoot`; consultas DOM y eventos conservan el ámbito
propietario, y al ocultar o desmontar el módulo se restauran los controles.
Revisión visual reproducible: `node scripts/qa-module-drawers.mjs` (datos de
contexto simulados, sin operaciones en el backend).

La bandeja comparte medidas entre el topbar y sus tres paneles. El host monta el
topbar del scope activo en el mismo ciclo de layout que los demás módulos: su
limpieza restaura los controles antes de reutilizar los slots. Esto conserva
Redactar/Herramientas al volver a una cuenta guardada. El header mantiene una
sola fila centrada y mueve acciones secundarias al popover en anchos pequeños.
Las carpetas se ordenan por función, independientemente de su protección:
INBOX, Drafts, Sent, Archive, personales, Trash, Junk/Spam y Cuarentena.
El lector tiene estados vacío/cargando/listo/error. Cada selección tiene su
petición cancelable y su iframe propio, con spinner inmediato, límite de 60 s
para HTTP y 10 s para recursos del documento. Solo la generación activa puede
mostrar contenido o terminar la carga; errores ofrecen Reintentar. El refresco
de la lista no reinicia un mensaje ya abierto. `htmlDocument` contiene HTML/CSS
saneado para un iframe opaco, sin scripts y con CSP; `html` conserva el fragmento
compatible. El iframe ocupa el alto del lector y mantiene su scroll, evitando
ciclos de crecimiento con estilos `100vh`.
Al abrir una cuenta se solicita la normalización de cuarentena por lotes mediante
un POST; un backend anterior sin ese endpoint conserva su comportamiento.
Verificación con cuenta simulada: `node scripts/qa-mail-inbox.mjs`.
Presentación y reglas responsivas: desde backend,
`pnpm exec tsx ../frontend/scripts/qa-mail-message-render.mjs` (sin recursos remotos).

La primera pestaña de Monitor distribuye CPU, RAM, disco, red, actividad y
procesos destacados en seis tarjetas que llenan el drawer. Las columnas se
adaptan al contenedor (1/2/3); el contenido conserva scroll vertical en anchos
o alturas pequeños. CPU, RAM y red muestran una ventana de cinco minutos de
muestras de la sesión mediante el evento interno `lxp:monitor:snapshot`, cuyo
`detail` conserva `ts` y añade `snapshot`. No hay polling adicional; el buffer
rechaza duplicados y muestras anteriores, marca huecos tras desconexiones y se
limpia al desmontar el scope. «Ver procesos» activa también la sección React.
Las columnas de procesos muestran las filas completas que quepan (26 px por fila,
hasta 25 por columna), recalculadas con ResizeObserver sin scroll interno.
Top carpetas se carga al mostrar su sección y al reabrir el módulo; comparte una
petición, limita refrescos a 60 s y ofrece Reintentar conservando datos previos.
Las secciones notifican `lxp:module:section-changed` dentro de su scope.
Procesos mantiene CPU/RAM, actualizar, modo en vivo e intervalo histórico en una
sola fila debajo del topbar, sin título ni hora de actualización visibles. Los
controles permanecen dentro de su sección y no se trasladan al header.
Monitor carga historial y servicios al activarlos, pausa sus refrescos al ocultarlos
y conserva la sección al pulsar contenido sin id de botón. El historial se renueva
al volver y el sondeo HTTP guarda muestras locales mediante el colector por target.
Historial mantiene un contenedor de canvas con altura explícita y etiquetas de
fecha adaptadas al ancho; los puntos aislados y los extremos de las series son
visibles. En el rango de una hora se unen observaciones separadas hasta tres
minutos para tolerar el muestreo bajo demanda; ausencias mayores y los buckets
faltantes en resoluciones superiores se señalan con puentes rojos discontinuos.
El tramo rojo muestra «Sin datos», inicio, fin y duración; no es una medición ni
abre procesos. En periodos vacíos y extremos sin dos anclas, se usa la base
temporal roja. La comparación conserva las fechas originales del periodo previo. No se crean muestras
ni se cambian los promedios, contadores o cobertura. Servicios muestra todo el inventario en una cuadrícula y reserva un
lateral compacto para el watchdog, con disposición vertical en móvil.
Verificación con API y WebSocket simulados: `node scripts/qa-monitor-overview.mjs`.

## Scripts extraídos por módulo (`scripts/extracted/pages/panel/<mod>/`)

Cada módulo del panel tiene un `index-script1.ts` que se importa desde su
`.astro` con `<script type="module">import ".../index-script1.js?v=…"`. El
`.ts` se compila a `.js` por `scripts/build-extracted.mjs` (esbuild) y se
sirve estático desde `public/scripts/extracted/`. Astro `build` lo copia a
`dist/client/` para SSR.

### Refresco sutil (obligatorio en toda tabla, lista y formulario)

Un refresco nunca interrumpe: solo añade, cambia o quita los registros que
difieren. Página, selección, foco, scroll, menús abiertos y texto a medio
escribir se conservan. El esqueleto sale en la primera carga o al cambiar de
origen (servidor, base de datos, proyecto). Si falla, quedan los últimos datos
con el aviso del error.

- **Tablas con lector** (`lib/table-pages.ts`): `pages.read(fetch, key, query)`.
  `key` es el origen y al cambiar vacía la tabla; `query` son los filtros que
  viven fuera de ella y vuelve a la página 1 sin vaciarla. Misma `key` y misma
  `query` = refresco. No publicar `[]` ni `SET_LOADING` antes de recargar.
  `DataTable` compara las filas por contenido (`reconcileRows`): no incluir en
  ellas la hora de lectura ni otros valores que cambien siempre.
- **Listas a mano** (`lib/keyed-list.ts`): `patchMarkup(contenedor, html)` en vez
  de `innerHTML`, con `data-key` estable en cada entrada. Los listeners por nodo
  se enlazan solo en los elementos que devuelve. `appendMarkup` para la página
  siguiente, `showListError` si falla la recarga, `data-patch-children` en
  envoltorios y `data-keep-edits` cuando sus casillas esperan un «Guardar».
  Lo que se pinta aparte (QR, tamaños de carpeta) va fuera del marcado.
- **Formularios** (`lib/dirty-form.ts`): `fillField(campo, valor)` al rellenar
  desde datos cargados; no pisa lo que el usuario cambió. Los editores con
  estado propio escuchan `lxp:unsaved:check` y `lxp:target-switch:guards`. Una
  versión nueva del panel no recarga la página con cambios pendientes: avisa.
- Monitor es JS a mano: usa una copia del lector en `public/_luxi/` con fecha en
  el nombre (`esbuild src/lib/table-pages.ts --bundle --format=esm --minify`).

Regresiones: `lib/{table-pages,keyed-list,dirty-form,legacy-table-pages}.test.ts`,
`ui/data-table/subtle-refresh.test.ts` y, en navegador con los módulos reales,
`node scripts/qa-subtle-refresh.mjs [módulo…]`.

### Menú de acciones de las tablas

Toda `DataTable` tiene casillas y, junto a «seleccionar página», un botón de
acciones: primero las de la selección (`quickActions`, copiar y exportar CSV),
luego las del módulo y al final «Configurar tabla». En la barra superior quedan
pestañas, búsqueda, filtros, los ajustes del módulo (solo icono si es estrecha)
y cerrar.

- La primera tabla visible reclama el grupo `actions` del topbar
  (`components/workspace/table-menu.ts`, atributo `data-table-menu`): los
  botones conservan nodo, permisos y eventos, solo cambia desde dónde se abren.
  Los textos de estado siguen arriba. Sin tabla visible, los botones vuelven al
  topbar. Las demás tablas y las de diálogos abren un menú propio.
- Listas pintadas por scripts (Archivos, Cron): `ListActionsMenu`, que pulsa los
  controles existentes del script.
- Acciones en lote: `quickActions` con las compartidas de
  `config/tables/bulk-actions.ts` y, en el controlador, `runBulkAction`
  (`lib/bulk-action.ts`): una confirmación, peticiones en serie, un refresco y
  un resumen; las filas que fallan quedan marcadas. Sin lote a propósito:
  eliminar cuentas de hosting y finalizar procesos.
- Nombres de columna: dos líneas y «…» (`.lxp-th-label` con `title`), también en
  las tablas hechas a mano.

### Patrón obligatorio para módulos nuevos

Astro `ClientRouter` (View Transitions) **NO re-evalúa** los
`<script type="module">` en navegación SPA — el módulo queda cacheado y su
top-level no vuelve a correr. Hay además 3 disparos por entrada
(`module-eval + astro:after-swap + astro:page-load`) que sin throttle se
traducen en N× cada fetch. Y `<DataTable client:load>` hidrata en paralelo
al script vanilla → race que pierde el `lxp:data-table:ready` si vanilla
evalúa tarde y el DataTable queda con skeleton/"No hay datos" pese a la
response 200.

Plantilla canónica (ver `users/`, `nginx/`, `mail/`, `backups/` como
referencia):

```ts
// Cooldown: dedupe module-eval + after-swap + page-load.
let initLastAt = 0;
const INIT_COOLDOWN_MS = 4000;

// Si el módulo usa DataTable:
const TABLE_IDS = ["mi-tabla-principal", "mi-tabla-secundaria"];

function init() {
  if (!document.getElementById("<id-único-de-la-página>")) return;  // page guard
  if (Date.now() - initLastAt < INIT_COOLDOWN_MS) return;            // throttle
  initLastAt = Date.now();

  // Handshake DataTable: si React hidrató antes de que este script
  // registrara su listener `lxp:data-table:ready`, ese evento se perdió;
  // el ping fuerza a DataTable a re-emitir `ready`.
  for (const tableId of TABLE_IDS) {
    window.dispatchEvent(new CustomEvent("lxp:data-table:request-ready", { detail: { tableId } }));
  }

  // ... wiring (idempotente; usar AbortController si re-atás listeners
  // sobre el mismo DOM en cada init) + fetches iniciales.
}

document.addEventListener("astro:page-load", () => init());
document.addEventListener("astro:after-swap", () => init());
init();
```

Reglas adicionales:

- **Refs a `<dialog>` / wrappers** capturadas a module-eval quedan huérfanas
  tras el primer swap SPA. Declarar `let`, reasignar en init() con
  `document.getElementById(...)`.
- **Listeners en `document.getElementById(...).addEventListener`** mueren con
  el DOM viejo en el swap; si re-atás en init(), usá `{ signal }` de un
  `AbortController` que abortás al principio de cada init() para no doblar.
- **Listeners en `window.addEventListener`** persisten cross-nav; registrar
  a module-eval y guardarse con un flag (`*EventsBound`) para no doblar.
- **Imports pesados (Monaco, etc.)** → `await import(...)` dentro de la
  función que los usa, NUNCA a module-top. Top-level lento retrasa el
  registro del listener `ready` y abre la race de F5.
- **Loaders idempotentes**: fetches GET pueden duplicarse sin daño, pero
  evitarlo igual con el cooldown.
- **Toda entrada nueva debe agregarse a `scripts/build-extracted.mjs`**.
  Si NO se agrega, el `.ts` no se compila y se sirve un `.js` viejo
  committed → confusión total al debuggear. Validar con
  `grep -c "INIT_COOLDOWN_MS" public/scripts/extracted/pages/panel/<mod>/index-script1.js`.
- **Scripts pre-built sin `.ts` (clamav)**: el `.js` está
  committed en `public/scripts/extracted/pages/panel/<mod>/`. Editar el
  `.js` directamente y copiar a `dist/client/`. NO agregar a
  `build-extracted.mjs` mientras no haya `.ts` fuente — esbuild fallaría.
- **Sub-scripts perezosos** (tabs internos cuyo fetch se difiere hasta el
  primer click, p.ej. `settings/modules-cache.ts` para Ajustes→Módulos):
  - NO usar flags `let loaded = false; if (loaded) return;` — el flag
    persiste cross-nav SPA y deja el tab vacío en visitas posteriores.
  - Usar `cooldown + emptiness check` del contenedor (`tbody.children.length === 0`).
  - El padre debe disparar `window.dispatchEvent(new CustomEvent("lxp:<mod>-tab:activated", { detail: { tabId } }))`
    al activar un tab (incluye restauración desde sessionStorage). El
    sub-script escucha y carga si su tab quedó visible.
  - Registrar `astro:page-load + after-swap` también, por si el tab era el
    activo por defecto y nadie disparó click.
- **Loaders concurrentes con endpoint compartido**: si dos `load*()` en
  `Promise.allSettled([...])` del init() golpean el mismo endpoint (caso
  real: `loadRolesIntoSelect` + `loadRoles` ambos hitting `/api/roles`),
  **fusionar** en un solo fetch + función de aplicación que procese el
  resultado en N destinos. Audit rápido: extraer todos los `api.get(...)`
  por loader y verificar que no haya overlap.
- **Refs DOM a module-top**: NUNCA `const grid = document.getElementById("...")`
  en column 0. Tras swap SPA esa ref apunta a un nodo huérfano y cualquier
  `.innerHTML = ...` se pierde → la página queda en skeleton. Declarar
  `let` y reasignar en init() vía `acquireDomRefs()`. Combinar con
  emptiness-check sobre el contenedor para forzar refetch si el DOM
  llegó vacío (skeleton) aunque el cooldown bloquearía.
- **Listeners DOM atados a module-top con `addEventListener`**: NUNCA
  `document.getElementById("btn").addEventListener(...)` en column 0 — esos
  handlers se atan al DOM del PRIMER load y mueren con el swap SPA, dejando
  botones sin respuesta en la segunda visita. Mover todos los binds a una
  función llamada desde init() bajo el patrón fresh-DOM (siguiente bullet).
- **Cooldown no debe bloquear bindings**: el cooldown de `init()` debe
  aplicarse SOLO a los fetches. Las bindings/UI tienen que correr siempre
  que el DOM sea nuevo (post-swap), si no en re-entradas rápidas (<4s) los
  tabs/botones quedan muertos. Patrón:
  ```ts
  let lastBoundRoot: Element | null = null;
  function init() {
    const root = document.getElementById("panel-X");
    if (!root) return;
    if (root !== lastBoundRoot) {           // fresh DOM
      lastBoundRoot = root;
      bindEvents();                          // siempre re-corre
      activateTabUI(savedTab);               // UI restore
    }
    if (Date.now() - initLastAt < COOLDOWN) return;  // solo fetches
    initLastAt = Date.now();
    void loadX();
  }
  ```
  La equivalencia `root !== lastBoundRoot` detecta DOM nuevo sin doblar
  bindings en fires `page-load + after-swap` de la misma entrada (mismo
  root → skip). Ver `users`, `webhooks`, `backups`, `ssl`, `hosting`,
  `nginx` (split activateTab → activateTabUI + loadTabData) como
  referencia. `settings` usa un monkey-patch alternativo de
  addEventListener para evitar reescribir 26 bindings.
- **Flags `*Loaded`/`*Bound` persistentes**: distinguir SIEMPRE qué tipo de
  listener guardan:
  - Si guardan `window.addEventListener(...)`: SÍ persistir (window vive
    entre navs). Ej: `mailTableEventsBound`, `hostingEventsBound`.
  - Si guardan `document.getElementById(...).addEventListener(...)`: NO
    persistir — el DOM se reemplaza en cada swap. Quitar el guard (el
    cooldown del init dedupea) o resetear el flag al inicio de init().
  - Si guardan **dato cargado** en un tab (`*Loaded`): resetear en init
    para forzar re-fetch en re-entrada al módulo (alternativa: emptiness
    check del contenedor).
- Tras editar `.ts`: `node scripts/build-extracted.mjs` (rápido) y, si el
  módulo cambió contratos con el DataTable, `pnpm run build && pm2 restart
  luxipanel-frontend --update-env` (lento, recompila islas React).

## i18n — namespaces por módulo + caché en 3 capas

Las traducciones viven en `src/i18n/locales/<lang>.ts` (fuente única). El script
`scripts/i18n-split-namespaces.mjs` (hook `i18n:split`, corre en `prebuild`) las
parte **por namespace** (= un módulo: `mail`, `users`, …) y emite dos salidas:
- `src/i18n/namespaces/<lang>/<ns>.ts` — chunks que el SSR carga con
  `import.meta.glob` (code-splitting): cada página pide **solo sus namespaces**
  (`getMessages(locale, ['users'])`), nunca los 29 de golpe.
- `public/i18n/<hash>/<lang>/<ns>.json` + `manifest.json` — assets que el
  cliente (`src/i18n/client.ts`) hace `fetch` por namespace. `<hash>` es un
  **content-hash** (sha256 de los locales) → los namespaces son **inmutables**;
  solo `manifest.json` rota por deploy y apunta al hash vigente.

**Tres capas de caché complementarias (no las rompas al tocar i18n):**
1. **Nginx** (`install.sh`/`update.sh`, bloque `location /i18n/`) — sirve los
   JSON **directo desde `dist/client/i18n/`**, sin tocar el proceso Node, con
   `Cache-Control: immutable` (1 año) para los hasheados y TTL corto para el
   `manifest.json`. `try_files … @node_frontend` como fallback si el archivo no
   está en disco (i18n nunca rompe). `refresh_nginx_upstreams` **inyecta** este
   bloque en configs preexistentes de forma idempotente → basta `update.sh`.
2. **Service Worker** (`public/sw.js`) — `cache-first` para
   `/i18n/<hash>/**.json` (inmutables): tras la 1ª carga **0 red**, persiste
   entre sesiones y offline. `manifest.json` excluido (es el puntero mutable).
   Subir `SW_VERSION` al cambiar la estrategia.
3. **Middleware** (`src/middleware.ts`, `applyStaticCacheHeaders`) — mismos
   headers para el caso en que la petición SÍ llega a Node (fallback Nginx o
   dev sin Nginx). `/i18n/*` se intercepta **antes** del early-return genérico
   de assets, si no el header `immutable` no se aplicaría.

Invariante: un namespace nuevo entra cambiando solo `locales/<lang>.ts`; el
rebuild regenera chunks + JSON + hash. No edites a mano `namespaces/` ni
`public/i18n/` (son generados).

Los controladores internos conservan los `import()` públicos de `/scripts/`
como cargas diferidas: Monaco se descarga al abrir el editor, nunca al iniciar
el explorador de Archivos. Nginx comprime únicamente los JS/CSS públicos de
`/_luxi/` y `/scripts/extracted/`; no cambia los streams de descarga ni las API.
El instalador conserva además los chunks hasheados propios de la versión
anterior para que las pestañas abiertas sigan cargando módulos tras actualizar,
sin acumular generaciones antiguas.

## Asistente IA — contrato de comunicación

El Asistente IA del panel se integra con el resto de módulos vía un **bus
único versionado** sobre `window`: `lxp:assistant:request` (v1). Detalles
completos en `frontend/src/components/floating-assistant/README.md` y
`frontend/src/lib/assistant-request.ts`.

### Pieza central

- `requestAssistant(input)` desde `frontend/src/lib/assistant-request.ts`.
- `AssistantRequest` es una **discriminated union** con dos `kind`:
  - `"prompt"` — entrega un prompt contextual al chat. Fija
    `target.agentId = null` y `projectId = null` (conversación **NORMAL**,
    no ligada a un agente personalizado). Campos: `prompt`, `submit`
    (`"auto"` envía, `"prefill"` deja el texto cargado sin enviar),
    `origin`, `conversation:"new"`. `providerId?` se acepta por compatibilidad,
    sin efecto: responde la IA elegida en el chat.
  - `"navigate"` — salta a una pestaña del Asistente (`tab` ∈
    `chat | market | agentes | providers | modules | stats | access`).
  - **Agentes IA → Market** presenta los perfiles reutilizables y sus asignaciones
    al proyecto seleccionado. `ProjectModal` monta el mismo catálogo con su proyecto
    o subproyecto fijado. El alias `agentes` abre Market; un enlace con `agentId`
    abre exclusivamente el perfil global mediante `AgentProfileDialog`.
    Incorporar/configurar/retirar usa los endpoints de asignaciones y nunca mueve
    `teamId` global ni escribe `projectIds` desde el editor del perfil.
- FIFO cap 20 con dedupe por `requestId`. Versión del contrato: 1
  (`REQUEST_VERSION`). Reset del bus en `luxipanel:target-changed` para no
  arrastrar prompts entre servidores conectados.

### Callers ya migrados al bus v1

- **Files** — `scripts/extracted/pages/panel/files/index-script1.ts` (6
  acciones: `quickAsk`, `cleanup`, `validateFix`, `malwareAnalyze`,
  `createPlan`, `openWithAssistant`).
- **Mail** — `scripts/extracted/pages/panel/mail/index-script1.ts`
  (`depurarCuentaConIa`).
- **Obsidian** — `scripts/extracted/pages/panel/obsidian/index-script1.ts`
  (`analyzeWithAi`, `prepareAssistantContext`).
- **Module Dev** — `scripts/extracted/pages/panel/module-dev/index-script1.ts`
  (`createWithAssistant`, `openChatForModule`).
- **Expo** — `scripts/extracted/pages/panel/expo/index-script1.ts`
  (`startCreate`).
- **Cron** — `scripts/extracted/pages/panel/cron/index-script1.ts`
  (quickAsk desde el formulario AI).
- **Firewall** — pendiente de migración (los prompts siguen
  hardcodeados en TS y disparan `lxp:assistant:seed`).
- **Users** — pendiente de migración (`reviewUserActivity` en
  `users/index-script1.ts`).
- **Monitor** — pendiente de consolidación: el botón "Optimizar disco con IA"
  debería pasar al helper `requestAssistant({kind:"prompt", submit:"auto",
  conversation:"new", origin:{module:"monitor", action:"optimizeDisk"}})`.
- **Settings/Credentials** — usa `lxp:assistant:open` (legacy); migrar a
  `kind:"navigate"` cuando se toque.

### Política `submit` / `conversation`

- `submit: "auto"` → enviar inmediatamente (cron quickAsk, firewall AI,
  users activity, expo logs, monitor optimizeDisk).
- `submit: "prefill"` → dejar el prompt en el composer sin enviar (files,
  mail debug, obsidian analyze, module-dev createWithAssistant).
- `conversation` siempre es `"new"` para `kind:"prompt"` (fijo en el
  normalizador). Evita reusar un chat previo ligado a un agente.

### Cómo añadir un caller nuevo

1. Importar el helper:
   `import { requestAssistant } from "/scripts/extracted/lib/assistant-request.js?v=1"`
   (scripts extraídos) o
   `import { requestAssistant } from "@/lib/assistant-request"` (React/Astro).
2. Llamar con el `kind` adecuado (`"prompt"` o `"navigate"`).
3. **No tocar `scripts/build-extracted.mjs`** — el entry ya está registrado.
4. Localizar cualquier string visible en los 12 locales
   (`src/i18n/{ar,bn,de,en,es,fr,hi,it,ja,ko,pt,ru}/<ns>.ts`).
5. Para detalles completos (fail-closed del módulo ai-assistant, tests,
   extensión del contrato) ver
   `frontend/src/components/floating-assistant/README.md`.

## Super buscador (navbar) — catálogo SSOT + ranking local + fallback IA

El campo de búsqueda del topbar (`#cmd-trigger`, ancho completo, ⌘K/Ctrl+K)
abre el drawer derecho `#super-search` (un `<dialog>` más: `modal-drawer.css`
lo ancla a la derecha y `dialog-motion.ts` anima el cierre). Piezas:

- **`src/lib/search-catalog.ts`** — catálogo ÚNICO de destinos: vistas
  (`kind:"view"`), subpáginas, tabs de una vista, secciones de drawers y
  acciones. Cada entrada: `id` estable, `module` (ítem de sidebar que gobierna
  el permiso; `permission:"*"` = siempre), `label {en,es,…}` (+`navKey` para
  usar `panelLayout.nav.*` traducido), `parent` (ruta visual "Módulo › Tab"),
  `keywords` (sinónimos ES/EN sin acentos, con verbos típicos), `intents`
  (create/edit/configure/view/delete) y `target`. Se compila STANDALONE a
  `/scripts/extracted/lib/search-catalog.js`.
- **`src/scripts/extracted/layouts/super-search.ts`** — UI del drawer, ranking
  (normaliza sin acentos, tokeniza, detecta verbo de intención, puntúa exacta/
  prefijo/subcadena/fuzzy sobre label+keywords+ruta, agrupa por módulo),
  "recientes" (`localStorage lxp:super-search:recent`), fallback IA y ejecución
  del destino. Los módulos de comunidad instalados sin entrada llegan por
  `window.__lxp_cmd_items` (lo rellena `PanelLayout-define-vars-script1.ts`).
- **Ejecución del destino**: `target.href` (+`query`/`hash`) navega; si además
  hay `click`/`clickSeq` (selectores a clicar: tab, botón "nuevo", abrir modal
  → vista) o `event` (CustomEvent global, p.ej.
  `luxipanel:assistant-settings-open {section}`), la intención se guarda en
  `sessionStorage["lxp:search-intent"]` y este mismo script la consume en
  `astro:page-load` cuando el DOM objetivo existe (MutationObserver, 5 s).
  `target.action` ejecuta acciones del layout (tema, idioma, logout, selector
  de servidor, colapsar menú) sin navegar.
- **Fallback IA** (`POST /api/search/intent`, módulo backend `search`): solo
  cuando el ranking local es débil o ambiguo (debounce 350 ms, AbortController);
  el resultado se antepone marcado "Sugerido por IA". 503 (sin proveedor API) →
  el cliente deja de preguntar en la sesión. Gate: permiso `search`.
- **Config**: `PanelLayout.astro` emite `<script type="application/json"
  id="super-search-config">` con `locale`, `sidebarPermissions`, `isAdminUser`,
  `canAccessSettings`, `canAccessUsers` (mismo gating que el sidebar).
- **i18n**: textos en `panelLayout.superSearch.*` (12 locales).

### Cómo añadir una vista / tab / acción nueva al buscador

1. Añade la entrada en `search-catalog.ts` (en `VIEWS`, `TABS`,
   `ASSISTANT_SECTIONS` o `ACTIONS`). Para un tab usa `target: { href,
   click: '<selector del botón del tab>' }` (p.ej. `.tab-btn[data-tab="x"]`,
   `#tab-roles`, `[data-mail-main-tab="emails"]`); para un botón "nuevo"
   `clickSeq: ['<tab>', '#btn-new-x']`; para una sección de drawer React,
   `event` con el `CustomEvent` que ya la abre. Si la página soporta
   deep-link `?tab=` añade también `query`.
2. Pon `keywords` con sinónimos ES/EN **sin acentos** y los verbos que usaría
   el usuario; `intents` según lo que es.
3. `node scripts/build-extracted.mjs` (o `pnpm run build`) — el catálogo es un
   lib runtime; no hace falta tocar `super-search.ts`.
4. Si el elemento a clicar no tiene selector estable, dale un
   `data-search-target="…"` (así se hizo con "Nueva conversación" y "Nuevo
   proyecto" en `ChatSidebar.tsx`).

## Llamadas (Tolqia) — `components/messenger/call/**`

Audiollamadas con traducción en tiempo real dentro de `/panel/chat`. El motor es
**Tolqia** (producto independiente, `/var/www/tolqia`); el frontend solo consume
su SDK. **El navegador habla WebSocket DIRECTO con Tolqia**: el audio no pasa
por el proxy de Astro ni por el backend del panel.

```
/panel/chat (isla React)
  ├─ REST  /api/chat/... ──▶ backend ──S2S──▶ Tolqia   (crear sala, token, colgar)
  ├─ SSE   /api/chat/stream ◀── backend ◀─webhook─ Tolqia  (chat:call:ring|state|end)
  └─ WS    wsUrl (tal cual) ──────────────────────▶ Tolqia  (audio + subtítulos)
```

### Piezas

| Fichero | Papel |
|---|---|
| `lib/chat-call.ts` | Gemelo de `backend/src/shared/chat-call-types.ts`: `ChatCallView`, eventos SSE, `system.kind==="call"` + helpers puros (`parseChatCallEvent`, `asCallSystem`, `formatCallDuration`). |
| `messenger/call/call-api.ts` | Cliente REST sobre el `api` canónico. Nunca lanza: degrada a `null`. |
| `messenger/call/call-prefs.ts` | Proyección de `chat-prefs.calls` → opciones del SDK, política de tono/DND, badge de idioma. |
| `messenger/call/ChatCallHost.tsx` | **El ÚNICO sitio que importa `@tolqia/react`.** `CallProvider` + `CallOverlay`/`CallPill` + `IncomingCallBanner`, con los tokens de diseño del panel y el namespace `chat.call.*`. |
| `scripts/extracted/layouts/chat.ts` | Banner GLOBAL de llamada entrante (fuera de `/panel/chat`) + tono `OscillatorNode`. |

### Reglas

- **El SDK no trae CSS ni i18n**: cada componente recibe `className` por slot y
  un objeto `labels`. Toda esa traducción vive en `ChatCallHost.tsx`; añadir un
  botón de llamada en otro sitio significa pasarlo desde ahí, nunca volver a
  importar `@tolqia/react`.
- **`wsUrl` se abre TAL CUAL.** Viene de `POST /v1/calls/tokens` con el token y
  el prefijo público ya incrustados (`/tolqia`, o `/__luxipanel/tolqia` en el
  montaje LP). Componerlo a mano rompe cualquier montaje que no sea el default.
- **`CallProvider options` va memoizado por `wsUrl`.** Un cambio de identidad
  del objeto destruye el cliente — y con él el micrófono.
- **Un solo banner.** La isla marca `documentElement.dataset.lxpCallUi="react"`
  al montar; `chat.ts` no pinta el suyo mientras ese flag esté puesto. Dos
  banners serían la única forma de que Aceptar y Rechazar se contradigan.
- **`Permissions-Policy: microphone=(self)`** en `middleware.ts` — sin eso
  `getUserMedia` falla en silencio. Nginx debe mandar la misma cabecera.
- **Guard de soporte**: `callsSupported()` (`isSupported()` del SDK, cacheado)
  deja el botón "Llamar" deshabilitado con un tooltip que explica por qué, en
  vez de dejarlo clicable y que no pase nada (WebViews sin `AudioWorklet`).
- **Nunca un login en pantalla**: los avatares y los nombres salen de
  `displayNames` (el mapa compartido del messenger) o del `displayName` que trae
  el `ChatCallView`; el `participantId` solo sirve para identificar "yo".
- **Deps del SDK**: tarballs `file:` en `package.json` (no `link:`/`workspace:`,
  que meterían symlinks fuera del root en Vite). Sus `workspace:*` internos se
  redirigen con `overrides` en `pnpm-workspace.yaml`. Al subir de versión hay
  que tocar los dos sitios y reinstalar.

## Reglas

- Astro `output: server`; React solo en islas interactivas.

- Toda red al backend pasa por el proxy `pages/api/[...path].ts` (salvo WS).
- Nueva feature de panel → carpeta en `pages/panel/<feature>/` alineada con
  el módulo backend homónimo + script extraído con el patrón canónico de
  arriba.
- Cambios de autenticación, sesión SSH o clave de cuenta → revisar backend y los contratos vigentes de LP-LICENSE-SERVER/INFRA_LUXIPANEL.md.
- E2E Playwright (`e2e/`). i18n en `lib/i18n` + `lib/locales.ts`.
- El hook `predev` es PowerShell (inocuo en Linux). pnpm v11:
  `pnpm-workspace.yaml`.


### Voz en tiempo real en el chat (2026-10-15)
`VoiceSettings` activa el modo en el botón de audio existente de `PromptBar`. `useRealtimeVoice` inicia directamente con el micrófono del chat, sin selector adicional de proyectos/equipos ni confirmación intermedia. El backend obtiene el proyecto de la conversación; transcripción y tareas siguen dentro del chat. Web y escritorio Electron comparten esta implementación WebRTC. Los permisos del micrófono se solicitan al iniciar explícitamente.
Una nota en grabación/transcripción/envío y una sesión en conexión/activa/silenciada bloquean Enter, envío y cola textual. El bloqueo también se comprueba en las acciones y el motor; borrador y adjuntos preparados se conservan separados del audio. Terminar la voz libera la entrada; no cancela tareas. Las aprobaciones permanecen como botones con el detalle de la solicitud. Una sesión anterior se consulta antes de crear otra; su cierre debe confirmarse.

### Voz general y limpieza del clic (2026-10-15)
El micrófono de tiempo real funciona también en chats sin proyecto; el contexto y los permisos se resuelven en el backend, sin selectores adicionales. La marca decorativa de clic vive en `lib/click-sparks.ts`: su borrado tiene un plazo independiente de requestAnimationFrame, se limpia al perder foco/ocultar la pestaña o navegar, y la instalación evita listeners duplicados. El script extraído de PanelLayout cambia de versión de caché. Verificación: voz general WebRTC/PCM, delegación y botones con proveedor simulado; prueba en Chromium de píxeles del clic tras detener frames y del bloqueo de envío de texto.

### Voz integrada en el historial (2026-10-15)
Se retiró el panel independiente de voz de todos los chats. El botón existente del compositor indica conexión/voz/cierre; su menú de audio permite silenciar y los errores aparecen como avisos breves. Las transcripciones se refrescan en el historial normal después de persistirse, sin llamar a openConversation ni cambiar de hilo. Las tareas usan TeamTaskBoard; las solicitudes del trabajador se muestran en el historial con botones y conservan su destino aun después de cerrar el micrófono.
La sesión se vincula al target y al chat de origen. Navegar también hacia un chat nuevo cancela la captura y descarta respuestas tardías. La creación inicial adopta su identificador sin cancelar la sesión; una respuesta de creación que llega después de navegar no puede abrir el chat anterior. La limpieza local nunca envía el id de una sesión a otro target.

### Limpieza del efecto de clic con zoom reducido (2026-10-15)
La limpieza anterior usaba las dimensiones físicas del canvas mientras seguía activo el transform de devicePixelRatio. Con DPR inferior a 1 no borraba la franja inferior/derecha: los píxeles reaparecían al siguiente clic. click-sparks.ts borra ahora con transform identidad y restaura la escala de dibujo tanto en cada frame como al vencer el plazo. La regla [hidden] fuerza ocultar la capa y PanelLayout carga reactbits-kit con una nueva versión de caché. La regresión cubre DPR 0.5, 0.75, 1, 1.25 y 2, además de navegación, pérdida de foco y frames detenidos.


### Selección única de IA (2026-12-22)
`ChatTab` monta un solo `ChatPane` y `useAiSelection` guarda proveedor, modelo y razonamiento para todos los chats, proyectos y agentes. Cambiarlos no mueve el chat abierto, el borrador ni los adjuntos; si el guardado falla, vuelve el valor anterior y se avisa. El envío espera a que termine un cambio en curso. Abrir un chat o un agente no cambia la IA. `useConversationOptions` conserva por chat solo aprobación y velocidad. General, el editor de agentes, las plantillas de equipo y las tarjetas no repiten estos campos. `useProviderAvailability` solo vuelve a comprobar catálogos si cambian credenciales o transporte.

### Selectores de proyecto y agente (2026-12-22)
`useProjectPicker` es la única fuente del selector de proyecto. `ChatSidebar` lo muestra en el menú izquierdo, debajo de «Nuevo proyecto»; el chatbox ya no lo repite. Hasta 1024 px, `ChatNavbar` pone el selector de agentes en la fila de configuración e historial y el chatbox no muestra agente ni texto del proyecto. Donde no existe el menú o esa fila (vista incrustada o flotante), ambos siguen en el chatbox. `ContextSelect` es el desplegable común.
En esa misma anchura los accesos a agentes forman una cuadrícula que crece hacia abajo y usa solo el scroll del chat; la bienvenida abre por arriba. El topbar ordena servidor, versiones (solo icono, con un punto si hay novedad), mensajes, notificaciones y buscar; el uso de CLI va en la fila siguiente.

### Selector de agente e historial por proyecto (2026-10-16)
La barra de mensajes (`ChatMain` / `PromptBar`) ofrece los miembros efectivos ejecutables del proyecto seleccionado con el formato `[Puesto] Nombre`, usando cargo/rol contextual cuando existe. Seleccionar un miembro inicia un chat nuevo con ese miembro sobre la IA elegida en el chat, conserva el proyecto o subproyecto y el borrador sin enviar (incluidos adjuntos en memoria), y filtra el historial por ese agente. La opción «Todos los agentes» conserva su etiqueta, inicia un chat sin agente y muestra únicamente conversaciones sin agente asignado. Abrir una conversación existente conserva su agente y contexto; los botones de nuevo chat del lateral verifican la pertenencia y capacidad en el proyecto de destino antes de conservar el miembro seleccionado.
`ChatSidebar` conserva `SelectedProjectConvos`: carpetas de subproyectos y conversaciones anidadas, sin desplegables por agente. `project-history` aplica proyecto, agente y búsqueda a todos los cursores y contadores, en todos los proveedores; sin miembro seleccionado envía `withAgent=false`, también dentro de proyectos. Con un filtro, solo aparecen ramas con coincidencias (también las pendientes de paginar); sin filtro se conserva el árbol completo. Los buzones antiguos sin proyecto solo se muestran para el agente seleccionado bajo la única raíz propietaria del equipo, sin modificar los datos guardados. Un cambio de servidor, sesión, equipo o filtro invalida resultados y respuestas pendientes; tampoco se reinsertan metadatos de un chat abierto fuera del ámbito.
`TurnView` conserva las tareas, identidad y aprobaciones del chat. Las herramientas API comparten una única consola plegada, con el mismo bloque compacto de progreso que las ejecuciones CLI. Mientras trabaja, los mensajes públicos de avance se muestran en `ThoughtLine`; al terminar se conserva la respuesta completa. Los detalles de herramientas y avisos automáticos se pueden desplegar, y los errores y permisos siguen accesibles. La etiqueta API/CLI refleja el modo real de ejecución. Las herramientas anidadas de una consola CLI no se duplican. La misma vista se utiliza en el chat principal y en el asistente flotante.

`groupExecutionTurns` agrupa únicamente en la presentación las respuestas consecutivas y sus continuaciones automáticas en una burbuja estable por petición humana. Una petición humana, un aviso que requiere atención o un resumen de compactación delimitan otra entrada; no se deduce el origen a partir del texto. La última fase mantiene el estado, la respuesta y los controles activos; `ExecutionPhases` conserva las fases anteriores dentro del historial desplegable, sin repetir burbujas ni controles de aprobación. Las tareas y avisos de todas las fases se reúnen una vez, y los archivos modificados, duración y consumo abarcan la ejecución. Los índices originales siguen disponibles para asociar tareas y reintentar la petición humana. El historial persistido, la identidad del transporte y el contexto enviado al modelo no se reescriben. La agrupación funciona también al recargar o paginar mensajes. Verificación visual con datos simulados: `scripts/qa-continuous-execution.mjs`.

`PromptBar` prioriza Parar mientras una respuesta está en curso, aunque la voz en tiempo real esté habilitada e inactiva y el borrador esté vacío. `ChatMain` incluye las ejecuciones que siguen en el servidor en el estado ocupado del compositor. Una sesión de voz activa conserva su control de cierre.

### Selector de ramas en Versiones (2026-10-16)
`CommunityActivity` conserva el drawer de versiones e incorpora un selector de rama. `BranchChanges` muestra la revisión seleccionada, la instalada y el historial; cambiar de rama solo consulta. El botón de actualización manual envía el SHA visible mediante `ReleaseBanner`, que descarta respuestas de targets anteriores y bloquea envíos repetidos. Las ramas que solo contienen un componente no ofrecen instalación del panel.
Cada intento consulta el preflight sin caché. `ReleaseBanner` diferencia tareas activas, aportes pendientes de envío, cambios que necesitan revisión y sincronización del checkout, con mensajes en los doce idiomas; conserva la posibilidad de reintentar y descarta respuestas de un target anterior.
Abrir el drawer y actualizar una rama renueva el catálogo sin caché de navegador ni de cabeceras de GitHub. Si cambió el SHA, se muestran las nuevas notas y el siguiente clic utiliza esa revisión; nunca se instala automáticamente una revisión que no se mostró. Un conflicto `RELEASE_BRANCH_CHANGED` entre la comprobación y el envío también renueva las notas. Las lecturas periódicas no reemplazan una consulta explícita pendiente y sus respuestas tardías se descartan.
El badge verde indica una versión publicada; amarillo identifica cambios de `developer`; las demás ramas tienen colores propios y una leyenda accesible desde el icono de ayuda del header. Los avisos enlazan a `/panel?updates=<rama>` y al evento permitido `luxipanel:releases-open`, con confirmación de recepción para abrir directamente el drawer en la página actual; abrirlos selecciona la rama sin instalarla. Los textos se mantienen en los doce locales. Las verificaciones visuales usan el componente real con API simulada, sin publicar ni activar una versión en producción.

### Paridad del chat con agente (2026-10-16)
`ChatMain` comparte la bienvenida y las sugerencias del chat general con los chats de agente. El agente sustituye la marca central por su avatar; se elimina la franja redundante superior y se conservan el selector, el chip del compositor y el tablero incrustado en `TurnView`.

### Accesos a agentes del proyecto (2026-10-17)
La bienvenida de proyecto sin agente ni conversación abierta sustituye las sugerencias por `ProjectAgentShortcuts` y comparte su acción con el selector de `PromptBar`: conserva borrador, adjuntos y subproyecto, también al cambiar de proveedor. Al elegir un agente, la cuadrícula se oculta y vuelve la bienvenida habitual con avatar y sugerencias; al abrir un chat se muestra su historial. Volver a «Todos los agentes» recupera los accesos. La cuadrícula muestra todos los miembros del equipo en móvil.
`useAgentShortcutActivity` consulta una proyección compacta del historial de todos los agentes del proyecto raíz y sus hijos, independiente de la paginación y del agente seleccionado. Incluye buzones antiguos solo cuando el equipo pertenece a una única raíz, igual que el historial. Renueva cada diez segundos mientras las tarjetas están visibles, al recuperar foco y al marcar conversaciones leídas; descarta respuestas de proyectos, usuarios y targets anteriores. Si falla la consulta muestra estado no disponible, sin afirmar que los agentes están libres. `unreadCount` cuenta respuestas persistidas, excluye resúmenes de mantenimiento y se limpia en `markReviewed`; el indicador anterior se interpreta como una respuesta conocida pendiente en historiales sin contador. Marcar como leído emite `lxp:assistant:conversation-reviewed`, que actualiza los contadores sin invalidar la lectura del historial que se está abriendo. Los estados activos usan el registro del target y el motor local. Verificación visual reproducible: `scripts/qa-agent-shortcuts.mjs`, con la vista real y datos simulados; `?history=1` incluye la lista de chats y retrasa sus mensajes para reproducir la carrera con el aviso de lectura.

### Market contextual de agentes (2026-10-17)
`AgentMarket` consume el contrato v1 de `../backend/src/modules/ai-assistant/docs/agent-market-contract.md`: `GET /api/ai/agents?contextProjectId=P` devuelve el catálogo completo con pertenencia y capacidades para P; `?projectId=P` devuelve solo miembros efectivos. La búsqueda local incluye nombre, descripción, especialidad y tecnologías; los filtros combinan proveedor, rol efectivo y pertenencia. Las acciones se habilitan por `capabilities`, sin deducir permisos por `relation`, `teamId` o el primer elemento de `projectIds`.
`AgentAssignmentEditor` envía únicamente campos modificados a `PUT /agents/:id/assignments/:projectId`, con null para heredar y listas vacías para ninguna concesión. El perfil global tiene un editor separado. PUT/DELETE son síncronos (200, sin jobs): se espera su confirmación, se emite `lxp:assistant:agents-updated` y se recarga el catálogo. La retirada requiere confirmación y conserva perfil e historial. Una respuesta de resultado desconocido bloquea repetir la acción hasta revisar el catálogo; target, sesión y permisos invalidan formularios y respuestas pendientes.
El selector distingue agentes disponibles de históricos y deja estos últimos en lectura. Mientras no se confirma el catálogo se bloquean nuevos envíos del agente, con error/reintento si falla la lectura. Un chat persistido conserva su proyecto, incluido null; ninguna elección visual lo reasigna. La compatibilidad de historial legado por equipo se limita a presentación: la actividad consulta sus agentes propietarios por separado y deduplica conversaciones, evitando sumar buzones libres de perfiles compartidos con otras raíces.

### Razonamiento Max en Codex (2026-10-16)
Los ajustes generales y el compositor de Codex admiten `max` como nivel independiente de `xhigh` (Extra). La normalización, los metadatos del chat y los envíos inmediatos o en cola conservan el valor exacto. No se modifica la elección guardada en conversaciones anteriores.

### Scroll continuo de Files

Las descargas de Files leen la respuesta por bloques y muestran bytes y porcentaje
cuando existe Content-Length. El límite de 60 segundos mide inactividad, no la
duración total; un fallo o una respuesta incompleta nunca guarda un archivo parcial.
Una barra persistente sobre la lista muestra nombre, porcentaje, bytes y velocidad;
permite cancelar la transferencia y conserva el resultado o error hasta cerrarlo.
Los reintentos tienen estado visible y la barra respeta los temas, móvil y movimiento
reducido. La regresión DOM está en `files/download-progress.test.ts`.
Las descargas mantienen flujos continuos sin límite de velocidad. Un rango de
un byte descubre tamaño, ETag y soporte de rangos; los archivos de al menos
16 MiB reparten el resto en cuatro conexiones simultáneas, con progreso conjunto
y ensamblado en orden. Los archivos pequeños continúan en una conexión. Si el
target ignora Range, la respuesta completa se consume sin duplicar la descarga;
los ZIP generados conservan un único flujo. Cada conexión puede reanudar desde
su último byte hasta tres veces. ETag e If-Range impiden mezclar compilaciones;
un cambio de archivo o cancelación cierra todos los flujos. Las verificaciones
HTTP y Chromium comprueban SHA-256, cortes y el orden de los bytes.
La versión `luxipanel-v37-20261103-parallel-download` del service worker
invalida los assets anteriores para que las pestañas actualicen el descargador.
Se conservan las cabeceras de sesión por pestaña, se deduplican clics sobre la
misma descarga y se descartan resultados de otro target. La URL del blob se libera
con demora para permitir que el navegador inicie el guardado de archivos grandes.
Regresiones: `files/download.test.ts` junto a los scripts extraídos.

La tabla y cuadrícula de `FilesWorkspace` cargan bloques de 50 entradas mediante
`/api/files/list` al acercarse al final de su contenedor. `file-pages.ts` conserva
las filas cargadas al añadir otro bloque o reintentar un fallo y descarta respuestas
de otra carpeta, target, pestaña, orden o filtro. `listing.ts` añade nodos sin
reemplazar los anteriores, conserva la selección y llena automáticamente vistas
altas; elimina listeners al cerrar el módulo. La tabla declara `data-infinite-files`
para excluirse del paginador de tablas heredadas. Orden y ocultos se aplican en el
servidor antes de dividir el directorio; los resultados de búsqueda ya recibidos
se incorporan por bloques al mismo scroll.

### Respuestas compactas (2026-10-17)

`CompactAnswer` muestra el cuerpo completo por defecto. Solo `presentation: "summary"`, emitido por el backend para paquetes internos validados, habilita una síntesis de dos líneas y 240 caracteres con el cuerpo intacto en «Ver detalle». `displaySummary` es únicamente una proyección: su presencia o el aspecto TOON del texto no autorizan truncar la respuesta. Los estados de error, pregunta, permiso, espera, interrupción o streaming fuerzan contenido completo; los planes para aprobación se muestran íntegros junto a sus controles. Copiar y el contexto del modelo conservan el cuerpo original. La misma regla se aplica a API/CLI, avisos, fases anteriores y mensajes antiguos sin señal de presentación.


### Historial único y lista compacta del turno (2026-10-17)

`TurnView` mantiene un único `ExecutionDisclosure` durante el turno, sus continuaciones y la recuperación del historial. Las consolas CLI en vivo y guardadas aportan solo su contenido dentro de ese control; las llamadas API conservan sus detalles individuales. Añadir fases no remonta el control ni reemplaza la elección de apertura del usuario. Los fallos, resultados inciertos y aprobaciones mantienen su estado visible.

`ChatMain` conserva la identidad visual de cada ejecución por sus mensajes y fases, independientemente de su posición en la página. Cargar mensajes anteriores, renovar el historial o desplazar su ventana no cierra la consola ni transfiere su apertura a otra respuesta. Los mensajes antiguos admiten una coincidencia temporal única; identidades contradictorias o divisiones ambiguas no comparten estado. Cambiar de target o conversación reinicia estos controles. `scripts/qa-continuous-execution.mjs` permite reproducir las renovaciones y la paginación con datos simulados, incluidos mensajes sin identificador mediante `?legacy`.

`TeamTaskBoard` muestra tres tareas al abrir el proceso y ofrece el resto mediante un botón con contador, `aria-expanded` y `aria-controls`; su estado de apertura pertenece a la conversación. Las alertas del equipo siguen visibles en el resumen del proceso aunque su tarea quede fuera de esas tres filas. Los estados y acciones se asocian al id original de cada tarea.

Al terminar una ejecución CLI, la narración permanece en el historial y deja de repetirse en la fila de progreso. `CompactAnswer`, cuando el backend autoriza una síntesis, solo oculta el acceso al detalle si la respuesta coincide con la síntesis y cabe visualmente sin recorte; si existe recorte, el texto completo sigue accesible en «Ver detalle». Al abrir un contenido extenso, reemplaza la síntesis visible por el texto íntegro y la recupera al cerrar; no modifica el contenido guardado ni el que se copia. Las regresiones de estos comportamientos están en `chat-pane/team-execution.render.test.ts`.

### Identidad de respuestas y presentación conservadora (2026-10-17)

Los tipos de historial, turno y eventos SSE de cierre incorporan `messageId?: string` y `presentation?: "full" | "summary"`, acordados con el backend. `messageId` identifica la respuesta lógica; `runId/seq` siguen identificando únicamente el transporte. Historial, páginas solapadas y cierres repetidos reconcilian solo ids explícitos dentro de la misma conversación. Una respuesta pendiente puede completarse con el mismo id y un snapshot pendiente tardío no revierte el resultado confirmado. Los mensajes sin id o con ids distintos permanecen separados aunque tengan el mismo texto y fecha.

La correlación por id precede a las guardas de contexto del historial legado; no hay migración ni ids inferidos. Se conservan los controles de target, conversación y respuesta tardía. Los cuerpos nuevos mantienen `textTranslated ?? content` sin extraer una síntesis de la consola. Las regresiones de identidad están en `chat-engine/message-identity.test.ts`; el render comprueba documentos, código, planes completos, aprobaciones y apertura/cierre de síntesis explícitas.

### Auxiliares de módulos

Los diálogos auxiliares de las vistas declaran `data-aux-drawer` y regiones
explícitas `data-aux-header`, `data-aux-body`, `data-aux-footer` y, cuando corresponde,
`data-aux-form`. El formulario conserva sus controles y botones; solo su cuerpo
se desplaza. `ModalNavbar` y `ModalShell` comparten las regiones de presentación.
Los anchos originales y las excepciones de editores/visores se conservan.
Mover mensaje captura cuenta/UID/origen, permite buscar destinos y exige
confirmación. Un fallo conserva la selección; ocultar o desmontar el módulo
invalida la petición de interfaz sin repetir movimientos. No cambia la API.
QA reproducible con datos simulados: `scripts/qa-auxiliary-drawers.mjs` y
`scripts/qa-auxiliary-modules.mjs`.

El catálogo GitHub inicia su búsqueda pública sin esperar al estado de copias y
preferencias del target; un fallo de estado se informa sin bloquear resultados.
Las categorías se leen del JSON de la propia vista, sin depender del orden de
inicialización de globals. QA con controlador real y API simulada:
`node scripts/qa-module-drawers.mjs --repository-controller`.

NGINX reúne servicio, rendimiento, diagnóstico de sitio y renovación HTTPS en
Resumen. Sitios conserva su tabla; Tráfico sigue reservado a administradores.
Las entradas antiguas de Servicio/Rendimiento abren Resumen. El diagnóstico
general se registra en herramientas del topbar, inmediatamente antes de Configuración.
Resumen alinea las columnas de servicio/sitios/HTTPS y rendimiento; nginx.conf
ocupa una fila de ancho completo debajo, con separación uniforme entre tarjetas;
las acciones de sitios y el envío de rendimiento pertenecen a sus tarjetas. Logs ocupa el alto restante
y suspende su refresco al salir de la pestaña o esconder el módulo. Rendimiento
conserva los valores editados entre pestañas y vuelve a leerse tras aplicar.
QA con controlador real y API simulada: `node scripts/qa-module-drawers.mjs --nginx-controller`.

### Superficies de contenido de módulos

`ModuleContent` aplica a las vistas del registro el patrón de Correo → Filtros de
spam: margen exterior único de 40 px (>=1024 px) / 32 px, tarjeta exterior con
16 px de relleno y tarjetas interiores con 12 px; separación entre grupos de
12 px. Bordes, fondos y radios pertenecen al tema. `ModuleCard` permite declarar
nuevos grupos sin títulos automáticos. Las vistas heredadas conservan sus nodos,
IDs y eventos y reciben las mismas superficies mediante atributos de layout.
Las pestañas mixtas limitan el modo de tabla a su propio viewport; las tarjetas y
formularios hermanos conservan borde y relleno. Las pestañas puramente tabulares
siguen a ancho completo. QA con cuerpo real: `--spacing-audit`.

Archivos conserva por dentro su buscador, árbol, pestañas y diálogos originales.
No participa en `ModuleContent` ni en la normalización de tarjetas y espacios.

La revisión de contenido `--content-review` recorre todas las vistas y paneles
semánticos del cuerpo, guarda capturas y un informe en `.cache`, y comprueba
campos fuera de formularios, contenedores, margen exterior real, desbordamiento y
formato nativo de tablas. La fixture monta también el footer IA del host.
`--mail-controller` prueba navegación, consulta de entregas, filtros y columnas
con el controlador real y API simulada. Los campos fuera de `<form>` y los bloques
de código junto a tablas también determinan una pestaña mixta; los grupos de
botones no se usan como tarjeta exterior. Los wrappers de pestañas trasladadas al
topbar se colapsan sin alterar los nodos ni sus listeners.

Module configuration drawers use the same frame: `DrawerNav` (left menu; a floating
button with a dropdown at 1024 px and below) and the active section in the title bar.
Never write the `<nav>` by hand: leave room for the button at the end of the scroll. Keep their IDs, events and responsive labels.
Main content normalization must exclude `dialog`, `[data-lxp-module-settings]`
and `[data-view-settings-modal]`, including portalled React settings. Shared
auxiliary drawer padding must not affect module settings. Validate settings
separately with `scripts/qa-module-drawers.mjs --settings-audit` and
`--react-settings-audit` for Chat/Assistant portal navigation.

El menú lateral de módulos del workspace actúa como lanzador: ningún módulo ni
submenú mantiene estado seleccionado o `aria-current`, aunque su drawer esté
abierto. La carga inicial SSR y la reconstrucción de módulos instalados conservan
este comportamiento en escritorio y móvil; hover y foco siguen disponibles.

Files and Terminal have no title bar or left menu on desktop: one bar holds their
tabs, settings and close. Tablet and phone use the shared frame. Keep their edge-to-edge
workspaces, live tab controls and mobile navigation. They must never use
ModuleContent cards, spacing normalization or individual native-control
extraction. Use hasOwnModuleLayout for these exclusions.

Las nuevas sesiones de Terminal usan el directorio predeterminado del servidor,
sin heredar la carpeta activa ni rutas guardadas de Files. Navegar por Files no
envía comandos `cd` a terminales abiertas. La reconexión conserva únicamente el
directorio propio conocido de la sesión; las peticiones explícitas de directorio
siguen disponibles para los flujos que las necesitan.

Terminal muestra un spinner accesible centrado dentro de `terminal-container`
desde el montaje React, durante la carga diferida, preflight y conexión de PTY.
El controlador comparte ese indicador y lo retira al estar listo, re-adjuntar o
fallar. Reintentos vuelven a mostrarlo; no ocupa el topbar ni el panel lateral,
y respeta movimiento reducido sin añadir contenedores de presentación.

Terminal presenta los snippets como «Comandos guardados», conservando IDs,
almacenamiento y acciones. Editar/eliminar pertenecen a la fila del título;
el filtro de etiquetas no reserva texto ni espacio sin categoría. Historial
usa su propio layout de tabla a alto completo, con scroll de filas y paginación
visible para comandos, Codex y Claude; no activa el layout común del módulo.
