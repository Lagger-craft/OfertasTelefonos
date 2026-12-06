# Feature: github-pages-phone-comparison
Objective: host the static Spanish CLP refurbished-phone price dashboard on GitHub Pages and add catalog-backed side-by-side phone comparisons that include the Motorola Edge family.
Branch: `feature/phone-comparison-pages` | Delivery strategy: `ask-on-risk` | Test runners: `python3 -m unittest discover -s tests -v`, `node --test tests/dashboard-core.test.cjs` | Forecast: about 400 authored changed lines.

## Specs

- S1 (user request, verbatim from L1): “Necesito tu ayuda amigo, puedes clonar
  el repo que tengo sobre ofertas de telefono en mi cuenta de github y
  mejorarlo, tratar de hacer que funcione con github page y me sirva para mi
  cometido y que se pueda hacer comparativas con otros telefonos que yo desee.
  Uno de los que me interesa que este para comparar son de la marca de Motorla
  de la familia edge.” — improve the repository, make it work with GitHub
  Pages, and support comparisons with other phones the user wishes, with
  interest in a Motorola Edge-family phone among them.
- S2 (user decision, 2026-12-06): the Motorola model selected for the initial
  comparison support is the **Motorola Edge 40**.
- S3 (user decision, 2026-12-06, option “Elegir del catálogo”): comparisons
  draw phones from the supported catalog; manually entered phones are not part
  of the scope. This is the user's selected interpretation of “otros telefonos
  que yo desee”.
