# Saas web redesign

Rehacer la web del proyecto con la dirección visual de la landing `01-saas-dark.html`
(oscura, tipo SaaS): la página principal muestra precios y una subpágina nueva
concentra la comparación de rendimiento, manteniendo los enlaces vivos a tiendas.

## Specs

- **S1** — «Me gusto la primera landing pages de saas-dark.html»: toda la web adopta
  la dirección visual de `landing-pages-mockups/01-saas-dark.html` (fondo casi negro,
  acentos violeta/cian, tarjetas con borde sutil, tipografía de sistema).
- **S2** — «la idea esque muestre los precios»: la página principal muestra precios:
  franja de presupuesto (tope de compra / tope estirado), mejor precio por modelo y
  los gráficos de historial semanal.
- **S3** — «alla una subpagina que permita comparar el rendimiento de los telefonos»:
  existe una subpágina (archivo `.html` aparte, servida por el servidor estático)
  que aloja el duelo de rendimiento completo: pantalla, batería y carga, cámaras,
  actualizaciones, seguridad hasta, benchmark y precio local.
- **S4** — «Hay que reacher la web enterta asi que podemos rehacer la web de este
  proyecto»: se puede rehacer la web completa (HTML/CSS), sin tocar el recolector
  ni los datos.
- **S5** — «eso si me gustaria mantener los links a paginas que muestran el precio en
  tiempo real como las tiendas oficiales y las que venden telefonos reacondicionados»:
  se mantienen los ocho enlaces vivos exactos (`<a class="link-button" href="https:…">`)
  del abanico —Reuse, Bodega Oportunidades, Falabella, Movistar, SmartDeal, Reacondi
  S23, Reacondi S23 FE, Ofertitas— y los enlaces de oferta con allowlist del duelo.

- **S6** — «que todos muestren su procesador»: todo dispositivo seleccionable en
  el duelo muestra su procesador en el encabezado de su tarjeta, con valor
  respaldado por la fuente del catálogo — sin "Sin dato confirmado" en ningún
  modelo del catálogo.
- **S7** — «se decida cual es el mejor de los dispositivos que se esten
  comparando»: la subpágina decide y muestra cuál es el mejor de los
  dispositivos comparados, derivado solo de las áreas que el catálogo respalda
  (sin benchmarks inventados) y con empate honesto cuando corresponda.

- **S8** — «Se puede agrear la comparativa entre samsung dex y smart connect,
  ya que quiero saber los puntos fuertes y debiles de cada uno»: la subpágina
  incluye una comparativa Samsung DeX vs Motorola Smart Connect con puntos
  fuertes y débiles de cada uno, con hechos respaldados por fuentes oficiales
  (sin inventar capacidades ni cifras).

- **S9** — «falta corregir los links de los bootones ya que algunos quedan en
  pantalla en negro»: todos los enlaces y botones de ambas páginas deben verse
  sobre el fondo oscuro (contraste visible; ningún texto negro sobre negro).
- **S10** — «estaria bueno que se viera el precio que se consiguen al dia de
  hoy y se vayan actualizando de todos los telefonos que muestra la web»: la web
  muestra el precio vigente de TODOS los modelos del catálogo (no solo los cuatro
  del Samsung del strip) y los datos se refrescan solos en la página mientras
  exista una captura más nueva, con la fecha a la vista y sin inventar precios.

- **S11** — «Falta la opcion paraque al presionar encima del telefono que tenga
  el precio me lleve a la web de donde esta ese producto con el precio
  reflejado»: cada fila del tablero de precios con precio vigente es un enlace
  que abre la página de la tienda de ESA oferta (mismo precio mostrado), con
  URL validada por la allowlist única; las filas sin oferta válida siguen sin
  enlace.

- **S12** — «ahora flata que tambien haga la verificacion si el producto esta
  agotado o no. ya que no me sirve ver el precio si al entrar el producto esta
  agotado»: las filas enlazadas del tablero verifican la disponibilidad real en
  la tienda antes de que el usuario entre, y muestran un chip Disponible /
  Agotado / Sin verificar con hora; la verificación es "unknown" honesto cuando
  la tienda no lo permite, y no existe en la versión estática.

## Tasks

- **T1** · S1,S2,S4 · inline · (commit: 500a018) — Reescribir `styles.css` con la
  dirección saas-dark conservando todos los hooks que consumen `script.js` y el JS
  del duelo (ids de secciones, clases de gráficos inyectadas, tabla de ofertas).
- **T2** · S1 · inline · (commit: 500a018) — Reestilizar `comparison.css` al tema
  oscuro: conservar `.duel-shell` y no tocar los selectores legacy vetados por
  `tests/dashboard-core.test.cjs`.
- **T3** · S2,S4,S5 · inline · (commit: edac12f) — Rediseñar `index.html` enfocado
  en precios: conservar los ids preservados y el texto exigido por los tests, los
  ocho enlaces vivos, y apuntar la comparación a la subpágina.
