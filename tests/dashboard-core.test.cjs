const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  priceBand,
  latestSnapshot,
  currentOffers,
  buildPriceHistogram,
  buildPriceTrend,
  processorFor,
  compareModelPrices,
  budgetFor,
  formatCLP,
  MODEL_UPDATE_SUPPORT,
  MODEL_SPECS,
  updateMonthsLeft,
  liveSearchAvailability,
  COMPARISON_CATALOG,
  COMPARISON_DEFAULT,
  comparisonSelection,
} = require('../dashboard-core.js');

const makeOffer = (model, price, extra = {}) => ({
  key: `${model}-${price}`,
  model,
  price,
  currency: 'CLP',
  available: true,
  ...extra,
});

const history = (snapshots, budget = { currency: 'CLP', within_max: 340000, near_max: 370000 }) => ({
  schema_version: 1,
  budget,
  last_collected_at: '2026-02-16T12:00:00+00:00',
  snapshots,
});

const EXPECTED_SPEC_BATTERY = {
  s23: 3900,
  s23_plus: 4700,
  s23_fe: 4500,
  s24_fe: 4700,
};

test('every tracked model has a spec sheet with chip and battery data', () => {
  for (const key of ['s23', 's23_fe', 's23_plus', 's24_fe']) {
    const spec = MODEL_SPECS[key];
    assert.equal(typeof spec, 'object', `missing spec for ${key}`);
    assert.equal(spec.battery_mah, EXPECTED_SPEC_BATTERY[key], `battery for ${key}`);
    assert.equal(typeof spec.chip_label, 'string');
    assert.ok(Array.isArray(spec.chip_variants) && spec.chip_variants.length >= 1,
      `chip variants for ${key}`);
    for (const variant of spec.chip_variants) {
      assert.equal(typeof variant.chip, 'string');
      assert.equal(typeof variant.region, 'string');
    }
    // The security window lives in one place: specs must mirror the support table.
    assert.equal(spec.security_until, MODEL_UPDATE_SUPPORT[key].security_until);
  }
});

test('s23 fe spec names both regional chip variants', () => {
  const chips = MODEL_SPECS.s23_fe.chip_variants.map((variant) => variant.chip);
  assert.ok(chips.includes('Exynos 2200'));
  assert.ok(chips.includes('Snapdragon 8 Gen 1'));
});

test('budget labels include exact cap and near-budget boundaries', () => {
  assert.equal(priceBand(340000), 'within_budget');
  assert.equal(priceBand(340001), 'near_budget');
  assert.equal(priceBand(370000), 'near_budget');
  assert.equal(priceBand(370001), 'excluded');
  assert.equal(priceBand(0), 'excluded');
});

test('latest snapshot is selected by ISO week and empty history is safe', () => {
  assert.equal(latestSnapshot(history({})), null);
  const latest = latestSnapshot(history({
    '2026-W05': { offers: [] },
    '2026-W07': { offers: [makeOffer('s23', 300000)] },
    '2026-W06': { offers: [] },
  }));
  assert.equal(latest.week, '2026-W07');
  assert.equal(latest.offers.length, 1);
});

test('current offers discard unavailable, unknown-model and above-watch-band records', () => {
  const snapshot = history({
    '2026-W07': { offers: [
      makeOffer('s23', 340000),
      makeOffer('s23_fe', 370000),
      makeOffer('s23', 350000, { available: false }),
      makeOffer('s23_ultra', 200000),
      makeOffer('s23_fe', 370001),
    ] },
  });
  assert.deepEqual(currentOffers(snapshot).map((offer) => offer.price), [340000, 370000]);
});

test('histogram counts the latest current offers by CLP price band', () => {
  const bins = buildPriceHistogram([
    makeOffer('s23', 240000),
    makeOffer('s23', 265000),
    makeOffer('s23_fe', 290000),
    makeOffer('s23_fe', 325000),
    makeOffer('s23_fe', 350000),
  ]);
  assert.deepEqual(bins.map((bin) => bin.count), [1, 1, 1, 1, 1]);
  assert.equal(bins.at(-1).label, '$340k–$370k');
});

test('trend shows the lowest observed offer per model each week and gaps as null', () => {
  const trend = buildPriceTrend(history({
    '2026-W06': { offers: [makeOffer('s23', 350000), makeOffer('s23_fe', 330000)] },
    '2026-W07': { offers: [makeOffer('s23', 320000)] },
  }));
  assert.deepEqual(trend.weeks, ['2026-W06', '2026-W07']);
  assert.deepEqual(trend.series.s23, [350000, 320000]);
  assert.deepEqual(trend.series.s23_fe, [330000, null]);
});

test('processor is only inferred from an exact supported model code', () => {
  assert.match(processorFor(makeOffer('s23', 300000, { model_code: 'SM-S911U1' })), /Snapdragon 8 Gen 2/);
  assert.equal(processorFor(makeOffer('s23_fe', 300000, { model_code: 'SM-S711B' })), 'Exynos 2200');
  assert.equal(processorFor(makeOffer('s23_fe', 300000, { model_code: 'SM-S711U1' })), 'Snapdragon 8 Gen 1');
  assert.match(processorFor(makeOffer('s23_fe', 300000)), /Por confirmar/);
});

test('price comparison exposes the actual price gap instead of an arbitrary winner', () => {
  const comparison = compareModelPrices([
    makeOffer('s23', 320000),
    makeOffer('s23_fe', 300000),
  ]);
  assert.equal(comparison.s23.price, 320000);
  assert.equal(comparison.s23_fe.price, 300000);
  assert.equal(comparison.s23Premium, 20000);
  assert.equal(compareModelPrices([]).s23, null);
});

test('budgetFor reads user caps from history and falls back to defaults', () => {
  assert.equal(budgetFor(history({})).within_max, 340000);
  assert.equal(budgetFor(history({})).near_max, 370000);
  const custom = history({
    '2026-W07': { offers: [] },
  }, { currency: 'CLP', within_max: 300000, near_max: 320000 });
  assert.deepEqual(budgetFor(custom), { within_max: 300000, near_max: 320000 });
});

test('priceBand honors explicit caps', () => {
  assert.equal(priceBand(300000, 300000, 320000), 'within_budget');
  assert.equal(priceBand(310000, 300000, 320000), 'near_budget');
  assert.equal(priceBand(320001, 300000, 320000), 'excluded');
});

test('current offers honor user caps stored in history', () => {
  const custom = history({
    '2026-W07': { offers: [
      makeOffer('s23', 310000),
      makeOffer('s23', 320001),
      makeOffer('s23_plus', 250000),
    ] },
  }, { currency: 'CLP', within_max: 300000, near_max: 320000 });
  assert.deepEqual(
    currentOffers(custom).map((offer) => [offer.price, offer.band]),
    [[310000, 'near_budget'], [250000, 'within_budget']]);
});

test('price comparison covers all four tracked models', () => {
  const comparison = compareModelPrices([
    makeOffer('s23', 320000),
    makeOffer('s23_fe', 300000),
    makeOffer('s23_plus', 360000),
    makeOffer('s24_fe', 280000),
  ]);
  assert.equal(comparison.s23_plus.price, 360000);
  assert.equal(comparison.s24_fe.price, 280000);
});