- S4 (implementation constraint — derived from the current repository state,
  NOT the user's original wording): the current README explicitly disallows
  GitHub Actions and automatic remote commits, so Pages hosting must not
  introduce either; `POST /api/run-search` exists only in the loopback server
  and cannot run on Pages, and the existing Python collector
  (`scripts/update_prices.py` plus its systemd timer) remains the local update
  path.
- S5 (user request, verbatim from L6, 2026-12-06): “Pero en un caso que se
  pueda hacer gracias a una api y que alla alguna gratuita que me sirva para
  comparar los precioss seria fantastico. Y si es compatible usar apis en github
  pages mejor aun.” — a conditional preference for a free price API usable
  directly from GitHub Pages. Resolved research/decision (2026-12-06,
  parent-bounded research): no suitable free, keyless, real-price API for
  Chile/CLP + Motorola Edge 40 + direct GitHub Pages browser use was verified;
  keyless sample APIs (DummyJSON/Fake Store) are not actual offers, and
  real-price APIs found either require private keys, prohibit browser calls, or
  require a proxy that GitHub Pages cannot host — no API key may be put in
  public JS. Safe scope chosen now: GitHub Pages serves the committed price
  snapshot and comparison UI; the existing local collector remains the update
  path; do not make a direct browser API call, do not integrate unverified
  direct merchant feeds, do not introduce GitHub Actions/automatic commits, and
  document the live-search limitation accurately. This is an implementation
  decision, not a claim that no API could ever be built.

## Tasks

| ID | Spec | Route | Status | Depends on | Commit |
|----|------|-------|--------|------------|--------|
| T1 | S1, S4, S5 | gentle-ai-worker | done | — | see L11 |
| T2 | S1, S2, S3 | inline (delegation refused by runtime) | done | T1 | 527a00a |

- **T1 — Pages-compatible static snapshot dashboard + tests/docs**: make the
  dashboard work when served from GitHub Pages, reading the committed price
  snapshot and rendering the comparison UI. `POST /api/run-search` exists only
  in the loopback server and cannot run on Pages, so the hosted page makes no
  direct browser API call and does not offer live search; the existing Python
  collector (`scripts/update_prices.py` + systemd timer) and the local-server
  BUSCAR AHORA search remain the update path, unchanged (S4/S5). Document the
  live-search limitation accurately. The tests/docs updates remain planned:
  `tests/test_update_prices.py`
  (`test_project_remains_local_without_remote_automation`) currently bans the
  string “GitHub Pages” in README — keep banning GitHub Actions workflows and
  automatic remote commits while allowing GitHub Pages hosting documentation.
  Verify with the current test commands: `python3 -m unittest discover -s
  tests -v` and `node --test tests/dashboard-core.test.cjs`.
  Risk: item 5 (supporting the GitHub Pages deployment/runtime environment).
- **T2 — Catalog-backed selectable comparisons with Motorola Edge 40 +
  tests/docs** (depends on T1): let the user select comparison phones from the
  supported catalog (the user's chosen option “Elegir del catálogo”, not
  manually entered phones) and support the Motorola Edge 40 from the Motorola
  Edge family; cover the behavior with tests and update docs, verified with the
  same two test commands.

## Log

- L1 (verbatim original request): “Necesito tu ayuda amigo, puedes clonar el
  repo que tengo sobre ofertas de telefono en mi cuenta de github y mejorarlo,
  tratar de hacer que funcione con github page y me sirva para mi cometido y
  que se pueda hacer comparativas con otros telefonos que yo desee. Uno de los
  que me interesa que este para comparar son de la marca de Motorla de la
  familia edge.”
- L2 (2026-12-06): repository URL confirmed:
  `https://github.com/Lagger-craft/OfertasTelefonos`.
- L3 (2026-12-06): user selected the Motorola Edge 40 as the initial Motorola
  model for comparison.
- L4 (2026-12-06): user chose the option “Elegir del catálogo”: comparisons
  use phones from the supported catalog, not manually entered phones.
- Context evidence (current exploration, not user wording): the dashboard is a
  static Spanish CLP refurbished-Samsung price dashboard; price collection is
  local via Python and `POST /api/run-search` exists only in the loopback
  server; the README says no GitHub Actions / no automatic remote commits;
  tests currently forbid GitHub Pages mentions; test runners are
  `python3 -m unittest discover -s tests -v` and `node --test
  tests/dashboard-core.test.cjs`. The S4 hosting limitation is stated as an
  assumption/implementation constraint derived from this evidence, not as the
  user's original wording.
- L5 (new scope preference, date not supplied): a free price API usable
  directly from GitHub Pages would be preferable. Feature-document writing is
  paused pending updated bounded instructions; S4 and T1 were revised to
  withdraw the assumption that the local collector is the only price source or
  that no API is in scope. Read-only API feasibility check (browser
  `Origin: https://lagger-craft.github.io`, GET only, no credentials):
  `GET /products.json?limit=1` returned HTTP 200 with
  `access-control-allow-origin: *` on all four configured sources (reusecl,
  bogedaoportunidades, dlphone, comprala), so browser-direct reads from GitHub
  Pages are CORS-feasible; an OPTIONS preflight to
  `https://d8f7f8-76.myshopify.com/api/ucp/mcp` also returned
  `access-control-allow-origin: *` with POST allowed. Caveats: any UCP/MCP
  browser call still requires the truthful public `UCP_AGENT_PROFILE_URL` per
  README, and no third-party price-API candidate has been named yet.
- L6 (2026-12-06, verbatim): “Pero en un caso que se pueda hacer gracias a una
  api y que alla alguna gratuita que me sirva para comparar los precioss seria
  fantastico. Y si es compatible usar apis en github pages mejor aun.”
- L7 (2026-12-06): parent-bounded research decision — no suitable free,
  keyless, real-price API for Chile/CLP + Motorola Edge 40 + direct GitHub
  Pages browser use was verified. Keyless sample APIs (DummyJSON/Fake Store)
  are not actual offers; real-price APIs found either require private keys,
  prohibit browser calls, or require a proxy GitHub Pages cannot host; no API
  key may be put in public JS. Evidence retained from the read-only check:
  `https://reusecl.myshopify.com/products.json?limit=1`,
  `https://bogedaoportunidades.myshopify.com/products.json?limit=1`,
  `https://dlphone.cl/products.json?limit=1`,
  `https://comprala.cl/products.json?limit=1` each returned HTTP 200 with
  `access-control-allow-origin: *` for a Pages Origin, and an OPTIONS
  preflight to `https://d8f7f8-76.myshopify.com/api/ucp/mcp` allowed POST
  with `access-control-allow-origin: *` — this proves only current CORS
  reachability, not source terms, a stable API contract, or Motorola Edge 40
  coverage. Decision: GitHub Pages serves the committed price snapshot and
  comparison UI; the existing local collector remains the update path; no
  direct browser API call, no unverified merchant feed integration, no GitHub
  Actions/automatic commits; document the live-search limitation accurately.
  Implementation decision, not a claim that no API could ever be built.
- L8 (2026-12-06): T1 transitioned from `pending` to `in_progress` for the
  GitHub Pages static-snapshot dashboard work; Risk: item 5 (supporting the
  GitHub Pages deployment/runtime environment) recorded for T1.
- L9 (2026-12-06): copy correction — `index.html` and the static message in
  `dashboard-core.js` now describe the static edition conditionally (“la
  versión estática (por ejemplo, GitHub Pages)”) instead of implying the site
  is already published; behavior unchanged.
- L10 (2026-12-06): `index.html` `#pages-note` copy refined — “Para actualizar
  el snapshot publicado” replaced with conditional guidance to prepare an
  updated snapshot for Pages, with precise local refresh steps
  (./start-website.sh + BUSCAR AHORA, `python3 scripts/update_prices.py`, or
  the daily timer) before publishing `data/price-history.json`; behavior
  unchanged.
- L11 (2026-12-06): T1 committed on `feature/phone-comparison-pages` in this
  commit (250 insertions, 1 deletion across README.md, dashboard-core.js,
  index.html, script.js, tests, and this task doc). Both suites pass before
  commit: `python3 -m unittest discover -s tests` → 74 tests OK; `node --test
  tests/dashboard-core.test.cjs` → 19 tests pass (includes the new static
  Pages and loopback live-search cases). User requested push + GitHub Pages
  test and a portfolio URL update; pushing and enabling Pages is now the
  delivery step under user authorization.
- L12 (2026-12-06): T1 slice commit final hash: 233be47 (the Pages
  compatibility change; the two small docs corrections are separate
  commits). Review follow-up: L11/L12 dates and the insertion count were
  corrected here after review finding R2-002.
- Engram mirror note: the project-scoped mirror
  `odd/github-pages-phone-comparison/tasks` (locator
  `odd/tasks/github-pages-phone-comparison.md`) is PENDING because `mem_save`
  is unavailable in this session; it has not been saved.
- L13 (2026-12-06): delivery done under explicit user request — pushed
  `feature/phone-comparison-pages` and fast-forwarded `main` to b927d09 on
  origin; enabled GitHub Pages via API (source `main`, path `/`, legacy
  build; no GitHub Actions). Live at
  https://lagger-craft.github.io/OfertasTelefonos/ (index 200, snapshot
  `data/price-history.json` 200). Portfolio card updated + pushed
  (Lagger-craft/portfolio 2327539). Native review approved this slice
  (lineage review-b8126dfde8ab2cda, acknowledged); T2 remains pending.