- **T4** · S3 · inline · (commit: edac12f) — Crear `comparacion.html` con el shell
  del duelo completo (mismo marcado exigido por los tests) y sus scripts, servido
  desde la raíz por `scripts/website_server.py`.
- **T5** · S3,S4 · inline · (commit: edac12f) — Actualizar las aserciones
  estructurales de `tests/dashboard-core.test.cjs` (y el picker de
  `tests/test_update_prices.py`) para leer la subpágina con la misma rigurosidad
  (mismos ids, roles, textos y orden de scripts).
- **T6** · S1-S5 · inline · (commit: edac12f) — Correr las suites node y python,
  servir localmente y verificar visualmente ambas páginas.

- **T7** · S6 · (commit: 023241c) — Completar el procesador (`spec.chip`) de
  todos los modelos del catálogo con valor y fuente verificados, y garantizar
  que la tarjeta del duelo lo renderice para todos.
- **T8** · S7 · (commit: 023241c) — Agregar el veredicto "mejor de los
  comparados" al duelo (ganador global por áreas respaldadas, empate honesto)
  con sus tests.

- **T10** · S8 · (commit: 3306b2d) — Sección DeX vs Smart Connect en
  `comparacion.html` (fortalezas/debilidades de cada uno, fuentes oficiales
  enlazadas) + test estructural y suites.

- **T12** · S9 · (commit: d07520e, causa raíz de caché: c111c2a) — Auditoría de contraste de enlaces y
  botones en ambas páginas + corrección de los que quedan en negro.
- **T13** · S10 · (commit: d07520e) — Tablero de precios de todos los
  modelos del catálogo en `index.html` con helper en `dashboard-core.js`,
  refresco automático de datos y sus tests.

- **T15** · S11 · (commit: 53921be) — Enlaces de fila del tablero a la tienda
  de la oferta con allowlist única movida a `dashboard-core.js` y tests.

- **T17** · S12 · (commit: f783f11) — Endpoint `GET /api/stock-check` en
  `scripts/website_server.py` con guard SSRF (allowlist de hosts de salida,
  https, redirects validados, timeout/tope de bytes, caché 15 min, throttle)
  y parsers Shopify `.js` / JSON-LD + tests python.
- **T18** · S12 · (commit: ced2cdb) — Chip de estado de stock en las filas
  enlazadas del tablero (`script.js` + `styles.css` + pines de test).
- **T19** · S12 · (commit: f783f11 + ced2cdb) — Suites + verificador independiente por
  ítem de riesgo de seguridad + check live + commits.

## Log

- **L1** — Petición original del usuario, verbatim: «Me gusto la primera landing
  pages de saas-dark.html y la idea esque muestre los precios y alla una subpagina
  que permita comparar el rendimiento de los telefonos. Hay que reacher la web
  enterta asi que podemos rehacer la web de este proyecto, eso si me gustaria
  mantener los links a paginas que muestran el precio en tiempo real como las
  tiendas oficiales y las que venden telefonos reacondicionados.»
- **L2** — Evidencia (exploración): los tests anclan `#duel-comparison` a
  `index.html` (tests/dashboard-core.test.cjs:487-558, :908-914, :1280-1299) y
  fijan los ocho URLs vivos exactos (:1215-1235); `scripts/website_server.py:50-73`
  sirve cualquier `.html` de la raíz sin allowlist; los `mount*` del duelo son
  no-op sin `#duel-comparison` (comparison-ui.js:431-435, comparison-page.js:346).
- **L3** — Decisión: split limpio — `index.html` = precios + abanico en vivo +
  guía; `comparacion.html` = duelo de rendimiento; las aserciones estructurales
  del duelo se mueven a leer la subpágina con igual rigurosidad (sin aflojar
  ids, roles, textos ni orden de scripts).
- **L4** — Fronteras de commits (registro exigido por el tamaño de slice):
  slice 1 = `500a018` (`styles.css` + `comparison.css`, reescritura completa de
  hojas de estilo, 944 líneas, verde con el HTML/tests previos); slice 2 =
  `index.html` + `comparacion.html` + tests + este documento — atómico porque
  los tests leen `comparacion.html` —, hash `edac12f`. Evidencia T6: `node --test tests/` 63/63 y
  `python3 -m unittest discover -s tests` 95/95 en verde, más check visual en el
  servidor local (hero, franja $340.000, gráficos con datos, duelo con 4 tarjetas
  y 4 ofertas con enlace a tienda).
- **L5** — Nueva petición del usuario, verbatim: «de momento va bastante bien,
  lo que falta ver esque todos muestren su procesador y tambien se decida cual
  es el mejor de los dispositivos que se esten comparando.» → specs S6/S7 y
  tareas T7/T8.
