# S23 Precios — refurbished Galaxy S23 / S23 FE price tracker

Local static page plus a daily, standard-library-only collector that records
clearly refurbished Samsung Galaxy S23/S23 FE and base Motorola Edge 40/50/60
offers inside the accepted budget, preserves them as dated weekly snapshots
for the on-page charts, and writes an immutable dated daily JSON snapshot for
manual publishing to GitHub Pages. The code
is published at github.com/Lagger-craft/OfertasTelefonos, but all automation
stays on this machine: no GitHub Actions, no automatic remote commits.

## Budget bands (CLP)

| Band | Range (defaults) | Meaning |
| --- | --- | --- |
| `within_budget` | up to 340,000 | through the price cap you accept |
| `near_budget` | 340,001 – 370,000 | stretch band: how far you would stretch the wallet |
| excluded | above the near cap | not recorded |

The caps are yours to set; the values above are the defaults. Pass
`--within-max CLP` and `--near-max CLP` (the stretch band must be strictly
greater than the cap), or set `S23_WITHIN_MAX` / `S23_NEAR_MAX` in the
timer's environment file. The configured caps travel into
`data/price-history.json` (`budget`), and the page reads them from there —
no page hardcoded values.

Tracked models: **Galaxy S23**, **Galaxy S23 FE**, **Galaxy S23+**,
**Galaxy S24 FE** and exactly the base **Motorola Edge 40**, **Edge 50** and
**Edge 60** (collector keys `motorola_edge_40`, `motorola_edge_50`,
`motorola_edge_60` — the same ids the comparison catalog uses), all clearly
identified as refurbished (`reacondicionado`, `refurbished`,
`remanufactured`); items described merely as used / seminuevo / segunda mano
are excluded, and so are the S23 Ultra, the base S24, S24+, S24 Ultra and any
other non-tracked model. Motorola variants are never misclassified as their
base generation. Between the generation number and the refurbished-condition
marker only proven metadata may follow — storage (`256GB`, `256 GB`,
`(256GB)`), network (`5G`), colors (`Gris`, `Negro`), `Dual SIM` and
`Liberado`; any other word there rejects the listing. The known variant
families **Edge Pro, Edge Fusion, Edge Neo, Edge Ultra**, plus the
unverified qualifiers Lite, Pioneer and Smart, are rejected wherever they
appear after the model, including after the condition marker —
`Reacondicionado Pro` never classifies as base. Unknown listing text after
the condition marker (e.g. `Con Detalles`) is ignored.

## Collector

`scripts/update_prices.py` (Python 3, standard library only):

- Discovers each merchant's MCP endpoint dynamically from its public
  `/.well-known/ucp` profile, then performs an anonymous MCP `initialize`
  (`protocolVersion: 2025-03-26`), `tools/list`, and a read-only
  `tools/call` of the `search_catalog` tool only — never cart/checkout/order
  tools.
- Requests are sequential and low-rate. Each request retries at most once
  after a 60-second pause, and only for transient failures (network errors or
  HTTP 5xx); access denial or rate limiting (HTTP 401/403/429) is never
  retried and stops the run immediately without touching the history file.
- Parses the published UCP Product shape: prices come from individual
  `variants[].price` values (CLP), unavailable variants are excluded, and
  product/variant descriptions are inspected only to confirm the device and
  refurbished status. It records an Exynos/Snapdragon only when an exact model
  code identifies the variant.
- Saves snapshots into `data/price-history.json` keyed by ISO week
  (`2026-W07`) and by a stable offer key (merchant id, else normalized URL,
  else a title hash). Re-running in the same week replaces that week's current
  offer set, so disappeared offers are not left looking current; older weekly
  snapshots remain. History is bounded to the newest 52 weeks and written
  atomically (temp file + `os.replace`), so a rejected or invalid response
  cannot corrupt existing JSON. A run where every source fails exits non-zero
  and leaves the file byte-identical.