test('processor maps the new models from deterministic spec', () => {
  assert.match(processorFor(makeOffer('s23_plus', 300000)), /Snapdragon 8 Gen 2/);
  assert.equal(processorFor(makeOffer('s24_fe', 300000, { model_code: 'SM-S721B' })), 'Exynos 2400e');
  assert.match(processorFor(makeOffer('s24_fe', 300000)), /Exynos 2400e/);
});

test('custom budget bands look trackable: histogram honors them', () => {
  const custom = history({
    '2026-W07': { offers: [makeOffer('s23', 200000), makeOffer('s23', 400000)] },
  }, { currency: 'CLP', within_max: 300000, near_max: 320000 });
  const trend = buildPriceTrend(custom);
  assert.deepEqual(trend.series.s23, [200000]);
});

test('manufacturer support metadata exists for every tracked model', () => {
  for (const model of ['s23', 's23_fe', 's23_plus', 's24_fe']) {
    const meta = MODEL_UPDATE_SUPPORT[model];
    assert.ok(meta, model);
    assert.match(meta.security_until, /^\d{4}-\d{2}$/);
    assert.ok(meta.support_pledge, model);
  }
});

test('update months left counts whole months and clamps to zero', () => {
  assert.equal(updateMonthsLeft('s23', new Date('2026-11-07T00:00:00Z')), 15);
  assert.equal(updateMonthsLeft('s24_fe', new Date('2026-11-07T00:00:00Z')), 58);
  assert.equal(updateMonthsLeft('s23', new Date('2029-06-01T00:00:00Z')), 0);
  assert.equal(updateMonthsLeft('unknown_model', new Date()), null);
  // 'now' is optional and module-wide controllable by the caller.
  assert.equal(updateMonthsLeft('s23'), updateMonthsLeft('s23', new Date()));
});

test('static hosting (GitHub Pages) has no live search and explains how the snapshot updates', () => {
  const pages = liveSearchAvailability({ protocol: 'https:', hostname: 'lagger-craft.github.io' });
  assert.equal(pages.available, false);
  assert.equal(pages.mode, 'static');
  assert.match(pages.message, /GitHub Pages/);
  assert.match(pages.message, /data\/price-history\.json/);
  assert.match(pages.message, /local/);
  const file = liveSearchAvailability({ protocol: 'file:', hostname: '' });
  assert.equal(file.available, false);
  assert.match(file.message, /start-website\.sh/);
});

test('loopback local server keeps the live search path', () => {
  for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
    const local = liveSearchAvailability({ protocol: 'http:', hostname });
    assert.equal(local.available, true, hostname);
    assert.equal(local.mode, 'local', hostname);
  }
  const external = liveSearchAvailability({ protocol: 'https:', hostname: 'example.com' });
  assert.equal(external.available, false);
});

// T2 (S1/S2/S3): the comparison table draws from a selectable catalog that
// includes the Motorola Edge 40 alongside the tracked Samsung models.
test('comparison catalog covers tracked models plus the Motorola Edge 40', () => {
  const ids = COMPARISON_CATALOG.map((entry) => entry.id);
  for (const model of ['s23', 's23_plus', 's23_fe', 's24_fe', 'motorola_edge_40']) {
    assert.ok(ids.includes(model), model);
  }
  assert.deepEqual(COMPARISON_DEFAULT, ['s23_fe', 's23', 's23_plus', 's24_fe']);
});

test('motorola edge 40 catalog entry has verified specs and no price tracking', () => {
  const entry = COMPARISON_CATALOG.find((model) => model.id === 'motorola_edge_40');
  assert.equal(entry.tracked, false);
  assert.match(entry.label, /Motorola Edge 40/);
  assert.ok(entry.chip_variants.some((variant) => /Dimensity 8020/.test(variant.chip)));
  assert.equal(entry.battery_mah, 4400);
  assert.equal(entry.security_until, null);
});

// --- T4 (S1/S3/S4/S6/S7): comparison data layer + daily snapshot reader ----
// comparison-data.js is required inside each test (not at the top of the
// file) so a missing module surfaces as individual failing tests instead of
// masking the whole suite while the module does not exist yet.
const comparisonData = () => require('../comparison-data.js');

const dailySnapshot = (overrides = {}) => ({
  schema_version: 1,
  date: '2026-02-16',
  collected_at: '2026-02-16T09:45:00+00:00',
  week: '2026-W08',
  budget: { currency: 'CLP', within_max: 340000, near_max: 370000 },
  sources: { 'https://reusecl.myshopify.com': 'ok' },
  offers: [makeOffer('motorola_edge_50', 299990)],
  ...overrides,
});

test('comparison catalog covers the base Motorola Edge 40, 50 and 60 only', () => {
  const edgeIds = COMPARISON_CATALOG
    .map((entry) => entry.id)
    .filter((id) => id.startsWith('motorola_'));
  assert.deepEqual(edgeIds, ['motorola_edge_40', 'motorola_edge_50', 'motorola_edge_60']);
  const labels = COMPARISON_CATALOG
    .filter((entry) => entry.id.startsWith('motorola_'))
    .map((entry) => entry.label).join(' | ');
  // Variants (Pro/Fusion/Neo/Ultra) may not be catalogued without source data.
  assert.doesNotMatch(labels, /Pro|Fusion|Neo|Ultra/i);
  // The default selection stays the Galaxy models: new entries never change it.
  assert.deepEqual(comparisonSelection(null), COMPARISON_DEFAULT);
  assert.deepEqual(comparisonSelection(['motorola_edge_60']), ['motorola_edge_60']);
});

test('edge 50 and 60 catalog entries carry no unverified spec or benchmark data', () => {
  for (const id of ['motorola_edge_50', 'motorola_edge_60']) {
    const entry = COMPARISON_CATALOG.find((model) => model.id === id);
    assert.ok(entry, id);
    assert.match(entry.label, new RegExp(id.slice(-2)));
    assert.deepEqual(entry.chip_variants, [], `${id} chips`);
    assert.equal(entry.battery_mah, null, `${id} battery`);
    assert.equal(entry.security_until, null, `${id} security`);
    assert.equal(entry.tracked, false, `${id} tracked`);
  }
});

test('no benchmark score is shipped before a source verifies it', () => {
  const { benchmarkEvidence, BENCHMARK_EVIDENCE } = comparisonData();
  assert.deepEqual(BENCHMARK_EVIDENCE, []);
  for (const entry of COMPARISON_CATALOG) {
    const evidence = benchmarkEvidence(entry.id);
    assert.equal(evidence.status, 'unverified', entry.id);
    assert.deepEqual(evidence.scores, [], entry.id);
    assert.deepEqual(evidence.sources, [], entry.id);
    assert.ok(evidence.message && evidence.message.length > 0, entry.id);
  }
});

