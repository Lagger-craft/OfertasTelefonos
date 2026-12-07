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

## Tasks

- **T1** · S1,S2,S4 · inline · (commit: 500a018) — Reescribir `styles.css` con la
  dirección saas-dark conservando todos los hooks que consumen `script.js` y el JS
  del duelo (ids de secciones, clases de gráficos inyectadas, tabla de ofertas).
- **T2** · S1 · inline · (commit: 500a018) — Reestilizar `comparison.css` al tema
  oscuro: conservar `.duel-shell` y no tocar los selectores legacy vetados por
  `tests/dashboard-core.test.cjs`.
- **T3** · S2,S4,S5 · inline · (commit: slice 2, este commit) — Rediseñar `index.html` enfocado
  en precios: conservar los ids preservados y el texto exigido por los tests, los
  ocho enlaces vivos, y apuntar la comparación a la subpágina.
- **T4** · S3 · inline · (commit: slice 2, este commit) — Crear `comparacion.html` con el shell
  del duelo completo (mismo marcado exigido por los tests) y sus scripts, servido
  desde la raíz por `scripts/website_server.py`.
- **T5** · S3,S4 · inline · (commit: slice 2, este commit) — Actualizar las aserciones
  estructurales de `tests/dashboard-core.test.cjs` (y el picker de
  `tests/test_update_prices.py`) para leer la subpágina con la misma rigurosidad
  (mismos ids, roles, textos y orden de scripts).
- **T6** · S1-S5 · inline · (commit: slice 2, este commit) — Correr las suites node y python,
  servir localmente y verificar visualmente ambas páginas.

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
  los tests leen `comparacion.html`. Evidencia T6: `node --test tests/` 63/63 y
  `python3 -m unittest discover -s tests` 95/95 en verde, más check visual en el
  servidor local (hero, franja $340.000, gráficos con datos, duelo con 4 tarjetas
  y 4 ofertas con enlace a tienda).