- L14 (2026-12-06): T2 implemented inline (writer delegation was refused by
  the runtime for this unit; the change fits one session). Core: new
  `COMPARISON_CATALOG` (4 tracked Samsung + `motorola_edge_40`),
  `COMPARISON_DEFAULT`, pure `comparisonSelection(ids)` in dashboard-core.js;
  script.js builds a checkbox picker (`#comparison-picker`, aria-label
  "Elegí qué teléfonos comparar") and re-renders `#model-comparison` from the
  selection only — no new fetches (S3 catalog-only, Pages-safe). Motorola Edge
  40 is spec-only: chip/battery verified against Motorola's published spec
  sheet values (Dimensity 8020, 4400 mAh, 6.55" pOLED 144 Hz, launched 2023-03;
  cross-checked via search results pointing to GSMArena/PhoneArena/GSMchoice —
  direct fetches to gsmarena/kimovil/phonearena/motorola.com were blocked or
  500 from this machine, so no source page was archived); `security_until`
  left null with "Sin dato confirmado" render because no dated Motorola
  security pledge for the Chilean Edge 40 was verified. Untracked phones show
  "Sin seguimiento de precios en el snapshot". Tests: 3 new node tests +
  `test_comparison_picker_present_and_documented` (RED first, then 75 python
  OK / 22 node pass); a scratch DOM harness in /tmp (not committed) exercised
  the real script.js wiring: 5 chips render, defaults = 4 tracked, checking
  Edge 40 adds its row with the untracked/sin-dato cells, empty selection
  shows the fallback row. Section heading is now generic ("Compará los
  teléfonos que elijas").
- L15 (2026-12-06): T2 slice commit final hash: 527a00a (this docs record is
  the separate follow-up).
- L16 (2026-12-06): T2 published — pushed 5c837cc to origin main and
  feature branch; GitHub Pages rebuilt and live
  https://lagger-craft.github.io/OfertasTelefonos/ verified: served
  index.html/script.js/dashboard-core.js byte-identical to the repo and
  contain the comparison picker. Portfolio card now leads with the Pages URL
  (commit 2327539→899c63a on Lagger-craft/portfolio main).