test('benchmark records are accepted only with source labels (no fabrication)', () => {
  const { validateBenchmarkRecord, benchmarkEvidence } = comparisonData();
  const sourced = {
    model: 's23',
    scores: [{
      metric: 'single_core',
      value: 1800,
      sources: [{ label: 'Fuente verificada', url: 'https://example.com/review' }],
    }],
  };
  assert.deepEqual(validateBenchmarkRecord(sourced), { valid: true, errors: [] });
  assert.deepEqual(
    validateBenchmarkRecord({ model: 's23', scores: [{ metric: 'single_core', value: 1800 }] }),
    { valid: false, errors: ['score_missing_sources'] });
  assert.deepEqual(
    validateBenchmarkRecord({
      model: 's23',
      scores: [{ metric: 'single_core', value: 1800, sources: [{ label: '   ' }] }],
    }),
    { valid: false, errors: ['source_missing_label'] });
  assert.deepEqual(
    validateBenchmarkRecord({
      model: 'motorola_edge_99',
      scores: [{ metric: 'single_core', value: 1, sources: [{ label: 'x' }] }],
    }),
    { valid: false, errors: ['unknown_model'] });
  assert.deepEqual(
    validateBenchmarkRecord({ model: 's23', scores: [] }),
    { valid: false, errors: ['scores_empty'] });
  // A record without sources never turns into evidence, whatever the caller passes.
  const polluted = benchmarkEvidence('s23', [
    { model: 's23', scores: [{ metric: 'single_core', value: 1800 }] },
  ]);
  assert.equal(polluted.status, 'unverified');
  assert.deepEqual(polluted.scores, []);
  assert.deepEqual(polluted.sources, []);
  // An id outside the catalog is an honest unknown state, never fabricated data.
  assert.equal(benchmarkEvidence('motorola_edge_99').status, 'unknown_model');
});

test('valid daily snapshot is read with its full T3 shape preserved', () => {
  const { readDailySnapshot } = comparisonData();
  const result = readDailySnapshot(dailySnapshot());
  assert.equal(result.status, 'ok');
  assert.equal(result.reason, 'valid');
  assert.equal(result.snapshot.schema_version, 1);
  assert.equal(result.snapshot.date, '2026-02-16');
  assert.equal(result.snapshot.collected_at, '2026-02-16T09:45:00+00:00');
  assert.equal(result.snapshot.week, '2026-W08');
  assert.deepEqual(result.snapshot.budget,
    { currency: 'CLP', within_max: 340000, near_max: 370000 });
  assert.deepEqual(result.snapshot.sources, { 'https://reusecl.myshopify.com': 'ok' });
  assert.equal(result.snapshot.offers.length, 1);
  assert.equal(result.snapshot.offers[0].model, 'motorola_edge_50');
  assert.equal(result.snapshot.offers[0].price, 299990);
  // The file content reaches the reader as JSON text too.
  const fromText = readDailySnapshot(JSON.stringify(dailySnapshot()));
  assert.equal(fromText.status, 'ok');
  assert.equal(fromText.snapshot.week, '2026-W08');
});

test('absent daily snapshot returns a safe no-data result', () => {
  const { readDailySnapshot } = comparisonData();
  for (const raw of [undefined, null]) {
    const result = readDailySnapshot(raw);
    assert.equal(result.status, 'no_data');
    assert.equal(result.reason, 'absent');
    assert.equal(result.snapshot, null);
  }
});

test('malformed daily snapshots never throw and never invent data', () => {
  const { readDailySnapshot } = comparisonData();
  const cases = [
    ['broken JSON text', 'no es json {', 'malformed'],
    ['empty text', '', 'malformed'],
    ['numeric text', '42', 'invalid'],
    ['array instead of object', [dailySnapshot()], 'invalid'],
    ['unsupported schema_version', dailySnapshot({ schema_version: 2 }), 'invalid'],
    ['missing date', dailySnapshot({ date: undefined }), 'invalid'],
    ['bad date', dailySnapshot({ date: '16-02-2026' }), 'invalid'],
    ['missing collected_at', dailySnapshot({ collected_at: '' }), 'invalid'],
    ['bad week', dailySnapshot({ week: '2026-08' }), 'invalid'],
    ['offers not an array', dailySnapshot({ offers: 'none' }), 'invalid'],
    ['offers with broken entry', dailySnapshot({ offers: [null] }), 'invalid'],
    ['offer without integer price', dailySnapshot({ offers: [{ model: 's23', price: 'caro' }] }), 'invalid'],
    ['sources not an object', dailySnapshot({ sources: ['ok'] }), 'invalid'],
    ['budget missing caps', dailySnapshot({ budget: { currency: 'CLP' } }), 'invalid'],
    ['budget inverted bands', dailySnapshot({ budget: { currency: 'CLP', within_max: 300000, near_max: 200000 } }), 'invalid'],
  ];
  for (const [name, raw, reason] of cases) {
    const result = readDailySnapshot(raw);
    assert.equal(result.status, 'no_data', name);
    assert.equal(result.reason, reason, name);
    assert.equal(result.snapshot, null, name);
  }
});

test('comparison rows reuse the catalog and add local prices plus benchmark state', () => {
  const { comparisonRows } = comparisonData();
  const rows = comparisonRows(['motorola_edge_50', 's23', 'nope'], [
    makeOffer('motorola_edge_50', 299990),
    makeOffer('motorola_edge_50', 400000), // above the stretch band
    makeOffer('s23', 320000),
    makeOffer('s23', 300000, { available: false }),
  ]);
  assert.deepEqual(rows.map((row) => row.id), ['s23', 'motorola_edge_50']);
  assert.equal(rows[0].best_price, 320000);
  assert.equal(rows[1].best_price, 299990);
  assert.equal(rows[1].label, 'Motorola Edge 50');
  assert.equal(rows[1].battery_mah, null);
  assert.equal(rows[1].benchmark.status, 'unverified');
  // Default selection and empty offers stay honest: no price, no score.
  const defaults = comparisonRows(null, []);
  assert.deepEqual(defaults.map((row) => row.id), COMPARISON_DEFAULT);
  assert.ok(defaults.every((row) => row.best_price === null));
  // Buyer caps narrow which local offers can become a best price.
  const capped = comparisonRows(['s23'],
    [makeOffer('s23', 310000), makeOffer('s23', 330000)],
    { within_max: 300000, near_max: 320000 });
  assert.equal(capped[0].best_price, 310000);
});

test('comparisonSelection filters to the catalog, keeps catalog order, falls back to default', () => {
  assert.deepEqual(
    comparisonSelection(['motorola_edge_40', 's23']),
    ['s23', 'motorola_edge_40'],
  );
  assert.deepEqual(comparisonSelection(['nope', 's23']), ['s23']);
  assert.deepEqual(comparisonSelection(null), COMPARISON_DEFAULT);
  assert.deepEqual(comparisonSelection(undefined), COMPARISON_DEFAULT);
  assert.deepEqual(comparisonSelection([]), []);
  assert.deepEqual(comparisonSelection(['s23', 's23']), ['s23']);
});

// --- T5 (S10/S12): hybrid comparison shell alongside the legacy dashboard --
// Staged plan (L29/L30): the new duel shell lands next to the untouched legacy
// dashboard, so these tests pin both halves — the new section's structure and
// honest empty states, and the legacy anchors/collector ids that must survive
// this interim commit. Markup/styles are read from disk and the new module
// is required lazily, so a missing artifact fails only its own test.
const readProjectFile = (name) =>
  fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const pageHtml = () => readProjectFile('index.html');
