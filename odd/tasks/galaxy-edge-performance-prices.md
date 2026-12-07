# Feature: galaxy-edge-performance-prices
Objective: redesign OfertasTelefonos around comparing performance between Samsung Galaxy S and Motorola Edge (Edge 40, 50, 60), showing sourced benchmark evidence, locally collected prices, and retained live retailer links, with daily dated price snapshots published to GitHub Pages.
Branch: `feature/phone-comparison-redesign` (based on `c97f27680bad2e0eab3191dcaf3326a6cb10fb80`) | Delivery strategy: `ask-on-risk` (default) | Test runners: `node --test tests/dashboard-core.test.cjs`, `python3 -m unittest discover -s tests -v` | Forecast: about 400 authored changed lines (advisory estimate, not a cap; this document grants no delivery authorization).

## Specs

- S1 (user request, verbatim from L1): "Amigo, podemos reacer la web, ya que el desing no esta siendo acorde con lo que busoo en la web de ofertastelefonos. Ya que quiero comparar el rendimiento entre telefonos de la gama galaxy S y motrola de la familia edge, Tambien que pueda mostrar los precios de manera local y en github pages se podria cachear algo de lo local que se hizo ese dia para tenerlo de referencia, ademas de seguir manteniendo los links para ver los precios en vivo con sus respectivas webs."
- S2 (user choice): the Motorola generations in scope are **Edge 40**, **Edge
  50**, and **Edge 60**; variants are included only where sources/data support
  them — no variant, spec, or benchmark value may be asserted without support.
- S3 (user requirement): performance evidence consists of benchmarks carrying
  citations/source labels; fabricated benchmark values are prohibited.
- S4 (user requirement): prices shown are locally collected prices.
- S5 (user requirement): live retailer links are retained; the existing
  allowlisted retailer links are preserved as-is.
- S6 (user requirement + established workflow assumption): publish daily dated
  price snapshots to Pages. The repository-JSON/manual-publishing mechanism
  and its reason (Pages cannot write back or persist server-side) are recorded
  as the already-established static-Pages workflow/assumption from prior
  project context — NOT a new user statement introduced by this request.
- S7 (established assumption): browser storage is not a shared Pages archive;
  snapshots must be repository JSON published to Pages, never browser storage.
- S8 (project rule): no GitHub Actions and no automatic pushes, consistent
  with the project's existing tests/rules.
- S9 (preservation): the existing local collector and the existing
  allowlisted retailer links remain supported and are preserved.
- S10 (design): design-system sync plus three comparison-focused visual
  alternatives (artboards) authored with the design skills; the user selects
  one alternative, and that selection is required before T4.
- S11 (delivery): work proceeds on `feature/phone-comparison-pages` under the
  default `ask-on-risk` strategy, verified with the two test runners named in
  the header; the ~400-line forecast is advisory, not a cap, and no delivery
  authorization is granted by this document.
- S12 (new human request, verbatim in L20; selected options in L21):
  modularize the project and clean up the old code by rebuilding the entire
  visible site on a new branch, removing only superseded visible UI while
  preserving the local collector, weekly/daily history, and live retailer
  links — no data or collector behavior is removed. Selected: `Toda la
  interfaz visible` (replace all visible panels, while preserving the local
  collector, weekly/daily history, and live retailer links) and `Abandonar
  T3 y seguir en unidades chicas`. Work proceeds on
  `feature/phone-comparison-redesign` (based on
  `c97f27680bad2e0eab3191dcaf3326a6cb10fb80`) in reviewable smaller work
  units with separate bounded commits; around-400-line slices are advisory,
  not a cap. The final visible UI still replaces all panels while preserving
  the local collector, weekly/daily history and the live retailer links; how
  it ships is staged: implementation runs through sequential bounded units
  that add the new comparison shell alongside the old dashboard (a temporary
  hybrid UI on `feature/phone-comparison-redesign` only — that transitional
  state is never published, consistent with S8), and the superseded panels,
  styles and script logic are removed in a later unit once the new shell is
  verified.

- S13 (new human request, verbatim in L45): fix the Motorola phones
  showing no component descriptions and add sourced hardware specs, so the
  duel compares which phone is stronger in each hardware area. The S2/S3
  rule still applies: every spec value needs a cited source; nothing is
  asserted without support, and benchmark numbers stay out (T2 blocked).
- S14 (delivery, L45 context): the previous publication authorization
  covered the bf9a645 update; publishing this change again is a separate
  push that will be requested from the user after the unit is verified.
## Tasks

| ID  | Specs        | Depends on                                    | Est. lines (advisory) | Status  |
|-----|--------------|-----------------------------------------------|-----------------------|---------|
| T1  | S1, S10      | —                                             | ~60                   | blocked |
| T2  | S1, S2, S3   | —                                             | ~100                  | blocked |
| T3  | S1, S4, S6, S7, S9 | —                                             | ~120                  | done |
| T4  | S1, S3, S4, S6, S7 | T3 (done)                                      | ~120                  | done |
| T5  | S1, S5, S9, S10, S12 | T4                                             | ~200-300              | done |
| T6  | S1, S4, S6, S7 | T5                                        | ~150-250              | done |
| T7  | S4, S5, S6, S7, S12 | T6 (done)                                | ~150-250              | done |
| T8  | S1, S3, S4, S5, S6, S7, S12 | T7 (done)                                  | ~150-250              | done |
| T9  | S1, S5, S9, S12 | T8 (done)                                   | ~200-300              | in_progress |
| T11 | S1, S2, S3, S13 | T9 (done), T10 (done)                        | ~200-300              | in_progress |
| T10 | S5, S9, S12 | T9 (done)                                   | ~100-200              | done |

Sequential dependencies: **T4 -> T5 -> T6 -> T7 -> T8 -> T9 -> T10**; T4 is **done** for its
implementation outcome (commit `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4`,
native assess `risk=medium`, `reviewDue=false`, `reviewDueReason=under_budget`
— no review capture was due; see L27); T5 is **done** for its implementation
outcome (commit `558d5e701521e55649e0f6a23c7d2c6dbf947f6d`, native assess
`risk=medium`, `nativeRisk=medium`, `reviewDue=false`,
`reviewDueReason=under_budget` — no review capture due, no approval claimed;
see L33); T3's code/tests outcome is done (see
L19, L23, L24) with native review of `c97f276` abandoned by the user, not
approved; T2 stays blocked on unavailable benchmark sources and decoupled
(see L16/L17) — benchmark values remain absent until T2 source evidence is
available, and T2 does not block the empty/no-source rendering owned by T8;
T1 stays blocked only on the unavailable canvas (the selected
`01-duel-split` remains); T6 is done for its adapter outcome (commit
`235e656206a97647d1d6449415ec48c1139a37ff`, native assess `risk=medium`,
`nativeRisk=medium`, `reviewDue=false`, `reviewDueReason=under_budget` — no
review capture was due on parent `6ed96690ae5b88d97d66a1afa854876b137a9d61`;
see L36/L37); T7 is in_progress as the standalone page-controller
component: its page module and isolated tests are committed as
`e21f87bb84d2d3b32f818db00dad7e1c1b6e977c`, pending the native assess
(L41); T8 stays pending to wire that controller into the hybrid shell
(index script order, date control, price and offer rows, legacy
safeOfferUrl delegation, README, L38) — its shell integration is the
separate uncommitted draft in `index.html`, `script.js`, `README.md` and
`tests/dashboard-core.test.cjs` (L41); T9 stays
pending until T8's wiring is verified,
so the temporary hybrid UI is retired only after that verification; T10
stays pending as the follow-up asset cleanup that runs only after
public-reference checks show no other consumers (L34). T4, T5, T6, T7, T8,
T9 and T10 run on `feature/phone-comparison-redesign` as separate bounded
commits.