- **L6** — Evidencia T7/T8: los 9 modelos del catálogo ya tenían `spec.chip`
  con fuente GSMArena; se agregó PROCESADOR como primera área de la tarjeta
  (cabecera conservada) y el veredicto en `duel-leader-summary`:
  `Mejor de los comparados: X · lidera N de T áreas` / `Empate: …` con `total`
  derivado de las áreas con badge (3), sin benchmarks inventados. Test nuevo
  de cobertura de chip para todo el catálogo. RED 3 → GREEN `node --test`
  64/64, `python3 -m unittest` 95/95; check visual en vivo (fila PROCESADOR
  primera + veredicto visible, `data-state=leader`). Commit `023241c`.
- **L7** — Nueva petición del usuario, verbatim: «Se puede agrear la
  comparativa entre samsung dex y smart connect, ya que quiero saber los puntos
  fuertes y debiles de cada uno.» → spec S8 y tarea T10.
- **L8** — Evidencia T10: sección `#convergencia` en `comparacion.html` con dos
  tarjetas (DeX / Smart Connect), listas de puntos fuertes y débiles basadas en
  documentación oficial (6 fuentes Samsung/Motorola/Lenovo enlazadas con
  `rel="noopener noreferrer"`), estilos `feature-list` aditivos en `styles.css`
  y test estructural nuevo. RED 1 → GREEN `node --test` 65/65,
  `python3 -m unittest` 95/95; check visual (nav "DeX vs Smart Connect",
  listas ＋/− y pie con fuentes). Commit `3306b2d`.
- **L9** — Nueva petición del usuario, verbatim: «falta corregir los links de
  los bootones ya que algunos quedan en pantalla en negro. Tambien estaria
  bueno que se viera el precio que se consiguen al dia de hoy y se vayan
  actualizando de todos los telefonos que muestra la web.» → specs S9/S10 y
  tareas T12/T13.
- **L10** — Evidencia T12/T13: auditoría de contraste por `getComputedStyle`
  en ambas páginas → todos los `a`/`button` con texto claro; el usuario ubicó
  el problema en los botones fantasma del hero (fondo transparente) →
  `.button-ghost` ahora `background: var(--panel)` + borde `#43435f` + hover
  cian. Tablero `#precios-hoy` con 9 filas (ej. "Galaxy S23 FE $299.990
  DENTRO DEL TOPE"), helper `priceBoardRows` (precio null honesto si no hay
  oferta), fetch del snapshot diario del día con fallback semanal, auto-refresh
  cada 10 min + visibility 5 min. Causa raíz descubierta en vivo: el navegador
  servía `script.js` viejo por heuristic caching → servidor local con
  `Cache-Control: no-cache` (c111c2a). RED 7 → GREEN `node --test` 72/72,
  `python3 -m unittest` 95/95. Commits `c111c2a` + `d07520e`.
- **L11** — Nueva petición del usuario, verbatim: «Falta la opcion paraque al
  presionar encima del telefono que tenga el precio me lleve a la web de donde
  esta ese producto con el precio reflejado.» → spec S11 y tarea T15.
- **L12** — Evidencia T15: allowlist única movida a `dashboard-core.js`
  (`safeOfferUrl` exportado) con `comparison-page.js` delegando en función
  literal; filas con oferta válida → `<a target="_blank" rel="noopener
  noreferrer">` con ↗ (ej. Galaxy S23 $314.990 → reuse.cl, misma variante),
  sin oferta → `<article>` "Sin oferta vigente". Los8 enlaces estáticos, los
  pines de script.js y la semántica de la allowlist siguen verdes. El snapshot
  diario 2026-12-07 ya existe y el tablero lo prefiere (nota "snapshot del
  día"). RED 5 → GREEN `node --test` 75/75, `python3 -m unittest` 95/95.
  Commit `53921be`.
- **L13** — Nueva petición del usuario, verbatim: «Funciona bien, ahora flata
  que tambien haga la verificacion si el producto esta agotado o no. ya que no
  me sirve ver el precio si al entrar el producto esta agotado.» → spec S12 y
  tareas T17/T18/T19.
- **L14** — Evidencia T17-T19: verificador independiente (gentle-ai-verify)
  → 5/6 PASS +1 MEDIUM (lock global sostenido durante I/O de red) + 2 LOW
  (`_http_get` sin revalidar, sin deadline total); corregido con locks
  por-URL, reserva de slot de throttle bajo lock y revalidación/deadline en
  `_http_get`. Hardening propio: 429 → `detail: rate_limited` + pausa global
  de10 min sin I/O (regla del collector: nunca reintentar). Evidencia live:
  host ajeno → 400 `host no permitido`; segundo call durante la pausa →5 ms
  sin red; stores hoy devuelven `429 local_rate_limited` (ventana por las
  corridas del collector) → chips muestran "Sin verificar" honesto con título
  "Verificado HH:MM"; los estados Disponible/Agotado están cubiertos por
  fixtures (Shopify variant + JSON-LD). Suites: `node --test`76/76,
  `python3 -m unittest`123/123 (RED1 → GREEN). Commits `f783f11` + `ced2cdb`.