const comparisonStyles = () => readProjectFile('comparison.css');
const comparisonUI = () => require('../comparison-ui.js');

test('hybrid duel shell carries a semantic heading, labels and unique ids', () => {
  const html = pageHtml();
  assert.match(html, /<section[^>]*id="duel-comparison"/);
  assert.match(html, /aria-labelledby="duel-comparison-title"/);
  assert.match(html, /<h2 id="duel-comparison-title">/);
  const picker = html.match(/<[^>]*id="duel-picker"[^>]*>/);
  assert.ok(picker, 'duel picker hook missing');
  assert.match(picker[0], /role="group"/);
  const pickerLabel = picker[0].match(/aria-label="([^"]+)"/);
  assert.ok(pickerLabel && pickerLabel[1].trim().length > 5,
    'the duel picker needs a real accessible name');
  assert.match(html, /id="duel-table-body"/);
  assert.match(html, /<caption class="sr-only">/);
  assert.match(html, /<th scope="col">BENCHMARK<\/th>/);
  assert.match(html, /<th scope="col">PRECIO LOCAL<\/th>/);
  // Every id on the page stays unique: the hybrid step must not collide with
  // the legacy dashboard's ids (script.js still renders those panels).
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id on the page');
  for (const fresh of ['duel-comparison', 'duel-picker', 'duel-table-body',
    'duel-benchmark-slot', 'duel-price-slot']) {
    assert.ok(ids.includes(fresh), `missing new hook: ${fresh}`);
  }
});

test('duel shell ships truthful empty benchmark and price slots, no invented numbers', () => {
  const html = pageHtml();
  const start = html.indexOf('id="duel-comparison"');
  const end = html.indexOf('</section>', start);
  const section = html.slice(start, end);
  assert.ok(start >= 0 && end > start, 'duel section must be a closed <section>');
  for (const id of ['duel-benchmark-slot', 'duel-price-slot']) {
    const tag = section.match(new RegExp(`<[^>]*id="${id}"[^>]*>`));
    assert.ok(tag, `missing slot ${id}`);
    assert.match(tag[0], /data-state="empty"/, `${id} must start empty`);
    const message = section.match(new RegExp(`id="${id}"[\\s\\S]*?<p[^>]*>([^<]+)</p>`));
    assert.ok(message && message[1].trim().length > 10, `${id} needs a labeled message`);
    assert.doesNotMatch(message[1], /\d/, `${id} message must not quote figures`);
  }
  // Structural section only: no currency figure may appear anywhere in it.
  assert.doesNotMatch(section, /\$\s?\d/);
  assert.match(section, /Sin precio cargado en esta vista/);
});

test('preserved anchors, charts and collector ids survive the T9 retirement', () => {
  const html = pageHtml();
  const preservedIds = [
    'inicio', 'historial', 'duel-comparison', 'guia', 'mas-ofertas',
    'run-search', 'run-search-status', 'trend-chart', 'histogram-chart',
    'price-update-status', 'pages-note',
  ];
  for (const id of preservedIds) {
    assert.ok(html.includes(`id="${id}"`), `preserved id missing: ${id}`);
  }
  // The superseded legacy panels are gone, not renamed.
  for (const removed of ['ofertas', 'procesadores', 'comparison-picker',
    'model-comparison', 'offers-fe', 'tab-fe', 'panel-fe', 'price-advice']) {
    assert.ok(!html.includes(`id="${removed}"`), `superseded id still present: ${removed}`);
  }
  assert.match(html, /href="#duel-comparison"/);
  assert.match(html, /data\/price-history\.json/);
  assert.match(html, /no ofrece búsqueda en vivo/);
  // The comparison assets stay linked after the retirement.
  assert.match(html, /<link rel="stylesheet" href="styles\.css">/);
  assert.match(html, /<script src="script\.js" defer><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="comparison\.css">/);
  assert.match(html, /<script src="comparison-ui\.js" defer><\/script>/);
});

test('comparison-ui builds honest duel cells from the T4 comparison API', () => {
  const { buildDuelRows, buildDuelCells, buildPickerEntries, EMPTY_SLOTS } = comparisonUI();
  const entries = buildPickerEntries(null);
  assert.equal(entries.length, COMPARISON_CATALOG.length);
  assert.deepEqual(entries.filter((entry) => entry.checked).map((entry) => entry.id),
    COMPARISON_DEFAULT);
  const rows = buildDuelRows(['motorola_edge_50', 's23']);
  assert.deepEqual(rows.map((row) => row.id), ['s23', 'motorola_edge_50']);
  const cellsOf = (row) => Object.fromEntries(
    buildDuelCells(row).map((cell) => [cell.key, cell]));
  const edge = cellsOf(rows[1]);
  // T11 (S13): the sourced chip renders instead of the old empty state.
  assert.equal(edge.chip.text,
    'Snapdragon 7 Gen 1 AE · 4 nm · Adreno 644');
  assert.equal(edge.battery.text, '5.000 mAh · 68 W cable · 15 W inalámbrica');
  assert.equal(edge.security.text, 'Sin dato confirmado');
  assert.equal(edge.benchmark.text, 'Sin dato confirmado');
  // T11 (S13): every figure the Edge 50 cells render comes from its sourced
  // GSMArena spec sheet — the no-spec cells still name their empty state.
  const edgeSpec = COMPARISON_CATALOG
    .find((entry) => entry.id === 'motorola_edge_50').spec;
  assert.equal(edge.display.state, 'ok');
  assert.ok(edge.display.text.includes(edgeSpec.display.resolution));
  assert.ok(edge.battery.text.includes('5.000 mAh'));
  assert.ok(edge.camera.text.includes(`+ ${edgeSpec.camera.tele.mp} MP tele`));
  assert.ok(edge.updates.text.includes(`${edgeSpec.os.major_updates} OS mayores`));
  const s23 = cellsOf(rows[0]);
  assert.match(s23.chip.text, /Snapdragon 8 Gen 2 · 4 nm · Adreno 740/);
  assert.match(s23.battery.text, /3\.900\s*mAh/);
  // T5 renders no price yet: the column states its pending slot honestly.
  assert.equal(s23.price.text, 'Sin precio cargado en esta vista');
  assert.equal(s23.benchmark.text, 'Sin dato confirmado');
  assert.ok(EMPTY_SLOTS.price.length > 10);
  assert.doesNotMatch(EMPTY_SLOTS.benchmark, /\d/);
});

test('duel shell mounts only in a browser and its stylesheet stays scoped', () => {
  const { mountDuelShell } = comparisonUI();
  assert.equal(mountDuelShell(undefined), false);
  assert.equal(mountDuelShell({}), false);
  const css = comparisonStyles();
  assert.match(css, /\.duel-shell\b/);
  // Cleanup of the legacy panels belongs to T7: this stylesheet must not
  // redefine or remove any legacy dashboard rule.
  for (const legacy of ['.hero {', '.tabs {', '.deal-panel {', '.price-strip {',
    '.processors {', '.fan-grid {', '.chart-grid {', '.recommendation {']) {
    assert.ok(!css.includes(legacy), `legacy selector touched: ${legacy}`);
  }
});