- **T1 — design-system sync + three comparison-focused visual alternatives**:
  sync with the project design system and author three comparison-focused
  visual alternatives (artboards) using the design skills, each showing the
  Samsung Galaxy S vs Motorola Edge cross-family comparison framing. The user
  selects one alternative; that selection is a precondition for T4. Est. ~60
  authored changed lines (advisory).
- **T2 — sourced benchmark catalog/data + tests**: build the benchmark
  catalog/data covering Samsung Galaxy S and Motorola Edge 40, 50, 60, every
  value carrying a citation/source label; include variants only where
  sources/data support them; never fabricate a benchmark. Add tests asserting
  the citation/source-label presence and the no-fabrication rule. Est. ~100
  authored changed lines (advisory). Depends on: —. Status: **blocked** —
  evidence gap recorded in L16; no source pages or scores are verified, so
  no benchmark values may be asserted.
- **T3 — local collector support for Edge prices + immutable daily JSON
  snapshots + tests/docs**: extend the existing local collector (S9) to
  collect Edge-family prices and emit immutable, dated daily JSON snapshots
  suitable for repository publishing to Pages (S6/S7), with tests and docs.
  Est. ~120 authored changed lines (advisory). Depends on: — (decoupled from
  T2 per L17: local price collection and daily snapshot generation use the
  user-selected base generations and the existing Edge 40 ID independently
  of benchmark score data; no variants may be invented). Status: **done**
  for the code/tests outcome — parent full Python suite `Ran 95 tests ...
  OK`, independent verifier met S4/S6/S7/S9 and Risk item 4 with residual
  advisories, commit `c97f27680bad2e0eab3191dcaf3326a6cb10fb80`. Native
  review of `c97f276` was abandoned by the user after host timeouts, not
  approved (`reason=operator_disposition`, `actor=pi`, committed; no review
  approval).
- **T4 — modular comparison data, snapshot reader, and empty benchmark
  states**: modularize the comparison data handling, the weekly/daily
  snapshot reader, and the empty benchmark/no-source states (never
  fabricated scores; benchmark values remain absent until T2 source
  evidence is available) on `feature/phone-comparison-redesign`, as a
  separate bounded commit from T5. Verify with `node --test
  tests/dashboard-core.test.cjs` and `python3 -m unittest discover -s tests
  -v`. Est. ~120 authored changed lines (advisory). Depends on: T3 (done).
  ODD work-unit commit `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4` (590
  authored changed lines; see L26/L27). Status: **done** for the
  implementation outcome — the native assess on parent
  `c97f27680bad2e0eab3191dcaf3326a6cb10fb80` returned `risk=medium`,
  `reviewDue=false`, `reviewDueReason=under_budget`, so no review capture was
  due (L27).
- **T5 — comparison shell/module added alongside the old dashboard (staged
  unit 1 of L29)**: add the modular comparison-first page shell/layout and
  its module using the selected `01-duel-split` design, with responsive and
  accessibility behavior, **alongside the existing dashboard, whose old UI
  behavior is preserved unchanged as the temporary hybrid state**; the old
  panels are not removed in this unit. Preserve the local collector,
  weekly/daily history and live retailer links — no data or collector
  behavior is removed, and the hybrid state is never published. Wiring
  local prices, benchmark states and links into the new shell belongs to
  the T7 page controller and its T8 integration (on top of the T6
  price-source adapter, L35/L38); retiring the superseded panels belongs to
  T9 and pruning their obsolete script/style assets belongs to T10. On
  `feature/phone-comparison-redesign` in its own bounded
  commit after T4. ODD work-unit commit `558d5e701521e55649e0f6a23c7d2c6dbf947f6d`
  (430 authored changed lines; see L31). Est. ~200-300 authored changed lines (advisory).
  Depends on: T4 (done). Status: **done** for the hybrid shell outcome —
  the native assess on that committed candidate returned `risk=medium`,
  `nativeRisk=medium`, `reviewDue=false`, `reviewDueReason=under_budget`,
  so no review capture was due and no review approval is recorded or implied
  (L32/L33).
- **T6 — modular weekly/daily price source adapter + date-path loader
  (replanned unit of L35)**: build the modular price-source adapter the
  comparison shell will consume: read the weekly `data/price-history.json`
  and resolve the user-selected daily
  `data/daily-snapshots/YYYY-MM-DD.json` reference through a date/path
  loader (`YYYY-MM-DD` validation to the direct dated file — **no
  manifest**, because GitHub Pages cannot enumerate directories; decision
  recorded in L34), validate absent/malformed daily snapshots through the
  T4 `readDailySnapshot` reader (honest no-data result, never partial or
  invented data), and select the honest price source with its
  loading/absent/invalid/error states — the weekly capture stays the
  default local-price source when no valid daily file exists — exposing the
  selected day's collection timestamp as data the shell can render. No DOM
  wiring in this unit; the daily file stays an immutable, read-only
  repository reference and the collector/weekly-history schema is untouched
  (S4/S6/S7/S9). Adapter tests and docs are included. On
  `feature/phone-comparison-redesign` in its own bounded commit after T5.
  Est. ~150-250 authored changed lines (advisory). Depends on: T5 (done).
  ODD work-unit commit `235e656206a97647d1d6449415ec48c1139a37ff` (473
  authored changed lines, adapter + tests; see L36). Status: **done** for
  the adapter outcome — partitioned from the observed ~920-line combined
  draft (L35) — with the native assess on that committed candidate
  returning `risk=medium`, `nativeRisk=medium`, `reviewDue=false`,
  `reviewDueReason=under_budget`, so no review capture was due (L36).
- **T7 — standalone page-controller component (replanned unit of L38)**:
  extract the standalone modular `comparison-page.js` page
  controller/data-state component from the combined T7 draft: it
  consumes the committed T6 `comparison-price-data.js` adapter (no
  duplicated weekly/daily path, loading or validation logic), keeps the
  presentation layer the shell will render — the honest
  loading/absent/invalid/error state copy, the weekly-default/daily
  selection data, the selected day's collection timestamp, the catalog/band
  offer selection, and the single `safeOfferUrl`/`sourceLabel` allowlist
  (S5 — no broadened hosts, no removed offers, no raw unsafe URLs) — and
  ships with its own **isolated test file**, separate from
  `tests/dashboard-core.test.cjs`. No shell integration in this unit: the
  index script tag/order, the date control and the price/offer row
  rendering belong to T8. T2 stays blocked, so no numeric benchmark value
  is added; the collector, the weekly/daily history and the live links
  stay untouched (S4/S5/S6/S7/S12). The T7 draft contained both the page
  module and the shell wiring; **T7 separated the module and its tests
  before T8 integrates them**: the T7 slice is now committed, while the
  integration draft (index script/order, date control, price/offer rows,
  legacy `safeOfferUrl` delegation, README and the eight-URL tests) stays
  separate and uncommitted for T8. **Risk: item 2 (the
  shared retailer URL allowlist is a trust boundary)** — the allowlist/URL
  validation is moved once and reused by both the new duel links and the
  legacy table links; the isolated T7 test file pins `safeOfferUrl`
  same-host/HTTPS/no-credentials/no-port behavior and unsafe-link
  non-exposure, while the eight static live-search URL byte-identity
  assertions belong to the separate T8 integration scope
  (`tests/dashboard-core.test.cjs`, not yet committed), and no trusted host
  was added. On `feature/phone-comparison-redesign` in its own bounded
  commit after T6: ODD work-unit commit
  `e21f87bb84d2d3b32f818db00dad7e1c1b6e977c` (parent
  `5841372ec9d20acad1abc56f3e7a2b906ead2010`; 727 authored changed lines,
  715 additions + 12 deletions; see L41). Est. ~150-250 authored changed
  lines (advisory). Depends on: T6 (done). Status: **in_progress** —
  pending the native assess of the committed slice; **no native approval
  is claimed**. The independent verifier required by the named Risk item 2
  ran with no blockers and Risk item 2 met (advisory in L40); T8/T9/T10
  stay pending and the uncommitted integration draft remains separate
  (L41).
