# Feature: galaxy-edge-performance-prices
Objective: redesign OfertasTelefonos around comparing performance between Samsung Galaxy S and Motorola Edge (Edge 40, 50, 60), showing sourced benchmark evidence, locally collected prices, and retained live retailer links, with daily dated price snapshots published to GitHub Pages.
Branch: `feature/phone-comparison-pages` | Delivery strategy: `ask-on-risk` (default) | Test runners: `node --test tests/dashboard-core.test.cjs`, `python3 -m unittest discover -s tests -v` | Forecast: about 400 authored changed lines (advisory estimate, not a cap; this document grants no delivery authorization).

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

## Tasks

| ID  | Specs        | Depends on                                    | Est. lines (advisory) | Status  |
|-----|--------------|-----------------------------------------------|-----------------------|---------|
| T1  | S1, S10      | —                                             | ~60                   | blocked |
| T2  | S1, S2, S3   | —                                             | ~100                  | blocked |
| T3  | S1, S4, S6, S7, S9 | —                                             | ~120                  | in_progress |
| T4  | S1, S5, S8, S9, S10 | T3; T1 alternative `01-duel-split` selected | ~120          | planned |

Sequential dependencies: **T3 -> T4**; T2 is blocked pending benchmark
sources and is decoupled from T3 (see L16/L17); **T1 artboard selection is
resolved (`01-duel-split`), so T4 no longer awaits a visual-direction choice**.
T1 runs parallel to T2/T3 and gates only T4.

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
  of benchmark score data; no variants may be invented). Status:
  **in_progress**.
- **T4 — implement selected visual direction + cross-family comparison
  display**: implement the selected T1 alternative (`01-duel-split`) and display, for both
  families, cited benchmark evidence (S3), locally collected prices (S4), and
  retained live retailer links (S5), with responsive and accessibility
  coverage; no Actions/automatic pushes (S8). Until T2 is unblocked, the
  display may show empty benchmark/no-source states — never fabricated
  scores. Verify with `node --test tests/dashboard-core.test.cjs` and `python3
  -m unittest discover -s tests -v`. Est. ~120 authored changed lines
  (advisory). Depends on: T3; the T1 alternative `01-duel-split` is selected,
  so no visual-direction choice remains outstanding.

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