// --- T11 (S13): sourced hardware spec sheet + per-area duel leaders -------
// Every hardware value the duel renders is copied from the GSMArena page
// named in the entry's spec.source; nothing is inferred or completed, and no
// benchmark number exists anywhere while T2 stays blocked.
const HARDWARE_SPEC_EXPECTATIONS = {
  s23: {
    url: 'https://www.gsmarena.com/samsung_galaxy_s23-12082.php',
    display: { type: 'Dynamic AMOLED 2X', size_in: 6.1, hz: 120, resolution: '1080x2340', nits: 1750 },
    battery: { mah: 3900 },
    charging: { wired_w: 25, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: { mp: 10, zoom: '3x', ois: true }, uw: { mp: 12 }, selfie_mp: 12,
    },
    chip: { name: 'Snapdragon 8 Gen 2', process_nm: 4, gpu: 'Adreno 740' },
    os: { version: 'Android 13', major_updates: 4 },
    weight_g: 168,
  },
  s23_plus: {
    url: 'https://www.gsmarena.com/samsung_galaxy_s23_plus-12083.php',
    display: { type: 'Dynamic AMOLED 2X', size_in: 6.6, hz: 120, resolution: '1080x2340', nits: 1750 },
    battery: { mah: 4700 },
    charging: { wired_w: 45, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: { mp: 10, zoom: '3x', ois: true }, uw: { mp: 12 }, selfie_mp: 12,
    },
    chip: { name: 'Snapdragon 8 Gen 2', process_nm: 4, gpu: 'Adreno 740' },
    os: { version: 'Android 13', major_updates: 4 },
    weight_g: 196,
  },
  s23_fe: {
    url: 'https://www.gsmarena.com/samsung_galaxy_s23_fe-12520.php',
    display: { type: 'Dynamic AMOLED 2X', size_in: 6.4, hz: 120, resolution: '1080x2340', nits: 1450 },
    battery: { mah: 4500 },
    charging: { wired_w: 25, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: { mp: 8, zoom: '3x', ois: true }, uw: { mp: 12 }, selfie_mp: 10,
    },
    chip: { name: 'Exynos 2200', process_nm: 4, gpu: 'Xclipse 920', note: 'Snapdragon 8 Gen 1 · Adreno 730 en EE. UU.' },
    os: { version: 'Android 13', major_updates: 4 },
    weight_g: 209,
  },
  s24_fe: {
    url: 'https://www.gsmarena.com/samsung_galaxy_s24_fe-13262.php',
    display: { type: 'Dynamic AMOLED 2X', size_in: 6.7, hz: 120, resolution: '1080x2340', nits: 1900 },
    battery: { mah: 4700 },
    charging: { wired_w: 25, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: { mp: 8, zoom: '3x', ois: true }, uw: { mp: 12 }, selfie_mp: 10,
    },
    chip: { name: 'Exynos 2400e', process_nm: 4, gpu: 'Xclipse 940' },
    os: { version: 'Android 14', major_updates: 7 },
    weight_g: 213,
  },
  motorola_edge_40: {
    url: 'https://www.gsmarena.com/motorola_edge_40-12204.php',
    display: { type: 'P-OLED', size_in: 6.55, hz: 144, resolution: '1080x2400', nits: 1200 },
    battery: { mah: 4400 },
    charging: { wired_w: 68, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: null, uw: { mp: 13, af: true }, selfie_mp: 32,
    },
    chip: { name: 'Dimensity 8020', process_nm: 6, gpu: 'Mali-G77 MC9' },
    os: { version: 'Android 13', major_updates: 2 },
    weight_g: 167,
  },
  motorola_edge_50: {
    url: 'https://www.gsmarena.com/motorola_edge_50-13231.php',
    display: { type: 'P-OLED', size_in: 6.7, hz: 120, resolution: '1220x2712', nits: 1600 },
    battery: { mah: 5000 },
    charging: { wired_w: 68, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: { mp: 10, zoom: '3x', ois: true }, uw: { mp: 13 }, selfie_mp: 32,
    },
    chip: { name: 'Snapdragon 7 Gen 1 AE', process_nm: 4, gpu: 'Adreno 644' },
    os: { version: 'Android 14', major_updates: 5 },
    weight_g: 180,
  },
  motorola_edge_60: {
    url: 'https://www.gsmarena.com/motorola_edge_60-13779.php',
    display: { type: 'P-OLED', size_in: 6.67, hz: 120, resolution: '1220x2712', nits: 4500 },
    battery: { mah: 5200 },
    charging: { wired_w: 68, wireless_w: null },
    camera: {
      main_mp: 50, main_ois: true,
      tele: { mp: 10, zoom: '3x', ois: true }, uw: { mp: 50 }, selfie_mp: 50,
    },
    chip: { name: 'Dimensity 7300', process_nm: 4, gpu: 'Mali-G615 MC2', note: 'Dimensity 7400 en India' },
    os: { version: 'Android 15', major_updates: 3 },
    weight_g: 179,
  },
};

test('every catalog entry carries its GSMArena-sourced hardware spec values', () => {
  assert.deepEqual(
    Object.keys(HARDWARE_SPEC_EXPECTATIONS).sort(),
    COMPARISON_CATALOG.map((entry) => entry.id).sort(),
    'the expected spec sheet must cover exactly the catalog',
  );
  for (const [id, expected] of Object.entries(HARDWARE_SPEC_EXPECTATIONS)) {
    const entry = COMPARISON_CATALOG.find((model) => model.id === id);
    const spec = entry.spec;
    assert.ok(spec && typeof spec === 'object', `spec missing for ${id}`);
    assert.equal(spec.source.label, 'GSMArena', id);
    assert.equal(spec.source.url, expected.url, `source url for ${id}`);
    assert.deepEqual(spec.display, expected.display, `display for ${id}`);
    assert.deepEqual(spec.chip, expected.chip, `chip for ${id}`);
    assert.deepEqual(spec.battery, expected.battery, `battery for ${id}`);
    assert.deepEqual(spec.charging, expected.charging, `charging for ${id}`);
    assert.deepEqual(spec.camera, expected.camera, `camera for ${id}`);
    assert.deepEqual(spec.os, expected.os, `os for ${id}`);
    assert.equal(spec.weight_g, expected.weight_g, `weight for ${id}`);
    // T11 adds data without moving the pre-existing fields or their behavior.
    assert.ok('chip_variants' in entry, id);
    assert.ok('battery_mah' in entry, id);
    assert.ok('security_until' in entry, id);
    assert.ok('tracked' in entry, id);
    assert.equal(entry.security_until,
      id.startsWith('motorola_') ? null : entry.security_until, id);
  }
  // The legacy support/spec windows still agree with the support table.
  for (const key of Object.keys(MODEL_SPECS)) {
    const entry = COMPARISON_CATALOG.find((model) => model.id === key);
    assert.equal(entry.battery_mah, MODEL_SPECS[key].battery_mah, key);
    assert.equal(entry.security_until, MODEL_UPDATE_SUPPORT[key].security_until, key);
  }
});