- **T8 — wire the page controller into the hybrid shell (staged wiring
  unit of L38)**: integrate the T7 page controller into the T5 comparison
  shell: the `index.html` script tag and load order (adapter before page,
  page before the legacy script), the **user-selectable date input that
  defaults to the current local date**, the rendered weekly/daily price
  source including the selected day's collection timestamp, the price and
  live retailer offer rows through the existing `safeOfferUrl` allowlist
  with the current live URLs preserved exactly as they are (S5), the legacy
  `script.js` delegation to that single allowlist, the empty/source-aware
  benchmark cells that stay empty while T2 is blocked (unverified/no-source
  states only, never a numeric benchmark value), and the README wiring
  notes. Absent, malformed or failed snapshots fall back through the T6
  adapter's honest states; the legacy dashboard keeps behaving unchanged
  during the hybrid phase and the existing UI tests/contracts stay green
  (S1/S3/S4/S5/S6/S7/S12). Tests and docs are included in this unit;
  **nothing is committed and no T8 outcome is claimed** until that slice
  lands. On `feature/phone-comparison-redesign` in its own bounded commit
  after T7. Est. ~150-250 authored changed lines (advisory). Depends on:
  T7 (in_progress). Status: **pending**.
- **T9 — retire superseded visible markup and its styles (staged cleanup
  unit; renumbered by L38)**: after the new comparison shell is verified
  with T8's wiring in place, delete only the superseded visible dashboard
  markup and the styles that served it; the local collector, the weekly/
  daily history files and the allowlisted live retailer links stay
  untouched, so no data or collector behavior is removed (S5/S9/S12).
  Removing the obsolete frontend JS/CSS assets themselves belongs to T10
  (L34/L35/L38). Each staged unit is its own bounded commit and the hybrid
  transitional UI must never be published. On
  `feature/phone-comparison-redesign` in its own bounded commit after T8.
  Est. ~200-300 authored changed lines (advisory, mostly deletions).
  Depends on: T8 (pending). Status: **pending**.
- **T10 — remove obsolete frontend JS/CSS assets (final cleanup unit;
  renumbered by L38)**: a separate cleanup unit that removes obsolete
  frontend JS/CSS assets **only after public-reference checks prove they
  have no other consumers** (page markup, docs and served-page references
  checked first); it must never delete the collector, the weekly/daily
  history data or the allowlisted live retailer URLs (S4/S5/S9), and it
  ships as its own bounded commit on `feature/phone-comparison-redesign`
  after T9. Est. ~100-200 authored changed lines (advisory, mostly
  deletions). Depends on: T9 (pending). Status: **pending**.

Line estimates are authored changed lines and advisory only: tasks around 400
lines are guidance, not a cap. This document authorizes no delivery.

## Log

- L1 (verbatim original human message): "Amigo, podemos reacer la web, ya que el desing no esta siendo acorde con lo que busoo en la web de ofertastelefonos. Ya que quiero comparar el rendimiento entre telefonos de la gama galaxy S y motrola de la familia edge, Tambien que pueda mostrar los precios de manera local y en github pages se podria cachear algo de lo local que se hizo ese dia para tenerlo de referencia, ademas de seguir manteniendo los links para ver los precios en vivo con sus respectivas webs."
- L2 (selected option): Motorola generations Edge 40, 50 and 60; variants only
  where sources/data support them.
- L3 (selected option): performance evidence is benchmarks with
  citations/source labels; no fabricated values.
- L4 (selected option): show locally collected prices; retain live retailer
  links; existing allowlisted retailer links preserved.
- L5 (selected option, status note): publish daily dated price snapshots to
  Pages via repository JSON/manual publishing because Pages cannot write back
  or persist server-side — the manual-publishing detail is the
  already-established static-Pages workflow/assumption from prior project
  context, not a new user statement.
- L6 (selected option): browser storage is not a shared Pages archive;
  snapshots live in repository JSON.
- L7 (selected option): no Actions / automatic pushes, consistent with the
  project's existing tests/rules.
- L8 (selected option): delivery strategy `ask-on-risk` (default) on branch
  `feature/phone-comparison-pages`; test runners `node --test
  tests/dashboard-core.test.cjs` and `python3 -m unittest discover -s tests
  -v`.
- L9 (selected option): three T1 visual alternatives are produced; the user
  selection of one alternative is required before T4 starts (selection not yet
  made).
- L10 (selected option): forecast about 400 authored changed lines — advisory,
  not a cap; no delivery authorization granted.
- L11 (T1 status): T1 moved from planned to in_progress for the design-system
  sync and the three comparison artboards.
- L12 (T1 design): synced `design/system.md` and `design/system.html` from
  `styles.css` plus the five authorized sibling CSS sources, and authored
  `design/galaxy-edge-comparison/` with `01-duel-split.html`,
  `02-evidence-ledger.html` and `03-decision-workbench.html` (+ `design.json`);
  the user selects one artboard before T4, the others stay as alternatives.
- L13 (T1 status): T1 moved from in_progress to blocked. The design-system
  sync and the three artboards exist, but the parent Gentle Design canvas
  resolves the parent root `/home/lagger/Documents/GitHub`, not the nested
  repository `/home/lagger/Documents/GitHub/OfertasTelefonos`, and `open`
  returns `No designs in design/ yet`; the artboard choice remains the human's.
- L14 (T2 status): T2 moved from planned to in_progress — public
  benchmark-source validation is now underway (no benchmark data verified
  yet).
