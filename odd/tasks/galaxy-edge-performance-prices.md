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
  not a cap.

## Tasks

| ID  | Specs        | Depends on                                    | Est. lines (advisory) | Status  |
|-----|--------------|-----------------------------------------------|-----------------------|---------|
| T1  | S1, S10      | —                                             | ~60                   | blocked |
| T2  | S1, S2, S3   | —                                             | ~100                  | blocked |
| T3  | S1, S4, S6, S7, S9 | —                                             | ~120                  | done |
| T4  | S1, S3, S4, S6, S7 | T3 (done)                                      | ~120                  | in_progress |
| T5  | S1, S5, S9, S10, S12 | T4                                             | ~120                  | pending |

Sequential dependencies: **T4 -> T5**; T3's code/tests outcome is done (see
L19, L23, L24) with native review of `c97f276` abandoned by the user, not
approved; T2 stays blocked on unavailable benchmark sources and decoupled
(see L16/L17) — benchmark values remain absent until T2 source evidence is
available; T1 stays blocked only on the unavailable canvas (the selected
`01-duel-split` remains). T4 and T5 run on `feature/phone-comparison-redesign`
as separate bounded commits.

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
  Status: **in_progress**.
- **T5 — rebuild all visible UI and retire superseded panels**: rebuild the
  entire visible site using the selected `01-duel-split` design per `Toda la
  interfaz visible`, retiring only superseded visible UI panels while
  preserving the local collector, weekly/daily history, and live retailer
  links; no data or collector behavior is removed. On
  `feature/phone-comparison-redesign` in its own bounded commit after T4.
  Est. ~120 authored changed lines (advisory). Depends on: T4. Status:
  **pending**.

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