test('duel hardware cells render each sourced spec and name the empty state', () => {
  const { buildDuelRows, buildDuelCells, NO_DATA } = comparisonUI();
  const rows = buildDuelRows(COMPARISON_CATALOG.map((entry) => entry.id));
  assert.equal(rows.length, COMPARISON_CATALOG.length);
  const cellsOf = (id) => Object.fromEntries(
    buildDuelCells(rows.find((row) => row.id === id), rows).map((cell) => [cell.key, cell]));
  const s23 = cellsOf('s23');
  assert.equal(s23.display.text, '6,1″ · Dynamic AMOLED 2X · 120 Hz · 1080x2340 · 1.750 nits');
  assert.equal(s23.battery.text, '3.900 mAh · 25 W cable · 15 W inalámbrica');
  assert.equal(s23.camera.text, '50 MP OIS + 10 MP tele 3x OIS + 12 MP ultrawide · Frontal 12 MP');
  assert.equal(s23.updates.text, '4 OS mayores · Android 13');
  const edge40 = cellsOf('motorola_edge_40');
  assert.equal(edge40.display.text, '6,55″ · P-OLED · 144 Hz · 1080x2400 · 1.200 nits');
  assert.equal(edge40.battery.text, '4.400 mAh · 68 W cable · 15 W inalámbrica');
  // The Edge 40 has no telephoto: the source confirms the absence, so the
  // cell names it instead of dropping or inventing the lens.
  assert.equal(edge40.camera.text, '50 MP OIS + 13 MP ultrawide AF · sin telefoto · Frontal 32 MP');
  assert.equal(edge40.updates.text, '2 OS mayores · Android 13');
  const edge60 = cellsOf('motorola_edge_60');
  assert.equal(edge60.display.text, '6,67″ · P-OLED · 120 Hz · 1220x2712 · 4.500 nits');
  assert.equal(edge60.battery.text, '5.200 mAh · 68 W cable · sin inalámbrica');
  assert.equal(edge60.camera.text, '50 MP OIS + 10 MP tele 3x OIS + 50 MP ultrawide · Frontal 50 MP');
  assert.equal(edge60.updates.text, '3 OS mayores · Android 15');
  // A row without a sourced spec object renders the named empty state.
  const unknown = Object.fromEntries(buildDuelCells({
    id: 'motorola_edge_99',
    label: 'Fuera del catálogo',
    chip_variants: [],
    battery_mah: null,
    security_until: null,
    tracked: false,
    best_price: null,
    benchmark: { status: 'unverified' },
  }).map((cell) => [cell.key, cell]));
  for (const key of ['display', 'battery', 'camera', 'updates']) {
    assert.equal(unknown[key].text, NO_DATA, key);
    assert.equal(unknown[key].state, 'missing', key);
  }
});

test('per-area leader badges mark the strictly higher value and never a tie', () => {
  const { buildDuelRows, buildDuelCells, duelLeaders, DUEL_AREAS, LEADER_BADGE_TEXT } =
    comparisonUI();
  // Only directly comparable numbers decide an area winner: no camera and
  // no processor comparison (composition is shown as facts, T2 is blocked).
  assert.deepEqual(DUEL_AREAS.map((area) => area.key).sort(), [
    'battery_mah', 'charging_wired', 'charging_wireless',
    'display_hz', 'display_nits', 'os_major_updates',
  ]);
  const defaults = buildDuelRows(null);
  const leaders = duelLeaders(defaults);
  assert.equal(leaders.charging_wired, 's23_plus'); // 45 W vs three 25 W
  assert.equal(leaders.display_nits, 's24_fe'); // 1900 vs 1450/1750/1750
  assert.equal(leaders.os_major_updates, 's24_fe'); // 7 vs three 4s
  assert.equal(leaders.battery_mah, null); // 4700 mAh tie at the top
  assert.equal(leaders.display_hz, null); // everybody is 120 Hz
  assert.equal(leaders.charging_wireless, null); // everybody is 15 W
  // Cross-family duel: every number wins or ties on its own.
  const cross = buildDuelRows(['s23', 'motorola_edge_40']);
  const crossLeaders = duelLeaders(cross);
  assert.equal(crossLeaders.battery_mah, 'motorola_edge_40'); // 4400 > 3900
  assert.equal(crossLeaders.display_hz, 'motorola_edge_40'); // 144 > 120
  assert.equal(crossLeaders.charging_wired, 'motorola_edge_40'); // 68 > 25
  assert.equal(crossLeaders.display_nits, 's23'); // 1750 > 1200
  assert.equal(crossLeaders.os_major_updates, 's23'); // 4 > 2
  assert.equal(crossLeaders.charging_wireless, null); // 15 vs 15 tie
  const cellsOf = (id) => Object.fromEntries(
    buildDuelCells(cross.find((row) => row.id === id), cross)
      .map((cell) => [cell.key, cell]));
  const edge40 = cellsOf('motorola_edge_40');
  assert.equal(edge40.battery.leader, true);
  assert.equal(edge40.display.leader, true); // leads on 144 Hz
  assert.equal(edge40.updates.leader, false);
  const s23 = cellsOf('s23');
  assert.equal(s23.display.leader, true); // leads on nits even at 120 Hz
  assert.equal(s23.battery.leader, false);
  assert.equal(s23.updates.leader, true);
  for (const cells of [edge40, s23]) {
    assert.equal(cells.camera.leader, false, 'cameras never get a winner badge');
    assert.equal(cells.chip.leader, false, 'processors never get a winner badge');
    assert.equal(cells.benchmark.leader, false);
  }
  // One phone selected: there is nobody to compare with, so no badge at all.
  const solo = buildDuelRows(['s23']);
  assert.ok(Object.values(duelLeaders(solo)).every((winner) => winner === null));
  assert.ok(buildDuelCells(solo[0], solo).every((cell) => cell.leader === false));
  assert.equal(LEADER_BADGE_TEXT, 'líder en área');
});

test('no benchmark number reaches any duel cell while T2 stays blocked', () => {
  const { buildDuelRows, buildDuelCells, EMPTY_SLOTS } = comparisonUI();
  const rows = buildDuelRows(COMPARISON_CATALOG.map((entry) => entry.id),
    [makeOffer('s23', 320000)]);
  for (const row of rows) {
    const cells = buildDuelCells(row, rows);
    const benchmark = cells.find((cell) => cell.key === 'benchmark');
    assert.equal(benchmark.state, 'empty', row.id);
    assert.equal(benchmark.text, 'Sin dato confirmado', row.id);
    assert.doesNotMatch(benchmark.text, /\d/, row.id);
    for (const cell of cells) {
      assert.doesNotMatch(cell.text, /antutu|geekbench|score|puntuaci/i,
        `${row.id} ${cell.key}`);
    }
  }
  assert.doesNotMatch(EMPTY_SLOTS.benchmark, /\d/);
});