- L15 (selected option): the human's artboard decision, verbatim: `01 — Duel
  split` (value `01-duel-split`).
- L16 (T2 status): T2 moved from in_progress to blocked. Evidence gap:
  project/local checks found no benchmark scores beyond an existing
  qualitative S23 FE note; DuckDuckGo returned HTTP 202 with no links, Bing
  returned irrelevant local-retailer results, Brave returned HTTP 429,
  Google returned HTTP 200 but zero parsed result links, and direct
  Geekbench Browser endpoints returned HTTP 403. No source pages or scores
  were verified; none may be claimed until T2 is unblocked.
- L17 (T3 status/plan change): T3 moved from planned to in_progress and its
  dependency on T2 was removed — local price collection and daily snapshot
  generation can use the user-selected base generations and the existing
  Edge 40 ID independently of benchmark score data, with no variants
  invented. Consequently T4 now depends on T3 (plus the selected artboard
  `01-duel-split`) rather than on T2 → T3, and may display empty
  benchmark/no-source states until T2 is unblocked — never fabricated scores.
- L18 (T3 status): T3 remains in_progress — the final collector code ships
  race-safe atomic no-replace daily snapshots and conservative Edge model
  classification with recognized metadata; the writer observed RED/GREEN,
  and the parent re-ran `python3 -m unittest discover -s tests -v` observing
  `Ran 95 tests ... OK`. The independent verifier reports T3 S4/S6/S7/S9 and
  Risk item 4 met, no blocker, with documented conservative-title
  false-negative advisories. Closure is pending the ODD work-unit commit and
  the native assess on the committed candidate: a native workspace assess
  could not include untracked files without an explicit declaration, although
  inspect with untrackedScope=exclude showed the exact three tracked T3
  paths (`scripts/update_prices.py`, `tests/test_update_prices.py`,
  `README.md`).
- L19 (T3 commit): `c97f27680bad2e0eab3191dcaf3326a6cb10fb80` is the T3
  slice boundary on `feature/phone-comparison-pages`; it contains 860
  authored changed lines (including the task spec plus code/tests/docs),
  exceeding the ~400-line advisory because collector behavior, tests and
  docs form one coherent unit — the forecast is advisory, not a hard cap.
  T3 remains in_progress pending the native assess of committed candidate
  `c97f27680bad2e0eab3191dcaf3326a6cb10fb80` against parent
  `02d739d76cf2fb80ef2ed8c19847b93a5f4bca19`. The Engram mirror remains
  pending/unavailable; not retried.
- L20 (verbatim new human request): "Haz revisiones acotadas para poder
  seguir trabajando. En esste caso como el proyecto es bastante grande se
  podria hacer modular y limpiar lo viejo, ademas de crear una nueva rama
  para evitar problemas con el cambio de la web."
- L21 (selected options): `Toda la interfaz visible` (replace all visible
  panels, while preserving the local collector, weekly/daily history, and
  live retailer links) and `Abandonar T3 y seguir en unidades chicas`.
- L22 (branch): the now-created `feature/phone-comparison-redesign` (based
  on `c97f27680bad2e0eab3191dcaf3326a6cb10fb80`) replaces
  `feature/phone-comparison-pages` for T4/T5; earlier logs keep the previous
  branch as recorded history.
- L23 (T3 disposition/abandon record): native review of `c97f276` was
  abandoned by the user after host timeouts — not approved:
  `reason=operator_disposition`, `actor=pi`, committed; no review approval.
  T3's code/tests outcome is **done**. The Engram mirror remains
  unavailable/pending; not retried.
- L24 (T3 verification evidence): parent full Python suite
  `python3 -m unittest discover -s tests -v` observed `Ran 95 tests ... OK`;
  the independent verifier reports S4/S6/S7/S9 and Risk item 4 met with
  residual conservative-title false-negative advisories; commit
  `c97f27680bad2e0eab3191dcaf3326a6cb10fb80`.
- L25 (T4 verification evidence): the writer added the modular
  `comparison-data.js` data/snapshot-reader API (reusing
  `COMPARISON_CATALOG`/`comparisonSelection`, plus the base Edge 40/50/60
  catalog entries) on `feature/phone-comparison-redesign` (L22). The parent
  independently ran `node --test tests/dashboard-core.test.cjs` observing
  **30 tests, 30 pass, 0 fail**; the writer reports `python3 -m unittest
  discover -s tests -v` ran **95 tests, OK**, and `git diff --check`
  passed. **No numeric benchmark value or source claim was added** (T2 stays
  blocked; empty/unverified states only) and **no visible layout has been
  rebuilt yet** (T5 owns it): T4 stays **in_progress** pending its ODD
  work-unit commit and the native assessment (RDD on). T1/T2 stay blocked,
  T3 stays done with the user-directed native review abandonment caveat
  (L23), T5 stays pending. The Engram mirror remains unavailable/pending;
  not retried.
- L26 (T4 commit): `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4` is the
  separate T4 slice on `feature/phone-comparison-redesign`, whose parent is
  the T3 slice `c97f27680bad2e0eab3191dcaf3326a6cb10fb80` (L19); it contains
  590 authored changed lines (560 additions + 30 deletions, the task log
  included), exceeding the ~400-line advisory because modular comparison
  data/snapshot parsing, tests and docs are one coherent unit — the forecast
  is advisory, not a hard cap. Evidence on that slice: parent Node
  spot-check `node --test tests/dashboard-core.test.cjs` observed 30 tests,
  30 pass, 0 fail; the writer reports `python3 -m unittest discover -s tests
  -v` ran 95/95 OK; `git diff --check` passed. T4 remains **in_progress**
  pending the native assess of committed candidate
  `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4`. T1/T2 stay **blocked**, T3
  stays **done** with the explicit caveat that its native review was
  abandoned by the user and not approved (L23), and T5 stays **pending**.
  The Engram mirror remains unavailable/pending; not retried.
- L27 (T4 done / native assess not due): T4 is **done** for its
  implementation outcome at ODD work-unit commit
  `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4` on
  `feature/phone-comparison-redesign` (L26). The native assess on parent
  `c97f27680bad2e0eab3191dcaf3326a6cb10fb80` returned `risk=medium`,
  `reviewDue=false`, `reviewDueReason=under_budget` — under budget, so no
  review capture was due; no review approval is recorded or implied. Observed
  tests on this slice: the parent ran `node --test
  tests/dashboard-core.test.cjs` observing **30 tests, 30 pass, 0 fail**;
  the writer reports `python3 -m unittest discover -s tests -v` ran **95/95
  OK**; `git diff --check` was clean. T3 stays **done** with the
  user-directed abandon of its high-risk native review, explicitly **not
  approved** (L23); T1/T2 stay **blocked**; T5 moves to **in_progress** and
  T6 is added **pending** (L28). The Engram mirror remains
  unavailable/pending; not retried.
- L28 (T5/T6 split for bounded review): following the user's `revisiones
  acotadas` direction (L20/L21), the former all-visible-UI T5 is split into
  two sequential bounded work units, each its own reviewable commit. **T5
  (in_progress)** rebuilds the modular comparison-first page shell/layout
  with the selected `01-duel-split`, plus responsive/accessibility behavior,
  retiring only superseded visible UI panels while preserving the local
  collector, weekly/daily history and live retailer links. **T6 (pending)**
  wires the local weekly/daily prices, the source-aware benchmark
  states/empty cells (no numeric benchmark values until T2's sources are
  verified) and the retained live retailer links into that shell, with
  tests/docs. Dependencies are **T4 -> T5 -> T6**; T5 and T6 are each
  estimated at ~200-300 authored changed lines (advisory only — not a cap
  and not a delivery authorization). T2 stays **blocked** but does not block
  the empty/no-source rendering owned by T6; T1's canvas stays **blocked**
  while `01-duel-split` remains the selected artboard; no approval beyond
  L23's explicit non-approval is recorded anywhere. The Engram mirror
  remains unavailable/pending; not retried.
- L29 (selected option, verbatim — staged reviews with a temporary
  transition; supersedes the two-unit split recorded in L28): the human's
  decision, exact label `Revisiones escalonadas con transición temporal`,
  exact option description `Candidatos más chicos; agrega código puente que
  se retira en un commit posterior y deja un estado híbrido intermedio.`.
  The remaining UI work therefore ships as three sequential bounded commits
  on `feature/phone-comparison-redesign` (dependencies **T4 -> T5 -> T6 ->
  T7**): **T5 (in_progress)** adds the comparison shell/module alongside the
  old dashboard while the old UI keeps behaving exactly as before (the
  temporary hybrid state), **T6 (pending)** wires the local weekly/daily
  prices, the source-aware benchmark/no-data states and the retained live
  retailer links into the new shell, and **T7 (pending)** removes the
  superseded visible panels and their obsolete styles/script logic only
  after the new shell is verified. The final visible UI still replaces all
  panels while preserving the local collector, weekly/daily history and the
  live retailer links (S12/L21); each staged unit is its own bounded commit
  and carries its tests/docs, and the hybrid transitional UI exists only on
  the unpushed `feature/phone-comparison-redesign` branch — it is never
  published (S8: no automatic pushes). Estimates stay advisory (~200-300
  authored changed lines each, not a cap and not a delivery authorization).
  Statuses are unchanged elsewhere: T1 stays **blocked** on the unavailable
  canvas (`01-duel-split` still selected), T2 stays **blocked** on missing
  benchmark source evidence (L16), T3 stays **done** with its user-abandoned,
  explicitly not-approved native review (L23), and T4 stays **done** with
  its native assess not due/under budget (L27). The Engram mirror remains
  unavailable/pending; not retried.
- L30 (T5 replanning incident / workspace reset record): the first T5 draft
  was a single combined full-shell change of about **1,800 authored lines**
  (shell markup, styles, module, rewritten script, tests and docs at once),
  which did not fit the bounded-review strategy (L20/L21/L29, ~400-line
  advisory slices). Before reimplementation, the parent made a validated
  backup under the session `TMPDIR`: directory `t5-ui-preserve.KxrKpo`, patch
  SHA-256 `cca724a2af63c6c35786f5f02a3e17b19daaabfcd12dffe726e18e3686170070`,
  then restored only the task-created surfaces — `README.md`, `index.html`,
  `script.js`, `styles.css`, `tests/dashboard-core.test.cjs`,
  `comparison-ui.js`, `comparison.css` — to the T4 baseline, removing the
  two T5-created untracked component files (`comparison-ui.js`,
  `comparison.css`), while `odd/tasks/...` and `design/` were preserved
  untouched. Observed workspace after the reset: branch is still
  `feature/phone-comparison-redesign` at the T4 commit `5417392` with only
  the task document modified and `design/` untracked. T5 (**in_progress**)
  is then rebuilt as a comparison shell added alongside the legacy dashboard,
  T6 (**pending**) wires the data into that shell, and T7 (**pending**)
  retires the old panels — each in its own separate commit (L29 chain
  **T4 -> T5 -> T6 -> T7**); no earlier spec, log entry or status changed.
  The Engram mirror remains unavailable/pending; not retried.
- L31 (T5 work-unit commit): `558d5e701521e55649e0f6a23c7d2c6dbf947f6d` is
  the T5 slice on `feature/phone-comparison-redesign`, whose parent is the
  T4 slice `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4` (L26/L27). It is a
  separate **430-authored-line slice** — `index.html` 43, `comparison-ui.js`
  191, `comparison.css` 74, `tests/dashboard-core.test.cjs` 122 — one
  coherent HTML/CSS/module/tests unit that sits **around the 400-line
  advisory (30 lines above)**; the advisory stays guidance, not a hard cap
  (L10). The committed candidate is the hybrid state: the current comparison
  shell/module sits beside the legacy dashboard (whose panels, ids, charts,
  collector and live links were left intact), and the T5 structural,
  honest-empty-slot and legacy-preservation tests are committed together
  with it; this transitional UI remains **unpublished** on the unpushed
  feature branch (S8). Test evidence on this slice: the parent ran `node --test
  tests/dashboard-core.test.cjs` observing **35 tests, 35 pass, 0 fail**; the
  Python docs subset `python3 -m unittest
  tests.test_update_prices.WorkflowAndDocsTests -v` ran **8 tests, OK**; and
  `git diff --check` was clean. A visual browser/canvas check is unavailable
  in this repo-root context, so no visual verification is claimed. T5 stays
  **in_progress** pending the native assess of committed candidate
  `558d5e701521e55649e0f6a23c7d2c6dbf947f6d`; unchanged elsewhere: T1/T2 stay
  **blocked** (L13/L16), T3 stays **done** with L23's explicit non-approval
  caveat, T4 stays **done** with its native assess not due (L27), and T6/T7
  stay **pending** on the L29 chain **T4 -> T5 -> T6 -> T7**. The Engram
  mirror remains unavailable/pending; no retry.
- L32 (T5 done for the hybrid shell outcome; T6 in_progress): T5 is **done**
  for its implementation outcome at ODD work-unit commit
  `558d5e701521e55649e0f6a23c7d2c6dbf947f6d` on
  `feature/phone-comparison-redesign` (L31), whose parent is the T4 slice
  `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4` (L26/L27); the slice is **430
  authored changed lines**, one coherent HTML/CSS/module/tests unit 30
  lines above the ~400-line advisory, which stays guidance and not a hard
  cap (L10). Evidence on this slice: the parent ran `node --test
  tests/dashboard-core.test.cjs` observing **35 tests, 35 pass, 0 fail**;
  the Python docs subset `python3 -m unittest
  tests.test_update_prices.WorkflowAndDocsTests -v` ran **8 tests, OK**;
  and `git diff --check` was clean. The native assess on the committed
  candidate returned `risk=medium`, `nativeRisk=medium`, `reviewDue=false`,
  `reviewDueReason=under_budget` — under budget, so no review capture was
  due; no review approval is recorded or implied. A visual browser/canvas
  preview is unavailable because the preview tool resolves the wrong
  workspace root (the parent root instead of this nested repository, as in
  L13), so **no visual inspection is claimed** for this slice. **T6** moves
  to **in_progress** as the next bounded unit (wire the local weekly/daily
  prices, the source-aware benchmark/no-data states and the retained live
  retailer links into the T5 shell). Unchanged elsewhere: T1/T2 stay
  **blocked** (L13/L16), T3 stays **done** with its user-abandoned,
  explicitly not-approved native review and no review approval anywhere
  (L23), T4 stays **done** (L27), T7 stays **pending** on the L29 chain
  **T4 -> T5 -> T6 -> T7**, and every earlier log entry stands as written.
  The hybrid transitional UI remains unpublished on the unpushed branch
  (S8). The Engram mirror remains unavailable/pending; no retry.
- L33 (T5 done confirmed; T6 start, native assess not due): T5 is **done**
  for the hybrid shell outcome at ODD work-unit commit
  `558d5e701521e55649e0f6a23c7d2c6dbf947f6d` against parent
  `54173928ebb5bbb8ba75f7ab6ebb2b42bb9e4bb4` (L31/L32): the native assess on
  that committed candidate returned `risk=medium`, `nativeRisk=medium`,
  `reviewDue=false`, `reviewDueReason=under_budget` — under budget, so no
  review capture was due and no review approval is recorded or implied.
  Parent evidence on the slice: `node --test tests/dashboard-core.test.cjs`
  observed **35 tests, 35 pass, 0 fail**; the Python docs subset `python3
  -m unittest tests.test_update_prices.WorkflowAndDocsTests -v` ran **8
  tests, OK**; `git diff --check` was clean. A visual canvas/browser preview
  remains unavailable in this repo-root context (preview tool resolves the
  wrong workspace root, L13/L32), so no visual inspection is claimed.
  **T6** is now **in_progress** as the next bounded unit; its detail is
  refined to wire the weekly `data/price-history.json` and the daily
  `data/daily-snapshots/YYYY-MM-DD.json` into the comparison shell through a
  user-selectable date input defaulting to the current local date, to
  validate absent/malformed daily snapshots with the T4 `readDailySnapshot`
  reader, to keep the current live retailer URLs/allowlist intact, and to
  keep benchmark cells empty/source-aware while T2 stays blocked, with
  tests and docs included. Statuses otherwise unchanged: T1/T2 **blocked**
  (L13/L16), T3 **done** with its user-abandoned, explicitly not-approved
  native review (L23), T4 **done** (L27), T7 **pending**. The Engram mirror
  remains unavailable/pending; no retry.
- L34 (cleanup split T7/T8 + no-manifest technical decision): the cleanup
  that follows T6 is split into two bounded units so each removal is
  separately reviewable. **T7 (pending)** removes only the superseded
  visible markup and the styles that served it, after T6's wiring is
  verified, while preserving the collector, the weekly/daily history and
  the live retailer links (S5/S9/S12). **T8 (pending, added)** is a separate
  cleanup unit that removes obsolete frontend JS/CSS assets only after
  public-reference checks prove they have no other consumers, and it must
  never delete collector or history data (S4/S9). Dependencies are now
  **T4 -> T5 -> T6 -> T7 -> T8**, each its own bounded commit on
  `feature/phone-comparison-redesign`. Technical decision for T6: **no
  manifest is added** — GitHub Pages cannot enumerate directories, so the
  shell exposes a user-selectable date input defaulting to the current
  local date and fetches `data/daily-snapshots/YYYY-MM-DD.json` directly;
  the T4 `readDailySnapshot` reader treats an absent or malformed file as
  an honest no-data state, and the repository-JSON/manual-publishing
  workflow (S6/S7) with its established static-Pages assumption stays as
  recorded (L5/L6). No earlier spec, log entry or status changed; T1/T2 stay
  **blocked**, T3/T4/T5 **done**, T6 **in_progress**, T7/T8 **pending**.
  The Engram mirror remains unavailable/pending; no retry.
- L35 (T6 partitioned into bounded T6-T9 units before any commit —
  bookkeeping only): the observed **in-progress T6 draft came back at about
  920 authored lines** — `comparison-page.js` ~485,
  `tests/dashboard-core.test.cjs` ~313, plus the `comparison-ui.js`,
  `index.html`, `script.js` and `README.md` edits — too broad for the
  user's bounded-review direction (L20/L21/L29) and the ~200-300-line T6
  estimate, so it is being **partitioned into smaller sequential units
  without changing product scope, before any commit**: **T6 (in_progress)**
  is now the modular weekly/daily price source adapter — the date-path
  loader and validation for `data/price-history.json` and
  `data/daily-snapshots/YYYY-MM-DD.json` (no manifest: GitHub Pages cannot
  enumerate directories, L34), covering honest loading/absent/invalid/error
  states, weekly-as-default source selection and the selected day's
  collection timestamp as renderable data; **T7 (pending)** wires that
  adapter into the comparison shell — the selected-date control, the safe
  offer rows/live links through the unchanged `safeOfferUrl` allowlist, and
  the empty/no-source benchmark states while T2 stays blocked (benchmark
  cells stay empty until sourced evidence exists); **T8 (pending)** retires
  the superseded visible markup and its styles after T7's wiring is
  verified; **T9 (pending, added)** removes/prunes the obsolete legacy
  JS/CSS only after public-reference checks show no other consumers (L34).
  Dependencies are now **T5 -> T6 -> T7 -> T8 -> T9** (the T4 -> T5 prefix
  and every other status unchanged: T1/T2 **blocked**, T3/T4/T5 **done**),
  each unit its own bounded commit on `feature/phone-comparison-redesign`;
  the user-preserved collector, weekly/daily history, allowlisted live
  retailer links and the existing UI tests/contracts stay intact
  (S4/S5/S6/S7/S9/S12). **No code has been committed yet** — the
  partitioned T6 draft remains uncommitted in the working tree — and **no
  test outcome is claimed or inferred** for the partitioned units. This
  entry is document bookkeeping only: earlier specs, quotes, log entries,
  commit records and statuses stand as written except the T6-T9 plan
  rows/details they supersede. The Engram mirror remains unavailable/
  pending; no retry.
- L36 (T6 done; T7 in_progress as the page/UI integration): `235e656206a97647d1d6449415ec48c1139a37ff`
  is the T6 ODD work-unit commit on `feature/phone-comparison-redesign`,
  whose parent is `6ed96690ae5b88d97d66a1afa854876b137a9d61`; it contains
  **473 authored changed lines** (the standalone `comparison-price-data.js`
  adapter plus `tests/comparison-price-data.test.cjs`) — the bounded T6
  partition of the ~920-line draft recorded in L35. Evidence on that
  slice: the parent ran `node --test tests/*.test.cjs` observing **50
  tests, 50 pass, 0 fail**; `python3 -m unittest
  tests.test_update_prices.WorkflowAndDocsTests -v` observed **8 tests,
  OK**; and `git diff --check` was clean. The native assess on the
  committed candidate returned `risk=medium`, `nativeRisk=medium`,
  `reviewDue=false`, `reviewDueReason=under_budget` — under budget, so no
  review capture was due; no review approval is recorded or implied.
  **T6 is done** for the adapter outcome (S4/S6/S7/S9); **T7 moves to
  in_progress** as the page/UI integration, which must refactor the
  uncommitted `comparison-page.js` draft (L35) to consume the T6 adapter
  before its own separate bounded commit — that draft is **not committed**
  and **T7 is not complete**; no T7 outcome is claimed here. T8/T9 stay
  **pending**; unchanged elsewhere: T1/T2 stay **blocked** (L13/L16), T3
  stays **done** with its user-abandoned, explicitly not-approved native
  review (L23), T4/T5 stay **done** (L27/L33), the branch stays
  `feature/phone-comparison-redesign` (L22), and every earlier spec, quote,
  log entry and commit record stands as written. The Engram mirror remains
  unavailable/pending; no retry.
- L37 (T6 native assess not due): the native assess on parent
  `6ed96690ae5b88d97d66a1afa854876b137a9d61` for the T6 adapter commit
  `235e656206a97647d1d6449415ec48c1139a37ff` returned `risk=medium`,
  `nativeRisk=medium`, `reviewDue=false`, `reviewDueReason=under_budget` —
  under budget, so no review capture was due; no review approval is
  recorded or implied. **T6 stays done** for the adapter outcome (L36).
  Statuses at this point: T1/T2 **blocked** (L13/L16 — while T2's evidence
  gap stands no numeric benchmark value exists or may be added), T3
  **done** with its user-abandoned, explicitly not-approved native review
  (L23), T4/T5 **done** (L27/L33), T7 **in_progress**, T8/T9 **pending**;
  the bounded T7/T8 split that follows is recorded in L38. The branch stays
  `feature/phone-comparison-redesign` (L22) and every earlier spec, quote,
  log entry and commit record stands as written. The Engram mirror remains
  unavailable/pending; no retry.
- L38 (bounded T7/T8 split of the uncommitted integration — bookkeeping
  only): the current uncommitted T7 integration draft contains **both** the
  standalone `comparison-page.js` page module **and** its hybrid-shell
  wiring (index script order, date control, price and offer rows, legacy
  `safeOfferUrl` delegation, README) — too broad for one bounded review
  (L20/L21/L29), so it is split into sequential units **without changing
  product scope, before any commit**: **T7 (in_progress)** = the standalone
  modular `comparison-page.js` page-controller/data-state component that
  consumes the T6 adapter, with its own **isolated test file** — T7
  separates the module and its tests from the draft first; **T8
  (pending)** = wiring that page controller into the hybrid shell (the
  index script tag and load order, the selected-date control, the price and
  offer rows, the legacy `script.js` safeOfferUrl delegation and the README
  notes) once T7 lands; **T9 (pending, renumbered from T8)** = retiring the
  superseded visible markup and its styles after T8's wiring is verified;
  **T10 (pending, renumbered from T9)** = pruning obsolete JS/CSS only
  after public-reference checks prove they have no other consumers (L34).
  Dependencies are now **T6 -> T7 -> T8 -> T9 -> T10** (the T4 -> T5 prefix
  unchanged), each unit its own bounded commit on
  `feature/phone-comparison-redesign`; the user-preserved collector,
  weekly/daily history, allowlisted live retailer links and the existing
  UI tests/contracts stay intact (S4/S5/S6/S7/S9/S12), T2 stays **blocked**
  and no numeric benchmark value is added. **No source, test, README,
  design or branch change is made by this entry and nothing is committed**;
  no outcome is claimed for T7/T8/T9/T10. This entry is document
  bookkeeping only: earlier specs, quotes, log entries (including T3's
  abandoned/not-approved native review, L23), commit records and the branch
  record (L22) stand as written except the T7-T10 plan rows/details they
  supersede. The Engram mirror remains unavailable/pending; no retry.
- L39 (T7 code/tests complete but uncommitted; Risk item 2 named —
  independent verifier required): the T7 page-controller code and its
  isolated test file are complete in the working tree but **not
  committed**. Observed parent checks on the current tree: `node --test
  tests/*.test.cjs` ran **53 tests, 53 pass, 0 fail**; `python3 -m
  unittest discover -s tests -v` ran **95 tests, OK**; `git diff --check`
  was clean; a visual browser check is **unavailable** in this context, so
  no visual verification is claimed. The T7 detail now names **Risk: item
  2 (the shared retailer URL allowlist is a trust boundary)**: the
  allowlist/URL validation is moved once and reused by both the new duel
  links and the legacy table links, the tests pin the
  same-host/https/no-credentials behavior and the eight static search
  URLs, and no trusted host was added. Because Risk item 2 is named,
  **the T7 candidate requires a separate independent verifier before
  commit/closure**; T7 stays **in_progress** pending the parent's
  independent verification, the work-unit commit and the native assess —
  no review approval is recorded or implied. Unchanged elsewhere: T1/T2
  **blocked** (L13/L16), T3 **done** with its user-abandoned, explicitly
  not-approved native review (L23), T4/T5/T6 **done** (L27/L33/L36/L37),
  T8/T9/T10 **pending**, the branch stays
  `feature/phone-comparison-redesign` (L22), and every earlier spec, quote,
  log entry and commit record stands as written. The Engram mirror remains
  unavailable/pending; no retry.
- L40 (T7 Risk item 2 wording corrected; independent verifier evidence):
  the T7 detail's Risk item 2 line is corrected so it no longer claims the
  T7 candidate tests pin all eight static live-search URLs: the **isolated
  T7 test file** (`tests/comparison-page.test.cjs`) pins `safeOfferUrl`
  same-host/HTTPS/no-credentials/no-port behavior and unsafe-link
  non-exposure, while the **eight static live-search URL byte-identity
  assertions** live in the separate T8 integration scope
  (`tests/dashboard-core.test.cjs`) and **have not yet been committed**.
  Exact parent evidence on the current tree: `node --test tests/*.test.cjs`
  **53 tests, 53 pass, 0 fail**; `python3 -m unittest discover -s tests
  -v` **Ran 95 tests, OK**; `git diff --check` clean; the independent
  verifier ran `node --test tests/comparison-page.test.cjs` observing
  **6/6**, with **no blockers and Risk item 2 met**. Verifier advisory:
  `sourceLabel` uses a catch fallback that is rendered as `textContent`
  (no href exposure); the optional static differential probe was **blocked
  by the verifier's sensitive-property safety policy (`o.key` / `c.key`)
  and was not run**; static allowlist parity and the focused URL tests
  passed. **T7 remains uncommitted**: the commit surfaces will be
  `comparison-page.js`, `comparison-ui.js` and
  `tests/comparison-page.test.cjs`; the T8 integration and its
  eight-static-URL tests remain uncommitted and separate. T7 stays
  **in_progress** pending its ODD work-unit commit and the native assess;
  **no review approval is claimed**. Unchanged elsewhere: T1/T2
  **blocked** (L13/L16), T3 **done** with its user-abandoned, explicitly
  not-approved native review (L23), T4/T5/T6 **done** (L27/L33/L36/L37),
  T8/T9/T10 **pending**, the branch stays
  `feature/phone-comparison-redesign` (L22), and every earlier spec, quote,
  log entry and commit record stands as written. The Engram mirror remains
  unavailable/pending; no retry.
- L41 (T7 work-unit commit; native assess pending): `e21f87bb84d2d3b32f818db00dad7e1c1b6e977c`
  is the T7 ODD work-unit commit on `feature/phone-comparison-redesign`,
  whose parent is `5841372ec9d20acad1abc56f3e7a2b906ead2010`; it contains
  **727 authored changed lines** — 715 additions + 12 deletions across
  `comparison-page.js`, `comparison-ui.js` and
  `tests/comparison-page.test.cjs` — against the ~150-250-line T7
  forecast, **above the ~400-line advisory**, which stays guidance and not
  a hard cap (L10): the adapter-consuming page controller, the shared URL
  trust boundary and the thorough isolated tests form one coherent unit.
  Evidence on this slice: the parent ran `node --test tests/*.test.cjs`
  observing **53 tests, 53 pass, 0 fail**; the full Python suite
  `python3 -m unittest discover -s tests -v` ran **95 tests, OK**; the
  independent verifier ran `node --test tests/comparison-page.test.cjs`
  observing **6/6**, with **no blockers and Risk item 2 met**, carrying its
  `sourceLabel` advisory (catch fallback rendered as `textContent`, no href
  exposure; L40); and `git diff --check` was clean. A visual check is
  **unavailable** in this context, so no visual verification is claimed.
  **No native review capture has run yet** on this slice: T7 stays
  **in_progress** pending the native assess of the committed candidate, and
  **no native approval is claimed**. T8/T9/T10 stay **pending**, and the
  uncommitted integration draft remains separate from this commit. L1-L40
  and all prior statuses stand as written except the T7 detail above:
  T1/T2 **blocked** (L13/L16), T3 **done** with its user-abandoned,
  explicitly not-approved native review (L23), T4/T5/T6 **done**
  (L27/L33/L36/L37), the branch stays `feature/phone-comparison-redesign`
  (L22). The Engram mirror remains unavailable/pending; no retry.
- L41 (user instruction: changes first, URL review last; T7 committed; T8
  committed; T9 in_progress): the user said verbatim "podemos hacer los
  cambios y al final hacer las revisiones de las urls porfavor" — work
  units proceed now and the URL review (shared `safeOfferUrl` allowlist
  plus the eight static live-search URLs) runs once at the end, after
  T9/T10. T7 is **done** for its implementation outcome: commit
  `e21f87b` carries `comparison-page.js`, `comparison-ui.js` and
  `tests/comparison-page.test.cjs` exactly as the L40 surfaces named; the
  independent-verifier evidence of L39/L40 stands. T8 is **done** for its
  implementation outcome: commit `ba528a6` wires the controller into the
  hybrid shell (script order, `#duel-date` control, `#duel-offers` table,
  legacy `sourceLabel`/`safeOfferUrl` delegation to the shared page
  module, README test invocations) and carries the T8 integration tests
  including the eight static live-search URL assertions; observed checks
  on the committed tree: `node --test tests/*.test.cjs` **53 tests, 53
  pass, 0 fail**, `python3 -m unittest discover -s tests` **OK**. Before
  the T8 commit the index comment's T-numbering was corrected (the panel
  retirement is T9, per the L38 renumbering). T9 is **in_progress**:
  retire the superseded legacy panels per S12 while preserving the local
  collector, weekly/daily history and live retailer links. No native
  review capture has run on T7/T8; native assess is deferred to the end of
  this authorized change batch, before any publication. T1/T2 stay
  **blocked** (L13/L16), T3 stays done with its user-abandoned,
  explicitly not-approved native review (L23), T4/T5/T6 **done**
  (L27/L33/L36/L37), the branch stays
  `feature/phone-comparison-redesign` (L22). The Engram mirror remains
  unavailable/pending; no retry.
- L42 (T9 done at commit `a5c7c38`; T10 done as a verified no-op cleanup;
  URL review next): T9 is **done** for its implementation outcome: commit
  `a5c7c38` (−545/+140) removes the superseded `#ofertas` offer tabs, the
  `#procesadores` legacy comparison section and the recommendation panel;
  the duel shell becomes the comparison surface with renumbered section
  eyebrows (historial 01, duel 02, fanout 03, guide 04) and nav/hero links
  retargeted to `#duel-comparison`. Preserved per S12: the weekly history
  charts, the budget strip (`#strip-*`, `#best-*-price`,
  `#price-update-status`), the local live-search button, the fan-out live
  retailer links and the daily snapshot control. `script.js` keeps only
  the shared helpers, strip summary, charts and live search; the offer
  rows and the allowlist delegation moved out, so the shared
  `safeOfferUrl`/`sourceLabel` copy lives only in `comparison-page.js`.
  Dead legacy CSS (tabs, deal panels, chip cards, bench note,
  recommendation, comparison picker/table, `panel-in`) and its
  media-query branches were removed. Tests updated: the anchor test pins
  the retirement (preserved ids present, superseded ids absent), the
  eight-URL test now asserts `script.js` holds no `safeOfferUrl` copy,
  and the Python picker test pins `#duel-picker`. Observed checks on the
  committed tree: `node --test tests/*.test.cjs` **53 tests, 53 pass, 0
  fail**; `python3 -m unittest discover -s tests` **95 tests OK**;
  `git diff --check` clean. Risk: item 6 considered — the suite pins the
  removal, the preserved anchors and every live URL, so **Risk: none**
  is recorded for this unit. T10 is **done** as a verified no-op
  cleanup: the public-reference check found every root JS/CSS asset
  referenced by `index.html`, no dangling references to the removed ids
  in scripts/collector/README, and the only export without a production
  consumer (`processorFor`, `updateMonthsLeft`) keeps its unit tests and
  catalog data (`MODEL_SPECS`/`MODEL_UPDATE_SUPPORT` feed the live
  `COMPARISON_CATALOG`), so pruning it would weaken pinned coverage
  ahead of T2 — exports stay. `design/` stays untracked pending the
  user's publish decision. Next per the user's instruction: the final
  URL review (allowlist + eight static live-search URLs), then native
  assess of the batch before any publication. T1/T2 stay **blocked**
  (L13/L16), T3 stays done with its user-abandoned, explicitly
  not-approved native review (L23), T4-T8 **done**, the branch stays
  `feature/phone-comparison-redesign` (L22). The Engram mirror remains
  unavailable/pending; no retry.
- L43 (final URL review requested by the user, verbatim in L41; passed
  with two bot-throttle advisories): the shared `safeOfferUrl` allowlist
  in `comparison-page.js` was re-read in full: https-only, per-source
  host allowlists (reuse/bodega/dlphone/comprala with their Shopify
  aliases), same-host fallback for unlisted sources, credentials, port
  and non-https rejected, `catch` returns `null` and a rejected URL
  renders as "Enlace no disponible" — no change needed, and both test
  suites pin it. The eight static live-search fan-out URLs are
  byte-identical to the retained set (pinned by
  `tests/dashboard-core.test.cjs`). Live HTTP check: Falabella,
  Movistar, SmartDeal, Reacondi (S23 and S23 FE) and Ofertitas
  returned **200**; Reuse Chile and Bodega Oportunidades returned
  **429** on repeated curl attempts with browser headers — bot
  throttling from the correct live host, not a broken link, so both
  URLs stay unchanged per S5. No URL was added or removed.
- L44 (user-authorized publication): the user committed `design/` (bf9a645)
  and authorized publishing. The provider review of the full 12-commit range
  stopped with `lens_context_budget_exceeded` (terminal: reduce scope or D);
  slice 1 (5c837cc..5417392, high tier, process_boundary in the collector)
  ran with granted user consent and its two reviewers **approved** with two
  informational follow-ups only (benchmark source URL scheme check before
  T5 renders them as links; ISO-8601 validation for `collected_at`), but
  the bound closure drifted (`binding-drift`: bound status resolves the
  slice lineage as unrelated). The user then chose the provider's D option:
  `gentle-ai review mode disable --scope clone` ran (receipt-driven
  development: off, decided by clone_local) and publication followed
  ordinary repository policy with explicit user authorization: fast-forward
  merge `5c837cc..bf9a645` into `main` and push. Verified live: Pages build
  `built` for commit `bf9a645`, https://lagger-craft.github.io/OfertasTelefonos/
  returns **200** serving the duel shell (4 `duel-comparison` refs), zero
  legacy `comparison-picker` refs, and `data/price-history.json` 200. The
  two informational review follow-ups are later work, not part of this
  feature. T1/T2 stay **blocked**; T3-T10 done; the branch record stands.
- L45 (new user request, T11 opened): the user said verbatim "Todos los
  telefonos de motorla no tienen ningun descripcion de los componentes,
  Corregelo y agregalos ya que tambine me interesa tener una comparativa de
  cual telefono es mas potente en cada area del hadware". T11 is
  **in_progress**: add sourced hardware specs (chip, battery, display,
  camera, charging) for the Motorola Edge 40/50/60 and the tracked Galaxy S
  models to the comparison catalog, and render the duel as a per-hardware-
  area comparison, every value carrying its cited source (S2/S3 unchanged;
  T2 benchmark numbers stay out). T9/T10 done (L42), branch
  `feature/phone-comparison-redesign`, RDD off by user decision (L44).
- L46 (T11 done at the implementation level, uncommitted; parent committed
  it as the next action): the delegated writer implemented S13 — every
  COMPARISON_CATALOG entry carries a GSMArena-sourced `spec` object
  (chip/display/battery/charging/camera/os/weight + per-model source URL,
  copied verbatim; nothing inferred; no benchmark number, T2 stays
  blocked), the duel table renders 9 columns (PROCESADOR now sourced chip
  + process + GPU with source-confirmed regional notes; PANTALLA;
  BATERÍA Y CARGA; CÁMARAS; ACTUALIZACIONES; SEGURIDAD; BENCHMARK;
  PRECIO LOCAL) and the strictly-higher numeric value per comparable area
  carries a "líder en área" badge (ties → none; cameras/processor never
  badge). Sources verified: GSMArena 12082 (S23), 12083 (S23+), 12520
  (S23 FE), 13262 (S24 FE), 12204 (Edge 40), 13231 (Edge 50), 13779
  (Edge 60). Observed checks on the working tree: node --test
  tests/*.test.cjs **58 tests, 58 pass, 0 fail**; python3 -m unittest
  discover -s tests **95 tests OK**; git diff --check clean. Risk for the
  unit: the shared comparison-cell logic and its pinned assertions
  changed (two pre-existing duel-cell assertions updated with sourced
  values); the suite pins the new contract, so **Risk: none**. No
  publication has been made for this unit yet.
- L47 (new user request, T12/T13 opened; backend question deferred to the
  parent's reply): the user said verbatim "Puedes agregar el motorla edge 70,
  ademas de la varante fusion. Por cierto puedes cambiar la seccion de duelo
  acara, en mostrar los datos con cards e indicar que modelo es mejor que
  uno o que otro. por cierto se puede llegar a trasladar en vercel u otro
  servicio que me permita subir la web de manera gratis y que cuente con un
  backend para que sea mas llamativo y sea interactivo."
  - T12: add Motorola Edge 70 and Edge 70 Fusion to the comparison catalog
    with GSMArena-sourced specs (S2/S3 unchanged). If a model or spec has no
    published source, it stays "Sin dato confirmado" — nothing invented.
  - T13: redesign the duel section's data view as cards (replacing the 9-
    column table) with a per-area better-model indicator based only on the
    already-established leader rules (strictly higher comparable number;
    cameras by composition facts; processor never badges while T2 blocked).
  - The Vercel/backend question is answered in the conversation (proposal
    only, no migration authorized yet).
- L48 (T12+T13 done at the implementation level, uncommitted; parent
  committed as the next action): T12 adds `motorola_edge_70` (GSMArena
  14216) and `motorola_edge_70_fusion` (GSMArena 14432) to
  SOURCED_HARDWARE_SPECS and COMPARISON_CATALOG with verbatim sourced
  values, source-confirmed nulls (no telephoto; no wireless charging on
  the Fusion), the battery_note (7000 mAh India-only) and the OS note
  (3-4 OS updates market-dependent on the Edge 70), tracked:false,
  security_until:null. T13 replaces the 9-column duel table with one
  card per selected phone (header: model + sourced chip line with
  regional note; body: the seven labeled area rows reusing the existing
  formatters/states) plus a `#duel-leader-summary` strip counting
  rendered area badges ('Lidera N áreas: <modelo>', equal tops → 'Empate
  en áreas', <2 phones → hidden); `#duel-picker` and `#duel-date` are
  untouched and `#duel-benchmark-slot`/`#duel-price-slot` remain;
  `#duel-table-body` became `#duel-cards`; dead duel-table CSS removed.
  Writer TDD evidence: RED 63 tests/10 fail before implementation,
  GREEN after; parent re-ran independently: node --test tests/*.test.cjs
  **63 tests, 63 pass, 0 fail**, python3 **95 OK**, git diff --check
  clean. Assertions updated: catalog test rejects only Pro/Neo/Ultra now
  (Fusion is sourced), static duel test pins the card hooks, header
  parity became card-label parity, and two fixtures corrected for the
  area-row badge collapsing (tie fixture S23/S23 FE; a separate
  S23/S24 FE fixture pins 'Lidera 3 áreas'). Risk: the duel render
  contract and its pinned tests changed together, both suites green →
  **Risk: none**. No publication made for this unit yet.