- Every successful run also writes one dated daily snapshot to
  `data/daily-snapshots/YYYY-MM-DD.json` — the **local calendar day** of the
  run, stored next to `price-history.json`, so a custom `--history` path
  (and the test suite's temp dirs) stay isolated from the repository data.
  Daily files are immutable: if the `YYYY-MM-DD.json` for that local calendar
  day already exists, the **existing day file is kept** untouched and never
  rewritten — only the first successful run of each local calendar day
  writes it, and the publish is atomic and never replaces an existing file,
  so even two collector runs racing the same day cannot overwrite each
  other (the loser keeps the winner's file and reports no write). Later
  runs that day still update the weekly history with their latest offers as
  before. The daily JSON repeats the weekly snapshot
  fields (`schema_version`, `collected_at`, `week`, `budget`, `sources`,
  `offers`) plus `date`, so the static Pages site can serve it as plain
  repository JSON.

### Required setup: UCP_AGENT_PROFILE_URL

The project includes `.well-known/ucp.json`, an honest Pixel Price agent
profile that advertises **catalog search only**—no cart, checkout, order, or
payment capability. After hosting, set `UCP_AGENT_PROFILE_URL` to that exact
public HTTPS URL. The MCP request uses it as the caller identity
(`meta["ucp-agent"].profile`); the collector never borrows a merchant's
identity, invents a default profile, or stores credentials in browser code or
price history. If the variable is absent or invalid, collection fails before
network access and leaves history unchanged.

The local `.well-known/ucp.json` does not satisfy the requirement by itself:
merchants reject or ignore non-public profile URLs, and pointing the variable
at a `file://` or LAN address makes collection fail before any request. Once
that URL exists, run:

```bash
UCP_AGENT_PROFILE_URL="https://your-profile-host.example/ucp.json" \
  python3 scripts/update_prices.py
```

Optional flags: `--history PATH`, `--source SITE_ROOT` (repeatable),
`--query TEXT`, `--within-max CLP` (price cap; env `S23_WITHIN_MAX`),
`--near-max CLP` (stretch band; env `S23_NEAR_MAX`), and `--models KEYS`
(comma-separated tracked model keys, e.g. `s23,motorola_edge_50`; env
`S23_MODELS`; default: all seven tracked models — S23, S23 FE, S23+, S24 FE,
Edge 40, Edge 50, Edge 60). The default searches still cover every tracked
model; `--models` only narrows which recorded offers are saved.

### Manufacturer support windows shown on the page

The dashboard reports how much time is left of Samsung's security updates per
tracked model (S23 / S23+ / S23 FE: security until 2028-02, 4 OS + 5 years;
S24 FE: 7 years of OS and security, security until 2031-09). The dashboard
computes the remaining months each time you open the page.

### Scheduled collection (daily systemd user timer)

Keep the project running locally with a lightweight daily systemd user timer,
so a failed attempt no longer loses the week: re-running on another day of the
same week replaces that week's current offer set. Install the units from
`systemd/` (edit `WorkingDirectory=` in `s23-prices.service` if you move the
project):

```bash
cp systemd/s23-prices.service systemd/s23-prices.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now s23-prices.timer
```

The timer runs `scripts/update_prices.py` every day at 09:45
(`Persistent=true`, so a missed run happens on the next boot) and each
successful run writes that day's immutable
`data/daily-snapshots/YYYY-MM-DD.json` alongside the weekly history. Put
`UCP_AGENT_PROFILE_URL=...` in `~/.config/s23precios/env` (that file stays
outside the project) to use the supported UCP interface; without it the
collectors use their robots-permitted public products.json fallback. Inspect
runs with `journalctl --user -u s23-prices.service` and the schedule with
`systemctl --user list-timers s23-prices.timer`.

Never point `UCP_AGENT_PROFILE_URL` at a local file or private address; the
collector rejects those before making any request.

## Sources and current limitations

- Primary path: for each of **Reuse**, **Bodega Oportunidades**,
  **DL Phone** (dlphone.cl) and **Comprala** (comprala.cl), the collector
  uses the merchant's supported UCP/MCP interface (via its
  `/.well-known/ucp` profile and the read-only `search_catalog` tool
  declared in
  `https://ucp.dev/2026-08-25/services/shopping/mcp.openrpc.json`). That path
  requires a truthful, publicly hosted caller profile URL (see above).
- DL Phone and Comprala publish genuine UCP profiles (MCP endpoints
  `https://d8f7f8-76.myshopify.com/api/ucp/mcp` and
  `https://comprala-cl.myshopify.com/api/ucp/mcp`); their robots.txt permits
  the public product feed and UCP discovery, and product URLs across both
  each store domain and its Shopify backend domain are trusted.
- gsmpro.cl was ruled out for now: it did not respond to robots/ucp probes.
  Falabella, Paris and Knasta are marketplace aggregators intentionally not
  integrated (no robots-permitted public product feed and their own terms).
- Fallback path (no profile configured): the collector reads the same store's
  public Shopify `products.json` feed, which robots.txt explicitly permits.
  It stays read-only, low-rate, and never pretends to be a shopping agent.
- **Mercado Libre** is not used: its official API's anonymous search
  returned 403 and would require an app token.
- The first real snapshot (2026-W45) was collected through the fallback path on
  this machine. When a public UCP agent-profile URL becomes available, rerun
  with `UCP_AGENT_PROFILE_URL` set to switch to the supported UCP interface.
- Access denied (HTTP 401/403/429) or a malformed feed stops the run and
  leaves `data/price-history.json` untouched.
- Profile discovery handles common JSON shapes (MCP endpoint under MCP-named
  keys or a published `.../mcp` URL). If a merchant changes its profile
  schema, that source fails loudly and is recorded as an error in the
  snapshot while other sources still run.

## Local preview

Serve the folder over HTTP so the browser can fetch the JSON history file:

```bash
./start-website.sh
```

That one-liner starts `scripts/website_server.py` (loopback-only) and opens
`http://localhost:8000/`. Opening `index.html` directly as `file://` blocks
the data fetch in most browsers, and the page explains this when detected.

The local server also exposes `POST /api/run-search`: the page's **BUSCAR
AHORA** button runs `update_prices.py` against the configured sources, writes
a fresh capture to `data/price-history.json` and re-renders the tables. It is
a testing shortcut for the machine owner — nothing listens beyond
127.0.0.1, and only one collection may run at a time.

## Duel comparison (selectable catalog)

The "Duelo entre familias" section is the site's comparison surface: it
renders one card per phone you check in `#duel-picker`, side by side (stacked
on narrow screens). The catalog contains the four tracked Samsung models plus
the **Motorola Edge 40**, **Edge 50**, **Edge 60**, **Edge 70** and
**Edge 70 Fusion**, each backed by one GSMArena page; no other Pro/Neo/Ultra
variant is claimed without source data. Tracked models are checked by
default. The new Edge 70 pair is `tracked: false` because the collector does
not search those ids yet, so no price is claimed for them. The base Edge
generations are searched by the collector and the duel renders collected Edge
offers as soon as a capture contains them inside the budget bands. Every
Motorola security window reads "Sin dato confirmado" (no dated pledge is
published for these units); the legacy chip-variant field keeps its previous
behavior (T2 stays blocked), while each card header and area rows draw on the
sourced spec sheet of its entry. Selections are pure client-side state: no
extra network calls, nothing persisted. (T9, S12: the superseded legacy offer
tabs and the old model-comparison table were retired; the weekly history
charts, the budget strip and the live-search button remain.)

### Sourced hardware specs (T11, S13)

Every catalog entry carries a `spec` object copied verbatim from one
GSMArena page — `spec.source` names the label and the URL — with the shape
chip `{name, process_nm, gpu, note?}`, display `{type, size_in, hz,
resolution, nits}`, battery `{mah}`, charging `{wired_w, wireless_w}`,
camera `{main_mp, main_ois, tele, uw, selfie_mp}`, os `{version,
major_updates, note?}`, optional `battery_note`, `weight_g`. The card header
renders the sourced chip (falling back to the legacy regional variants when no
sourced chip exists), including source-confirmed regional notes (Galaxy S23
FE: Snapdragon in the US; Edge 60: Dimensity 7400 in India; Edge 70 Fusion:
Snapdragon 7s Gen 4 in India). Source-confirmed notes render verbatim in the
BATERÍA Y CARGA and ACTUALIZACIONES rows (Edge 70: "hasta 3 o 4 OS mayores
según el mercado"; Edge 70 Fusion: "7.000 mAh solo en India"). Nothing is
inferred, rounded or completed, and no benchmark number lives in the
catalog or in any cell while T2 stays blocked.

| Catalog id | Source |
| --- | --- |
| `s23` | https://www.gsmarena.com/samsung_galaxy_s23-12082.php |
| `s23_plus` | https://www.gsmarena.com/samsung_galaxy_s23_plus-12083.php |
| `s23_fe` | https://www.gsmarena.com/samsung_galaxy_s23_fe-12520.php |
| `s24_fe` | https://www.gsmarena.com/samsung_galaxy_s24_fe-13262.php |
| `motorola_edge_40` | https://www.gsmarena.com/motorola_edge_40-12204.php |
| `motorola_edge_50` | https://www.gsmarena.com/motorola_edge_50-13231.php |
| `motorola_edge_60` | https://www.gsmarena.com/motorola_edge_60-13779.php |
| `motorola_edge_70` | https://www.gsmarena.com/motorola_edge_70_5g-14216.php |
| `motorola_edge_70_fusion` | https://www.gsmarena.com/motorola_edge_70_fusion_5g-14432.php |

Each card has a header (model label + sourced chip line) and eight labeled
area rows: `PROCESADOR` (name, process, GPU and any source-confirmed note —
the same chip stays in the header line), `PANTALLA` (size, panel type, refresh
rate, resolution, peak nits), `BATERÍA Y CARGA` (mAh plus wired and wireless
watts), `CÁMARAS` (rear composition with OIS/telephoto/ultrawide presence,
plus the front camera), `ACTUALIZACIONES` (`N OS mayores` plus the Android
version), `SEGURIDAD HASTA`, `BENCHMARK` and `PRECIO LOCAL`. Every catalog
model shows a sourced processor value here, never "Sin dato confirmado".
The `#duel-cards` container names the same areas in its accessible label; its
initial loading message becomes "Elegí al menos un teléfono para ver el
duelo." when the selection is empty. An area
without a sourced spec renders "Sin dato confirmado"; inside a sourced spec
`null` means the source confirms the absence — the Edge 40 and the Edge 70
pair list "sin telefoto", the Edge 60 and Edge 70 Fusion "sin inalámbrica" —
so an absent value is stated, never invented.

Where two selected phones are directly comparable on a number — battery
mAh, charging watts, display Hz or nits, major OS updates — the strictly
higher value carries the small `.duel-leader-badge` ("líder en área") from
`styles.css`. A tie at the top, a missing value or a single selected phone
renders no badge at all; camera composition never gets a winner (it is shown
as facts) and the processor declares none either while T2 is blocked. With 2+
phones, the `#duel-leader-summary` strip above the cards decides the best of
the compared devices: "Mejor de los comparados: <modelo> · lidera N de M
áreas" for the unique top card, or "Empate: <modelo>, <modelo> lideran N de
M áreas" when several cards tie at the top (one phone shows nothing). N is
the badges actually rendered, so two numeric wins inside one area row count
as one badge; M is the number of distinct badge-bearing areas (`PANTALLA`,
`BATERÍA Y CARGA` and `ACTUALIZACIONES`), derived from the same area rules.
`PROCESADOR` is shown on every card but never competes for a badge.

## GitHub Pages

The dashboard is compatible with GitHub Pages as a static site: once GitHub
Pages is enabled for this repository, the hosted page reads the committed
`data/price-history.json` snapshot and renders the same tables and charts as
the local preview. It makes no direct browser
API call and contains no API key.

Live search is not available on GitHub Pages: `POST /api/run-search` exists
only in the loopback server above, so on the hosted page the **BUSCAR AHORA**
button explains the limitation instead of calling anything. The hosted
snapshot is refreshed manually: run the collector locally (the daily systemd
timer, `python3 scripts/update_prices.py`, or `./start-website.sh` with
BUSCAR AHORA) and publish the updated `data/price-history.json` plus the
day's `data/daily-snapshots/YYYY-MM-DD.json` in a normal commit; Pages
republishes from the repository. Daily snapshots exist for this manual
publishing flow: each file is immutable for its local calendar day (the
existing day file is kept, so re-running the collector the same day never
changes what you publish), and the collector itself never runs Actions,
never makes an automatic remote commit, and needs no API key — automation
stays on this machine.

GitHub Pages cannot enumerate a static directory, so the comparison shell
adds no manifest/index file: its date input defaults to the visitor's local
day and fetches the selected day's file directly as
`data/daily-snapshots/YYYY-MM-DD.json`. The page only reads those files —
writing a day's snapshot stays a local collector action.

## Tests

Run from the `S23Precios` directory:

```bash
python3 -m unittest discover -s tests -v
node --test tests/*.test.cjs
```

`node --test tests/dashboard-core.test.cjs` runs the dashboard suite on its
own; the `tests/*.test.cjs` glob above runs every Node suite, including
`tests/comparison-price-data.test.cjs` (the T6 price-source adapter).

Python tests cover S1/S2: refurbished classification, exact budget boundaries,
UCP request parsing and variant normalization, Shopify `products.json`
repackaging and its fallback run, processor mapping, trusted links, failure
isolation, access-denial stops, and idempotent bounded weekly history, plus
T3 (S4/S6/S9): exact base Edge 40/50/60 classification with
Pro/Fusion/Neo/Ultra rejection, the daily snapshot filename/local date,
per-day immutability, and preserved weekly history when offers exist or not.
Node
tests cover the dashboard's budget bands, latest-snapshot selection, current
offers, price histogram, trend series, processor labeling, and model price
comparisons, plus T4 (S3/S6/S7): the base Edge 40/50/60 catalog entries with
no unverified spec, benchmark records accepted only with source labels (no
fabricated score ever becomes evidence), and the daily snapshot reader's
valid/absent/malformed results, plus T6 (S4/S5/S6/S7): the duel shell's
weekly-default price source, the local-day date input and its direct
snapshot path, the daily file's ok/absent/invalid/error states with the
collection timestamp, the single `safeOfferUrl` allowlist alongside the
eight retained live search URLs, and benchmark cells that stay no-source
while local prices are wired, plus T11 (S13): the GSMArena-sourced hardware
spec values and source URLs of every catalog entry, the per-area leader
badges (a tie or a single selection gets none, cameras and processors never
get one), the duel area values with their "Sin dato confirmado" empty state
and the card-label parity; plus T13: one card per selected phone, its labeled
area rows, badge placement, the "Mejor de los comparados"/"Empate:" summary,
empty and loading states, and no benchmark number anywhere in the rendered
cards. All automated tests use
fixtures and make no network calls.

## Data format

```json
{
  "schema_version": 1,
  "budget": {"currency": "CLP", "within_max": 340000, "near_max": 370000},
  "last_collected_at": "2026-02-09T12:00:00+00:00",
  "snapshots": {
    "2026-W07": {
      "collected_at": "2026-02-09T12:00:00+00:00",
      "sources": {"https://reusecl.myshopify.com": "ok"},
      "offers": [
        {"key": "...", "source": "...", "model": "s23_fe", "model_code": "SM-S711B",
         "processor": "Exynos 2200", "title": "...", "price": 340000,
         "currency": "CLP", "band": "within_budget", "available": true, "url": "..."}
      ]
    }
  }
}
```

Daily snapshots (`data/daily-snapshots/YYYY-MM-DD.json`) carry the same offer
objects for one immutable local calendar day (written once; an existing day
file is kept):

```json
{
  "schema_version": 1,
  "date": "2026-02-09",
  "collected_at": "2026-02-09T12:00:00+00:00",
  "week": "2026-W07",
  "budget": {"currency": "CLP", "within_max": 340000, "near_max": 370000},
  "sources": {"https://reusecl.myshopify.com": "ok"},
  "offers": [
    {"key": "...", "source": "...", "model": "motorola_edge_50",
     "model_code": null, "processor": "unknown", "title": "...", "price": 299990,
     "currency": "CLP", "band": "within_budget", "available": true, "url": "..."}
  ]
}
```

### Comparison data layer (`comparison-data.js`)

The page-side data layer is a thin module over `dashboard-core.js`: it
reuses `COMPARISON_CATALOG`/`comparisonSelection` instead of keeping a second
copy of model data, and exposes three readers for the upcoming comparison
page:

- `readDailySnapshot(raw)` reads one daily snapshot (object or JSON text)
  and answers `{"status": "ok", "reason": "valid", "snapshot": {...}}` with
  the full T3 shape (`schema_version`, `date`, `collected_at`, `week`,
  `budget`, `sources`, `offers`). Absent input answers
  `{"status": "no_data", "reason": "absent", "snapshot": null}`; unparseable or
  structurally invalid input answers the same safe no-data result with
  `reason` `"malformed"` or `"invalid"` — never partial or invented data.
  The weekly `data/price-history.json` parsing contract is unchanged.
- `benchmarkEvidence(id[, records])` returns the source-aware benchmark state
  for a catalog id: `status` `"unverified"` with empty `scores`/`sources`
  (the shipped state while no benchmark source is verified), `"verified"`
  only for records that pass `validateBenchmarkRecord`, or
  `"unknown_model"` for ids outside the catalog. Benchmark records look like
  `{"model": "...", "scores": [{"metric": "...", "value": 1500, "sources": [{"label": "...", "url": "..."}]}]}`;
  a score without a source label is rejected, so no numeric benchmark value
  can appear without a citation.
- `comparisonRows(selectedIds, offers[, budget])` builds one row per
  selected catalog id (catalog order): the spec fields, the honest
  `best_price` from the provided local offers that fit the buyer's bands
  (`null` when there is none) and the `benchmark` state above.

### Comparison page wiring (`comparison-page.js`)

`comparison-page.js` is the T7 module that renders local prices, the daily
reference and the retained live retailer offers into the `#duel-comparison`
shell (it loads after `comparison-price-data.js` and before `script.js`).
Every weekly/daily path, load and validation step comes from the committed
T6 adapter `comparison-price-data.js` (global `S23ComparisonPriceData`),
which owns:

- the local-day default (`localDayString`) and the direct
  `data/daily-snapshots/YYYY-MM-DD.json` mapping (`dailySnapshotPath`) —
  no manifest file (Pages cannot list the directory), so the visitor
  selects the published day and an invalid date never produces a guessed
  path;
- `loadWeekly()` / `loadDailySnapshot(date[, fetchImpl])` with their honest
  states — `ok`, `absent` (HTTP 404, no file published for that day),
  `invalid` (the T4 `readDailySnapshot` reader refused the content) and
  `error` (network/server failure) — and the validated snapshot with its
  `collected_at` timestamp;
- `resolvePriceSource(weeklyResult, dailyResult)`, which keeps the weekly
  capture as the default local-price source unless the daily snapshot
  validated end to end; every other daily state falls back to the weekly
  offers, and an unreadable history becomes an empty state instead of a
  price. The daily file stays an immutable repository reference: the page
  only reads it.

The page module adds the presentation layer on top: the date-control
status copy (`dailyStatusText`, `priceSlotText`, `offersStateText`) that
names the source on screen and the selected day's collection timestamp,
the catalog/band offer selection (`selectLocalOffers`), and the offer rows
themselves. It also keeps:

- `safeOfferUrl(offer)` / `sourceLabel(source)` are the single copy of the
  existing retailer allowlist, used by every offer row the duel shell
  renders (T9, S12: the legacy table is retired, so `script.js` keeps no
  copy): https only, the
  target host must belong to the offer's source host, no credentials or
  port, and a rejected URL renders as "Enlace no disponible" — never as a
  raw link. The eight live search URLs in the fan-out section are unchanged.
- Benchmark cells keep T4's no-source state (`Sin dato confirmado`) for
  every catalog model while T2 stays blocked: wiring local prices never
  produces a benchmark number without a verified source.