test('duel table headers match the rendered column labels and the column count', () => {
  const { buildDuelRows, buildDuelCells, DUEL_COLUMN_LABELS, DUEL_COLUMN_COUNT } =
    comparisonUI();
  const html = pageHtml();
  const start = html.indexOf('id="duel-table"');
  const end = html.indexOf('</table>', start);
  assert.ok(start >= 0 && end > start, 'duel table missing');
  const table = html.slice(start, end);
  const headers = [...table.matchAll(/<th scope="col">([^<]+)<\/th>/g)]
    .map((match) => match[1]);
  const rows = buildDuelRows(null);
  const labels = buildDuelCells(rows[0], rows).map((cell) => cell.label);
  // Same column names on both sides (the header row is styled uppercase).
  assert.deepEqual(headers.map((header) => header.toLowerCase()),
    labels.map((label) => label.toLowerCase()));
  assert.deepEqual(labels, DUEL_COLUMN_LABELS);
  assert.equal(DUEL_COLUMN_COUNT, labels.length);
  assert.equal(headers.length, DUEL_COLUMN_COUNT);
  // The static loading row and the renderer span every column.
  assert.match(table, /<td colspan="9">/);
  assert.match(readProjectFile('comparison-ui.js'), /cell\.colSpan = DUEL_COLUMN_COUNT/);
  assert.match(html, /<caption class="sr-only">[^<]*pantalla[^<]*c[áa]maras[^<]*<\/caption>/i);
});

// --- T7 (S4/S5/S6/S7/S12): the page module consumes the committed T6
// adapter and renders weekly/daily/link states into the hybrid duel shell.
// Both modules are required lazily like the T4/T5 ones, so a missing
// artifact fails only its own tests instead of masking the whole suite.
const comparisonPage = () => require('../comparison-page.js');
const comparisonAdapter = () => require('../comparison-price-data.js');

test('T7 page module delegates price loading to the committed T6 adapter', () => {
  const pageSource = readProjectFile('comparison-page.js');
  // One implementation: the page requires the adapter in Node and reads the
  // browser global after it loads in index.html.
  assert.match(pageSource, /require\('\.\/comparison-price-data\.js'\)/);
  assert.match(pageSource, /S23ComparisonPriceData/);
  // No duplicate weekly/daily path, loading or validation logic remains in
  // the page module: paths, fetches and reader validation belong to T6.
  assert.doesNotMatch(pageSource, /data\/price-history\.json/);
  assert.doesNotMatch(pageSource, /data\/daily-snapshots/);
  assert.doesNotMatch(pageSource, /readDailySnapshot/);
  assert.doesNotMatch(pageSource, /\\d\{4\}-\\d\{2\}-\\d\{2\}/);
  assert.doesNotMatch(pageSource, /\bfetch\s*\(/);
  const page = comparisonPage();
  const adapter = comparisonAdapter();
  for (const name of ['WEEKLY_PATH', 'DAILY_DIR', 'localDayString',
    'dailySnapshotPath', 'loadWeekly', 'loadDailySnapshot', 'resolvePriceSource']) {
    assert.ok(!(name in page), `${name} belongs to the T6 adapter, not the page`);
    assert.ok(name in adapter, `${name} missing from the T6 adapter`);
  }
  for (const name of ['formatTimestamp', 'sourceLabel', 'safeOfferUrl',
    'selectLocalOffers', 'dailyStatusText', 'priceSlotText', 'offersStateText',
    'refresh', 'mountDuelPage']) {
    assert.ok(name in page, `page surface missing: ${name}`);
  }
});

test('T7 page renders the adapter weekly/daily states, timestamp and offer copy', async () => {
  const page = comparisonPage();
  const adapter = comparisonAdapter();
  const weeklyHistory = history({
    '2026-W07': {
      collected_at: '2026-02-16T09:00:00+00:00',
      offers: [makeOffer('s23', 320000, {
        source: 'https://dlphone.cl',
        url: 'https://dlphone.cl/products/samsung-galaxy-s23',
      })],
    },
  });
  const weekly = await adapter.loadWeekly(async () => ({
    ok: true, status: 200, json: async () => weeklyHistory,
  }));
  const absent = await adapter.loadDailySnapshot('2026-02-16',
    async () => ({ ok: false, status: 404 }));
  const valid = await adapter.loadDailySnapshot('2026-02-16', async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify(dailySnapshot({
      offers: [makeOffer('motorola_edge_50', 299990)],
    })),
  }));
  const malformed = await adapter.loadDailySnapshot('2026-02-16',
    async () => ({ ok: true, status: 200, text: async () => 'no es json {' }));

  // Weekly default when the daily file is missing: the adapter picks the
  // source, the page renders its state honestly.
  const weeklySource = adapter.resolvePriceSource(weekly, absent);
  assert.equal(weeklySource.source, 'weekly');
  const weeklySlot = page.priceSlotText(weeklySource,
    weekly.status !== 'ok' ? weekly.reason : null);
  assert.equal(weeklySlot.state, 'ok');
  assert.match(weeklySlot.text, /captura semanal 2026-W07/);
  assert.match(weeklySlot.text, /recolectado el/);
  assert.match(page.offersStateText(weeklySource),
    /Ofertas de la captura semanal 2026-W07/);
  // The page keeps catalog/band presentation policy on adapter offers.
  const picked = page.selectLocalOffers(weeklySource.offers,
    { within_max: 340000, near_max: 370000 });
  assert.deepEqual(picked.map((offer) => [offer.model, offer.price]),
    [['s23', 320000]]);
  assert.deepEqual(page.selectLocalOffers([makeOffer('s23', 400000)],
    { within_max: 340000, near_max: 370000 }), []);

  // A valid daily file wins and its collection timestamp reaches the copy.
  const dailySource = adapter.resolvePriceSource(weekly, valid);
  assert.equal(dailySource.source, 'daily');
  const formatted = page.formatTimestamp('2026-02-16T09:45:00+00:00');
  assert.equal(page.dailyStatusText(valid),
    `Snapshot diario del 2026-02-16: recolectado el ${formatted}.`);
  const dailySlot = page.priceSlotText(dailySource, null);
  assert.equal(dailySlot.state, 'ok');
  assert.match(dailySlot.text, /snapshot diario del 2026-02-16/);
  assert.match(dailySlot.text,
    new RegExp(formatted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(page.offersStateText(dailySource)
    .startsWith('Ofertas del snapshot diario del 2026-02-16'));

  // Every honest state renders a named line; no partial or invented data.
  assert.match(page.dailyStatusText({ status: 'loading', date: '2026-02-16' }),
    /Cargando el snapshot diario de 2026-02-16/);
  assert.ok(page.dailyStatusText({ status: 'loading', date: '2026-02-16' })
    .includes(adapter.dailySnapshotPath('2026-02-16')));
  assert.match(page.dailyStatusText(absent), /Sin snapshot publicado para 2026-02-16/);
  assert.match(page.dailyStatusText(malformed), /no cumple el formato/);
  assert.match(page.dailyStatusText(
    { status: 'invalid', reason: 'bad_date', date: '16-02-2026', path: null }),
  /Fecha inválida/);
  assert.match(page.dailyStatusText(
    { status: 'error', reason: 'network', date: '2026-02-16', path: absent.path }),
  /No se pudo leer data\/daily-snapshots\/2026-02-16\.json/);
  assert.match(page.dailyStatusText({ status: 'idle' }), /Elegí un día/);

  // Unreadable weekly history: empty slot naming the adapter's own path.
  const broken = await adapter.loadWeekly(async () => { throw new TypeError('down'); });
  const empty = adapter.resolvePriceSource(broken, absent);
  const emptySlot = page.priceSlotText(empty, broken.reason);
  assert.equal(emptySlot.state, 'empty');
  assert.ok(emptySlot.text.includes(adapter.WEEKLY_PATH));
  assert.equal(page.priceSlotText(null).state, 'empty');
});

test('live offer links reuse the single existing allowlist and the eight live search URLs stay put', () => {
  const page = comparisonPage();
  const href = (source, url) => page.safeOfferUrl({ source, url });
  // Existing allowlist, unchanged: the four collector sources and their
  // direct/shopify hosts.
  assert.equal(href('https://reusecl.myshopify.com',
    'https://reuse.cl/products/a?variant=1'), 'https://reuse.cl/products/a?variant=1');
  assert.equal(href('https://reusecl.myshopify.com',
    'https://www.reuse.cl/search?q=x'), 'https://www.reuse.cl/search?q=x');
  assert.equal(href('https://bogedaoportunidades.myshopify.com',
    'https://bodegaoportunidades.cl/collections/samsung'),
  'https://bodegaoportunidades.cl/collections/samsung');
  assert.equal(href('https://dlphone.cl',
    'https://www.dlphone.cl/products/a'), 'https://www.dlphone.cl/products/a');
  assert.equal(href('https://dlphone.cl',
    'https://d8f7f8-76.myshopify.com/products/a'), 'https://d8f7f8-76.myshopify.com/products/a');
  assert.equal(href('https://comprala.cl',
    'https://comprala-cl.myshopify.com/products/a'), 'https://comprala-cl.myshopify.com/products/a');
  // Same-host fallback for a source host that needs no alias list.
  assert.equal(href('https://other.cl',
    'https://other.cl/products/a'), 'https://other.cl/products/a');
  // Rejected: cross-host, non-https, credentials, port, junk.
  assert.equal(href('https://dlphone.cl', 'https://evil.example/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'http://dlphone.cl/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'https://user:pass@dlphone.cl/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'https://dlphone.cl:8443/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'javascript:alert(1)'), null);
  assert.equal(href('https://dlphone.cl', 'not a url'), null);
  assert.equal(href('https://dlphone.cl', undefined), null);
  assert.equal(href(undefined, 'https://dlphone.cl/products/a'), null);
  assert.equal(href('nope', 'https://dlphone.cl/products/a'), null);
  // The eight retained live search URLs in the hybrid page are untouched.
  const html = pageHtml();
  const liveUrls = [...html.matchAll(/<a class="link-button" href="(https:[^"]+)"/g)]
    .map((match) => match[1]);
  assert.deepEqual(liveUrls, [
    'https://www.reuse.cl/search?q=Samsung%20Galaxy%20S23&type=product',
    'https://bodegaoportunidades.cl/collections/samsung',
    'https://www.falabella.com/falabella-cl/shop/samsung-reacondicionado',
    'https://catalogo.movistar.cl/tienda/outlet/celulares-reacondicionados',
    'https://www.smartdeal.cl/samsung-reacondicionado-chile/',
    'https://reacondi.cl/en/galaxy-s23/',
    'https://reacondi.cl/en/galaxy-s23-fe/',
    'https://ofertitas.cl/',
  ]);
  // One allowlist: after the T9 retirement the offer rows are rendered only
  // by comparison-page.js from its shared host table; script.js keeps no copy
  // and renders no offer tables.
  const script = readProjectFile('script.js');
  assert.doesNotMatch(script, /safeOfferUrl/);
  assert.doesNotMatch(script, /reusecl\.myshopify\.com/);
  const pageModule = readProjectFile('comparison-page.js');
  assert.match(pageModule, /function safeOfferUrl/);
});

test('benchmark cells stay no-source while local prices are wired into the duel', () => {
  const { buildDuelRows, buildDuelCells, setDuelPriceContext, getDuelPriceContext } =
    comparisonUI();
  const context = setDuelPriceContext({
    offers: [makeOffer('s23', 320000), makeOffer('motorola_edge_50', 299990)],
    budget: { within_max: 340000, near_max: 370000 },
  });
  try {
    assert.equal(context.offers.length, 2);
    assert.deepEqual(getDuelPriceContext().budget,
      { within_max: 340000, near_max: 370000 });
    const rows = buildDuelRows(['s23', 'motorola_edge_50'],
      context.offers, context.budget);
    const cellsOf = (row) => Object.fromEntries(
      buildDuelCells(row).map((cell) => [cell.key, cell]));
    const samsung = cellsOf(rows[0]);
    assert.equal(samsung.price.state, 'ok');
    assert.equal(samsung.price.text, formatCLP(320000));
    assert.match(samsung.price.text, /320/);
    const edge = cellsOf(rows[1]);
    assert.equal(edge.price.state, 'ok');
    assert.match(edge.price.text, /299\.990/);
    // T4's no-source benchmark state holds for every row, with prices on
    // screen: no numeric benchmark value may appear before T2 verifies one.
    for (const row of rows) {
      const benchmark = buildDuelCells(row)
        .find((cell) => cell.key === 'benchmark');
      assert.equal(benchmark.state, 'empty', row.id);
      assert.equal(benchmark.text, 'Sin dato confirmado', row.id);
      assert.doesNotMatch(benchmark.text, /\d/, row.id);
    }
  } finally {
    setDuelPriceContext({ offers: [], budget: null });
  }
  // The empty context keeps the T5 honest pending/untracked messages.
  const cleared = buildDuelRows(['s23', 'motorola_edge_50']);
  const cells = Object.fromEntries(buildDuelCells(cleared[0])
    .map((cell) => [cell.key, cell]));
  assert.equal(cells.price.state, 'pending');
  assert.equal(cells.price.text, 'Sin precio cargado en esta vista');
});

test('T7 wiring hooks ship in the hybrid page and load in adapter order', () => {
  const html = pageHtml();
  assert.match(html, /<script src="comparison-price-data\.js" defer><\/script>/);
  assert.match(html, /<script src="comparison-page\.js" defer><\/script>/);
  assert.ok(html.indexOf('comparison-ui.js') < html.indexOf('comparison-price-data.js'),
    'adapter must load after the UI module');
  assert.ok(html.indexOf('comparison-price-data.js') < html.indexOf('comparison-page.js'),
    'page module must load after the adapter it consumes');
  assert.ok(html.indexOf('comparison-page.js') < html.indexOf('script.js'),
    'page module must load before the legacy script');
  const dateInput = html.match(/<[^>]*id="duel-date"[^>]*>/);
  assert.ok(dateInput, 'daily date input missing');
  assert.match(dateInput[0], /type="date"/);
  assert.match(dateInput[0], /aria-describedby="duel-date-status"/);
  const label = html.match(/<label[^>]*for="duel-date"[^>]*>([^<]+)</);
  assert.ok(label && label[1].trim().length > 5, 'date input needs a real label');
  assert.match(html, /id="duel-date-status"/);
  assert.match(html, /id="duel-offers-body"/);
  // The direct dated path is spelled out for the visitor (no manifest: Pages
  // cannot enumerate the directory).
  assert.match(html, /data\/daily-snapshots/);
  const { mountDuelPage } = comparisonPage();
  assert.equal(mountDuelPage(undefined), false);
  assert.equal(mountDuelPage({}), false);
});
