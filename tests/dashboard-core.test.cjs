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

test('comparison catalog covers the sourced Motorola Edge generations', () => {
  const edgeIds = COMPARISON_CATALOG
    .map((entry) => entry.id)
    .filter((id) => id.startsWith('motorola_'));
  assert.deepEqual(edgeIds, ['motorola_edge_40', 'motorola_edge_50',
    'motorola_edge_60', 'motorola_edge_70', 'motorola_edge_70_fusion']);
  const labels = COMPARISON_CATALOG
    .filter((entry) => entry.id.startsWith('motorola_'))
    .map((entry) => entry.label).join(' | ');
  assert.match(labels, /Motorola Edge 70/);
  assert.match(labels, /Motorola Edge 70 Fusion/);
  // Only the sourced Fusion variant is listed; unsourced Pro/Neo/Ultra stay out.
  assert.doesNotMatch(labels, /Pro|Neo|Ultra/i);
  // The default selection stays the Galaxy models: new entries never change it.
  assert.deepEqual(comparisonSelection(null), COMPARISON_DEFAULT);
  assert.deepEqual(comparisonSelection(['motorola_edge_60']), ['motorola_edge_60']);
  assert.deepEqual(comparisonSelection(['motorola_edge_70_fusion']), ['motorola_edge_70_fusion']);
});

test('edge 70 and fusion are sourced, untracked catalog entries', () => {
  for (const [id, label, url] of [
    ['motorola_edge_70', 'Motorola Edge 70',
      'https://www.gsmarena.com/motorola_edge_70_5g-14216.php'],
    ['motorola_edge_70_fusion', 'Motorola Edge 70 Fusion',
      'https://www.gsmarena.com/motorola_edge_70_fusion_5g-14432.php'],
  ]) {
    const entry = COMPARISON_CATALOG.find((model) => model.id === id);
    assert.ok(entry, id);
    assert.equal(entry.label, label, id);
    assert.deepEqual(entry.chip_variants, [], `${id} chips`);
    assert.equal(entry.battery_mah, null, `${id} battery`);
    assert.equal(entry.security_until, null, `${id} security`);
    assert.equal(entry.tracked, false, `${id} tracked`);
    assert.equal(entry.spec.source.label, 'GSMArena', id);
    assert.equal(entry.spec.source.url, url, id);
  }
  const edge70 = COMPARISON_CATALOG.find((model) => model.id === 'motorola_edge_70');
  const fusion = COMPARISON_CATALOG.find((model) => model.id === 'motorola_edge_70_fusion');
  // Both notes are GSMArena copy, not inferred values.
  assert.equal(edge70.spec.os.note, 'hasta 3 o 4 OS mayores según el mercado');
  assert.equal(fusion.spec.battery_note, '7.000 mAh solo en India');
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
const duelHtml = () => readProjectFile('comparacion.html');
const comparisonStyles = () => readProjectFile('comparison.css');
const comparisonUI = () => require('../comparison-ui.js');

test('hybrid duel shell carries a semantic heading, labels and unique ids', () => {
  const html = duelHtml();
  assert.match(html, /<section[^>]*id="duel-comparison"/);
  assert.match(html, /aria-labelledby="duel-comparison-title"/);
  assert.match(html, /<h2 id="duel-comparison-title">/);
  const picker = html.match(/<[^>]*id="duel-picker"[^>]*>/);
  assert.ok(picker, 'duel picker hook missing');
  assert.match(picker[0], /role="group"/);
  const pickerLabel = picker[0].match(/aria-label="([^"]+)"/);
  assert.ok(pickerLabel && pickerLabel[1].trim().length > 5,
    'the duel picker needs a real accessible name');
  const cards = html.match(/<[^>]*id="duel-cards"[^>]*>/);
  assert.ok(cards, 'duel cards hook missing');
  assert.match(cards[0], /role="group"/);
  assert.match(cards[0], /aria-label="[^"]+"/);
  assert.match(html, /id="duel-leader-summary"/);
  assert.match(html, /Cargando el comparador del catálogo…/);
  // The nine-column table (caption, header row and colspan loading row) is
  // gone; the benchmark and price slots stay exactly where they were.
  assert.doesNotMatch(html, /id="duel-table(?:-body)?"/);
  assert.doesNotMatch(html, /class="duel-table/);
  assert.doesNotMatch(html, /<th scope="col">BENCHMARK<\/th>/);
  // Every id on the page stays unique: the hybrid step must not collide with
  // the legacy dashboard's ids (script.js still renders those panels).
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id on the page');
  for (const fresh of ['duel-comparison', 'duel-picker', 'duel-cards',
    'duel-leader-summary', 'duel-benchmark-slot', 'duel-price-slot']) {
    assert.ok(ids.includes(fresh), `missing new hook: ${fresh}`);
  }
  const index = pageHtml();
  const indexIds = [...index.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(indexIds).size, indexIds.length, 'duplicate id on the index page');
  assert.ok(!index.includes('id="duel-comparison"'),
    'the duel shell belongs on the subpage, not on the price page');
});

test('duel shell ships truthful empty benchmark and price slots, no invented numbers', () => {
  const html = duelHtml();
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
  const duel = duelHtml();
  const preservedIds = [
    'inicio', 'historial', 'guia', 'mas-ofertas',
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
  assert.match(html, /href="comparacion\.html"/);
  assert.match(html, /data\/price-history\.json/);
  assert.match(html, /no ofrece búsqueda en vivo/);
  // The comparison assets stay linked after the retirement.
  assert.match(html, /<link rel="stylesheet" href="styles\.css">/);
  assert.match(html, /<script src="script\.js" defer><\/script>/);
  assert.match(duel, /<link rel="stylesheet" href="comparison\.css">/);
  assert.match(duel, /<script src="comparison-ui\.js" defer><\/script>/);
  assert.ok(duelHtml().includes('id="duel-comparison"'));
  for (const hook of ['duel-comparison', 'duel-picker', 'duel-cards',
    'duel-leader-summary', 'duel-benchmark-slot', 'duel-price-slot']) {
    assert.ok(duelHtml().includes(`id="${hook}"`), `duel hook missing from the subpage: ${hook}`);
  }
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
  motorola_edge_70: {
    url: 'https://www.gsmarena.com/motorola_edge_70_5g-14216.php',
    display: { type: 'P-OLED', size_in: 6.7, hz: 120, resolution: '1220x2712', nits: 4500 },
    battery: { mah: 4800 },
    charging: { wired_w: 68, wireless_w: 15 },
    camera: {
      main_mp: 50, main_ois: true,
      tele: null, uw: { mp: 50 }, selfie_mp: 50,
    },
    chip: { name: 'Snapdragon 7 Gen 4', process_nm: 4, gpu: 'Adreno 722' },
    os: { version: 'Android 16', major_updates: 3, note: 'hasta 3 o 4 OS mayores según el mercado' },
    weight_g: 159,
  },
  motorola_edge_70_fusion: {
    url: 'https://www.gsmarena.com/motorola_edge_70_fusion_5g-14432.php',
    display: { type: 'AMOLED', size_in: 6.78, hz: 144, resolution: '1272x2772', nits: 5200 },
    battery: { mah: 5200 },
    battery_note: '7.000 mAh solo en India',
    charging: { wired_w: 68, wireless_w: null },
    camera: {
      main_mp: 50, main_ois: true,
      tele: null, uw: { mp: 13 }, selfie_mp: 32,
    },
    chip: { name: 'Snapdragon 7s Gen 3', process_nm: 4, gpu: 'Adreno 810', note: 'Snapdragon 7s Gen 4 en India' },
    os: { version: 'Android 16', major_updates: 3 },
    weight_g: 177,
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
    assert.equal(spec.battery_note ?? null, expected.battery_note ?? null,
      `battery note for ${id}`);
    assert.deepEqual(spec.charging, expected.charging, `charging for ${id}`);
    assert.deepEqual(spec.camera, expected.camera, `camera for ${id}`);
    assert.deepEqual(spec.os, expected.os, `os for ${id}`);
    assert.equal(spec.os.note ?? null, expected.os.note ?? null, `os note for ${id}`);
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
  const edge70 = cellsOf('motorola_edge_70');
  assert.equal(edge70.chip.text, 'Snapdragon 7 Gen 4 · 4 nm · Adreno 722');
  assert.equal(edge70.display.text, '6,7″ · P-OLED · 120 Hz · 1220x2712 · 4.500 nits');
  assert.equal(edge70.battery.text, '4.800 mAh · 68 W cable · 15 W inalámbrica');
  assert.equal(edge70.camera.text, '50 MP OIS + 50 MP ultrawide · sin telefoto · Frontal 50 MP');
  assert.equal(edge70.updates.text,
    '3 OS mayores · Android 16 · hasta 3 o 4 OS mayores según el mercado');
  const fusion = cellsOf('motorola_edge_70_fusion');
  assert.equal(fusion.chip.text,
    'Snapdragon 7s Gen 3 · 4 nm · Adreno 810 · Snapdragon 7s Gen 4 en India');
  assert.equal(fusion.display.text, '6,78″ · AMOLED · 144 Hz · 1272x2772 · 5.200 nits');
  assert.equal(fusion.battery.text,
    '5.200 mAh · 68 W cable · sin inalámbrica · 7.000 mAh solo en India');
  assert.equal(fusion.camera.text, '50 MP OIS + 13 MP ultrawide · sin telefoto · Frontal 32 MP');
  assert.equal(fusion.updates.text, '3 OS mayores · Android 16');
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

test('card-label parity: the card areas match the accessible container copy', () => {
  const { buildDuelRows, buildDuelCells, DUEL_COLUMN_LABELS,
    DUEL_CARD_AREA_KEYS, DUEL_CARD_AREA_LABELS } = comparisonUI();
  const rows = buildDuelRows(null);
  const cells = buildDuelCells(rows[0], rows);
  const labels = cells.filter((cell) => DUEL_CARD_AREA_KEYS.includes(cell.key))
    .map((cell) => cell.label.toUpperCase());
  assert.deepEqual(labels, DUEL_CARD_AREA_LABELS);
  assert.deepEqual(labels, ['PROCESADOR', 'PANTALLA', 'BATERÍA Y CARGA',
    'CÁMARAS', 'ACTUALIZACIONES', 'SEGURIDAD HASTA', 'BENCHMARK', 'PRECIO LOCAL']);
  assert.deepEqual(DUEL_COLUMN_LABELS.slice(2).map((label) => label.toUpperCase()),
    DUEL_CARD_AREA_LABELS);
  const container = duelHtml().match(/<[^>]*id="duel-cards"[^>]*>/);
  assert.ok(container, 'duel cards container missing');
  for (const label of labels) {
    assert.ok(container[0].toLowerCase().includes(label.toLowerCase()),
      `card area not named in the container: ${label}`);
  }
  assert.doesNotMatch(readProjectFile('comparison-ui.js'), /colSpan/);
});

test('all devices show their processor in the duel chip cell', () => {
  const { buildDuelRows, buildDuelCells } = comparisonUI();
  const rows = buildDuelRows(COMPARISON_CATALOG.map((entry) => entry.id));
  for (const entry of COMPARISON_CATALOG) {
    const row = rows.find((item) => item.id === entry.id);
    const chip = buildDuelCells(row, rows).find((cell) => cell.key === 'chip');
    assert.equal(chip.state, 'ok', entry.id);
    assert.ok(chip.text.includes(entry.spec.chip.name), entry.id);
  }
});

// --- T13: card rendering through the same public API ---------------------
// A small DOM double records what the renderer creates, so the visible copy,
// labels, states, badges and summary can be asserted exactly as rendered.
const domNode = (tag) => ({
  tag, children: [], className: '', textContent: '', hidden: false,
  dataset: {}, type: '', value: '', checked: false,
  append(...nodes) { this.children.push(...nodes); },
  replaceChildren(...nodes) { this.children = [...nodes]; },
  querySelectorAll() { return this.children.filter((node) => node.tag === 'input'); },
  addEventListener() {},
});
const domText = (node) =>
  [node.textContent || '', ...node.children.map(domText)].join(' ');
const duelDoc = (selectedIds) => {
  const picker = domNode('div');
  picker.children = selectedIds.map((id) => Object.assign(domNode('input'), {
    type: 'checkbox', value: id, checked: true,
  }));
  const cards = domNode('div');
  const summary = domNode('p');
  return {
    picker, cards, summary,
    getElementById: (id) => ({
      'duel-picker': picker, 'duel-cards': cards, 'duel-leader-summary': summary,
    }[id] || null),
    createElement: domNode,
  };
};
const cardAreas = (card) => card.children[1].children;
const cardAreaValues = (card) => Object.fromEntries(
  cardAreas(card).map((area) => [area.dataset.area, area.children[1]]));

test('duel cards render one card per phone with labeled areas and honest states', () => {
  const ui = comparisonUI();
  const doc = duelDoc(['s23', 'motorola_edge_40']);
  assert.equal(ui.renderDuelCards(doc), true);
  assert.equal(doc.cards.children.length, 2);
  const [galaxy, edge] = doc.cards.children;
  assert.equal(galaxy.tag, 'article');
  assert.equal(galaxy.dataset.model, 's23');
  assert.equal(edge.dataset.model, 'motorola_edge_40');
  assert.equal(galaxy.children[0].children[0].textContent, 'Galaxy S23');
  assert.equal(galaxy.children[0].children[1].textContent,
    'Snapdragon 8 Gen 2 · 4 nm · Adreno 740');
  assert.equal(edge.children[0].children[0].textContent, 'Motorola Edge 40');
  assert.equal(edge.children[0].children[1].textContent,
    'Dimensity 8020 · 6 nm · Mali-G77 MC9');
  for (const card of doc.cards.children) {
    assert.equal(card.children[0].children.length, 2, 'the chip line carries no badge');
    assert.deepEqual(cardAreas(card).map((area) => area.children[0].textContent),
      ui.DUEL_CARD_AREA_LABELS);
    assert.deepEqual(cardAreas(card).map((area) => area.dataset.area),
      ui.DUEL_CARD_AREA_KEYS);
  }
  const galaxyAreas = cardAreaValues(galaxy);
  const edgeAreas = cardAreaValues(edge);
  assert.match(galaxyAreas.display.textContent, /1\.750 nits/);
  assert.match(edgeAreas.display.textContent, /144 Hz/);
  assert.match(edgeAreas.battery.textContent, /4\.400 mAh · 68 W cable · 15 W inalámbrica/);
  assert.match(edgeAreas.camera.textContent, /sin telefoto/);
  assert.equal(galaxyAreas.price.className, 'duel-cell duel-cell-pending');
  assert.equal(galaxyAreas.price.textContent, 'Sin precio cargado en esta vista');
  assert.equal(edgeAreas.security.textContent, 'Sin dato confirmado');
  assert.equal(edgeAreas.benchmark.textContent, 'Sin dato confirmado');
  assert.equal(edgeAreas.benchmark.className, 'duel-cell duel-cell-empty');
  // The existing leader rules place the badge on exactly these area rows.
  for (const [key, card] of [['battery', edge], ['display', edge],
    ['display', galaxy], ['updates', galaxy]]) {
    assert.equal(cardAreaValues(card)[key].children[0].textContent,
      ui.LEADER_BADGE_TEXT, key);
  }
  for (const [key, card] of [['battery', galaxy], ['updates', edge],
    ['camera', edge], ['camera', galaxy],
    ['price', edge], ['benchmark', edge]]) {
    assert.equal(cardAreaValues(card)[key].children.length, 0, `${key} has no badge`);
  }
  assert.doesNotMatch(domText(doc.cards), /antutu|geekbench|puntuaci/i);
  // Two badge cells on each card: the summary counts badges, not raw areas
  // (the Edge leads Hz + mAh + wired watts in only two displayed badges).
  assert.equal(doc.summary.textContent,
    'Empate: Galaxy S23, Motorola Edge 40 lideran 2 de 3 áreas');
  assert.equal(doc.summary.hidden, false);
});

test('area leader summary counts badges only, ties and empty selections stay quiet', () => {
  const ui = comparisonUI();
  const leaderDoc = duelDoc(['s23', 's24_fe']);
  ui.renderDuelCards(leaderDoc);
  assert.equal(leaderDoc.summary.textContent,
    'Mejor de los comparados: Galaxy S24 FE · lidera 3 de 3 áreas');
  assert.equal(leaderDoc.summary.hidden, false);
  assert.equal(leaderDoc.summary.dataset.state, 'leader');
  // S23 leads display nits, S23 FE leads battery mAh: one badge each, tie.
  const tieDoc = duelDoc(['s23', 's23_fe']);
  ui.renderDuelCards(tieDoc);
  assert.equal(tieDoc.summary.textContent,
    'Empate: Galaxy S23 FE, Galaxy S23 lideran 1 de 3 áreas');
  assert.equal(tieDoc.summary.hidden, false);
  assert.equal(tieDoc.summary.dataset.state, 'tie');
  const solo = duelDoc(['motorola_edge_70_fusion']);
  ui.renderDuelCards(solo);
  assert.equal(solo.cards.children.length, 1);
  assert.equal(solo.summary.textContent, '');
  assert.equal(solo.summary.hidden, true);
  const emptyDoc = duelDoc([]);
  ui.renderDuelCards(emptyDoc);
  assert.equal(emptyDoc.cards.children.length, 1);
  const empty = emptyDoc.cards.children[0];
  assert.equal(empty.className, 'duel-cards-empty');
  assert.equal(empty.dataset.state, 'empty');
  assert.equal(empty.textContent, ui.EMPTY_SLOTS.no_selection);
  assert.equal(emptyDoc.summary.textContent, '');
  assert.equal(emptyDoc.summary.hidden, true);
});

test('source-confirmed notes reach the card rows verbatim', () => {
  const ui = comparisonUI();
  const doc = duelDoc(['motorola_edge_70', 'motorola_edge_70_fusion']);
  ui.renderDuelCards(doc);
  const byModel = Object.fromEntries(doc.cards.children.map((card) =>
    [card.dataset.model, cardAreaValues(card)]));
  assert.equal(byModel.motorola_edge_70.updates.textContent,
    '3 OS mayores · Android 16 · hasta 3 o 4 OS mayores según el mercado');
  assert.equal(byModel.motorola_edge_70_fusion.battery.textContent,
    '5.200 mAh · 68 W cable · sin inalámbrica · 7.000 mAh solo en India');
  assert.equal(doc.cards.children[1].children[0].children[1].textContent,
    'Snapdragon 7s Gen 3 · 4 nm · Adreno 810 · Snapdragon 7s Gen 4 en India');
});

test('no benchmark number reaches the rendered duel cards', () => {
  const ui = comparisonUI();
  const doc = duelDoc(COMPARISON_CATALOG.map((entry) => entry.id));
  try {
    ui.renderDuelCards(doc, {
      offers: [makeOffer('s23', 320000), makeOffer('motorola_edge_70', 299990)],
      budget: { within_max: 340000, near_max: 370000 },
    });
    assert.equal(doc.cards.children.length, COMPARISON_CATALOG.length);
    for (const card of doc.cards.children) {
      const areas = cardAreaValues(card);
      assert.equal(areas.benchmark.textContent, 'Sin dato confirmado', card.dataset.model);
      assert.equal(areas.benchmark.children.length, 0, card.dataset.model);
      assert.equal(areas.benchmark.className, 'duel-cell duel-cell-empty');
    }
    assert.doesNotMatch(domText(doc.cards), /antutu|geekbench|score|puntuaci/i);
    assert.match(domText(doc.cards), /299\.990/);
  } finally {
    ui.setDuelPriceContext({ offers: [], budget: null });
  }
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
  const html = duelHtml();
  const index = pageHtml();
  assert.match(html, /<script src="comparison-price-data\.js" defer><\/script>/);
  assert.match(html, /<script src="comparison-page\.js" defer><\/script>/);
  assert.ok(html.indexOf('comparison-ui.js') < html.indexOf('comparison-price-data.js'),
    'adapter must load after the UI module');
  assert.ok(html.indexOf('comparison-price-data.js') < html.indexOf('comparison-page.js'),
    'page module must load after the adapter it consumes');
  assert.ok(index.indexOf('dashboard-core.js') < index.indexOf('script.js'),
    'core must load before the legacy script');
  assert.ok(!html.includes('script.js'), 'the subpage must not load script.js');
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

test('convergence section compares DeX and Smart Connect from official sources', () => {
  const html = duelHtml();
  const start = html.indexOf('<section class="section-wrap" id="convergencia"');
  assert.ok(start >= 0, 'convergence section missing');
  const end = html.indexOf('</section>', start);
  assert.ok(end > start, 'convergence section must be closed');
  const section = html.slice(start, end);
  assert.match(section, /id="convergencia"/);
  assert.match(section, /Samsung DeX/);
  assert.match(section, /Smart Connect/);
  assert.equal((section.match(/Puntos fuertes/gi) || []).length, 2,
    'each ecosystem needs one Puntos fuertes list');
  assert.equal((section.match(/Puntos débiles/gi) || []).length, 2,
    'each ecosystem needs one Puntos débiles list');
  const sources = [
    'https://www.samsung.com/us/apps/dex/',
    'https://www.samsung.com/us/support/answer/ANS10001972/',
    'https://www.samsung.com/us/business/solutions/samsung-dex/',
    'https://en-us.support.motorola.com/app/answers/detail/a_id/179578/~/about-smart-connect',
    'https://en-us.support.motorola.com/app/answers/detail/a_id/182056/~/smart-connect---experiences',
    'https://news.lenovo.com/experience-seamless-connectivity-with-smart-connect/',
  ];
  for (const url of sources) {
    assert.ok(section.includes(url), `official source missing: ${url}`);
  }
  const externalAnchors = [...section.matchAll(/<a\b[^>]*href="https?:\/\/[^"]+"[^>]*>/g)]
    .map((match) => match[0]);
  assert.ok(externalAnchors.length >= sources.length, 'source links missing from the section');
  for (const anchor of externalAnchors) {
    assert.match(anchor, /target="_blank"/, `external anchor lacks target: ${anchor}`);
    assert.match(anchor, /rel="noopener noreferrer"/, `external anchor lacks rel: ${anchor}`);
  }
  assert.doesNotMatch(section, /\$\s*\d/, 'no currency figure belongs in this sourced section');
});

// --- T13 (S10): catalog-wide price board ---------------------------------
// The board helper must stay honest for all nine catalog entries: raw offers
// in, one labeled row per model out, with explicit empty states and CLP bands
// independent of the strip's four-model comparison.
const priceBoardRows = require('../dashboard-core.js').priceBoardRows;

test('price board renders one row per catalog entry with catalog labels and order', () => {
  const rows = priceBoardRows([]);
  assert.equal(rows.length, COMPARISON_CATALOG.length);
  assert.deepEqual(rows.map((row) => row.id), COMPARISON_CATALOG.map((entry) => entry.id));
  assert.deepEqual(rows.map((row) => row.label), COMPARISON_CATALOG.map((entry) => entry.label));
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), ['band', 'id', 'label', 'price', 'url']);
    assert.equal(row.url, null, row.id);
  }
});

test('price board picks the cheapest valid offer for every catalog model', () => {
  const rows = priceBoardRows([
    makeOffer('s23', 340000),
    makeOffer('s23', 309990),
    makeOffer('s23', 310000, { available: false }),
    makeOffer('s23', 'barato'),
    makeOffer('motorola_edge_50', 299990),
    makeOffer('motorola_edge_50', 279990),
    makeOffer('motorola_edge_50', 269990, { available: false }),
    null,
  ]);
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  assert.equal(byId.s23.price, 309990);
  assert.equal(byId.motorola_edge_50.price, 279990);
  assert.equal(byId.s23.band, 'within');
  assert.equal(byId.motorola_edge_50.band, 'within');
});

test('price board classifies within, near and over against the requested caps', () => {
  const rows = priceBoardRows([
    makeOffer('s23', 340000),
    makeOffer('s23_fe', 350000),
    makeOffer('s23_plus', 380000),
  ], { within_max: 340000, near_max: 370000 });
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  assert.equal(byId.s23.band, 'within');
  assert.equal(byId.s23_fe.band, 'near');
  assert.equal(byId.s23_plus.band, 'over');
  assert.equal(byId.s23_plus.price, 380000, 'an over-cap price is real, not zero');
  const capped = priceBoardRows([
    makeOffer('s23', 310000),
    makeOffer('s23_fe', 330000),
  ], { within_max: 300000, near_max: 320000 });
  const cappedById = Object.fromEntries(capped.map((row) => [row.id, row]));
  assert.equal(cappedById.s23.band, 'near');
  assert.equal(cappedById.s23_fe.band, 'over');
});

test('price board never invents a price for a model without a valid offer', () => {
  const rows = priceBoardRows([
    makeOffer('s23_ultra', 1),
    makeOffer('s24_fe', 0),
    makeOffer('s24_fe', 320000, { available: false }),
    { model: 's24_fe', price: 'caro' },
    null,
  ]);
  const empty = rows.find((row) => row.id === 's24_fe');
  assert.equal(empty.price, null);
  assert.equal(empty.band, null);
  assert.notEqual(empty.price, 0);
});

test('price board with no offers at all keeps every row empty', () => {
  for (const row of priceBoardRows(undefined)) {
    assert.equal(row.price, null, row.id);
    assert.equal(row.band, null, row.id);
  }
  for (const row of priceBoardRows()) {
    assert.equal(row.price, null, row.id);
    assert.equal(row.band, null, row.id);
  }
});

test('index page ships the price board section in the right place with unique hooks', () => {
  const html = pageHtml();
  assert.match(html, /<section class="section-wrap" id="precios-hoy" aria-labelledby="board-title">/);
  assert.match(html, /id="board-title"/);
  assert.match(html, /id="price-board"/);
  assert.match(html, /id="price-board-note"/);
  const strip = html.indexOf('class="price-strip"');
  const board = html.indexOf('id="precios-hoy"');
  const timeline = html.indexOf('id="historial"');
  assert.ok(strip > -1 && strip < board && board < timeline,
    'the board belongs right after the price strip and before the history');
  for (const [counter, title] of [
    ['01 / PRECIOS DE HOY', 'precios-hoy'],
    ['02 / HISTORIAL DE PRECIOS', 'historial'],
    ['03 / MÁS OFERTAS PARA COMPARAR', 'mas-ofertas'],
    ['04 / ANTES DE COMPRAR', 'guia'],
    ['05 / DUELO DE RENDIMIENTO', 'duelo'],
  ]) {
    assert.ok(html.includes(counter), `missing renumbered eyebrow for ${title}`);
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id on the index page');
  for (const forbidden of ['ofertas', 'procesadores', 'comparison-picker',
    'model-comparison', 'offers-fe', 'tab-fe', 'panel-fe', 'price-advice']) {
    assert.ok(!html.includes(`id="${forbidden}"`), `forbidden id: ${forbidden}`);
  }
  assert.doesNotMatch(html, /id="duel-/);
});

test('script source pins the daily snapshot path and the automatic refresh', () => {
  const script = readProjectFile('script.js');
  assert.match(script, /daily-snapshots/);
  assert.match(script, /setInterval/);
  assert.match(script, /visibilitychange/);
  assert.match(script, /priceBoardRows/);
  assert.match(script, /Sin oferta vigente/);
  assert.match(script, /DENTRO DEL TOPE/);
  assert.match(script, /ESTIRADO/);
  assert.match(script, /SOBRE EL TOPE/);
  assert.match(script, /band-within/);
  assert.match(script, /band-near/);
  assert.match(script, /band-over/);
  // Board links are guarded per row: no row.url means no anchor at all.
  assert.match(script, /noopener/);
  assert.match(script, /row\.url/);
});

// S12: the board asks the local server for live stock and marks linked rows.
test('script source pins the live stock check endpoint and the per-row chip', () => {
  const script = readProjectFile('script.js');
  assert.match(script, /stock-check/);
  assert.match(script, /stock-chip/);
});

// --- Price board store links (T13 follow-up): each row links to the store
// page of the exact offer behind its price, using the canonical validator.
test('price board links the exact offer behind each price to its store page', () => {
  const rows = priceBoardRows([
    makeOffer('s23', 320000, {
      source: 'https://dlphone.cl',
      url: 'https://dlphone.cl/products/samsung-galaxy-s23-caro',
    }),
    makeOffer('s23', 309990, {
      source: 'https://reusecl.myshopify.com',
      url: 'https://reuse.cl/products/samsung-galaxy-s23?variant=1',
    }),
    makeOffer('motorola_edge_50', 279990, {
      source: 'https://comprala.cl',
      url: 'https://comprala-cl.myshopify.com/products/motorola-edge-50',
    }),
  ]);
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  assert.equal(byId.s23.price, 309990);
  assert.equal(byId.s23.url, 'https://reuse.cl/products/samsung-galaxy-s23?variant=1');
  assert.equal(byId.motorola_edge_50.price, 279990);
  assert.equal(byId.motorola_edge_50.url,
    'https://comprala-cl.myshopify.com/products/motorola-edge-50');
  // Neither the other offer for the same model nor another model's link leaks.
  assert.doesNotMatch(byId.s23.url, /dlphone\.cl/);
  assert.doesNotMatch(byId.motorola_edge_50.url, /samsung/);
  // A row with no valid offer keeps both its price and its link empty.
  assert.equal(byId.s24_fe.price, null);
  assert.equal(byId.s24_fe.url, null);
});

test('price board rejects unsafe offer URLs without dropping the real price', () => {
  const cases = [
    ['foreign host', 'https://dlphone.cl', 'https://evil.example/products/a'],
    ['javascript', 'https://dlphone.cl', 'javascript:alert(1)'],
    ['http', 'https://dlphone.cl', 'http://dlphone.cl/products/a'],
    ['credentials', 'https://dlphone.cl', 'https://user:pass@dlphone.cl/products/a'],
    ['port', 'https://dlphone.cl', 'https://dlphone.cl:8443/products/a'],
    ['missing URL', 'https://dlphone.cl', undefined],
  ];
  for (const [name, source, url] of cases) {
    const row = priceBoardRows([makeOffer('s23', 305000, { source, url })])
      .find((item) => item.id === 's23');
    assert.equal(row.url, null, name);
    assert.equal(row.price, 305000, name);
  }
});

test('offer URL validation lives once in the core and the page delegates to it', () => {
  const { safeOfferUrl } = require('../dashboard-core.js');
  const page = comparisonPage();
  const pageSource = readProjectFile('comparison-page.js');
  assert.match(readProjectFile('dashboard-core.js'), /function safeOfferUrl/);
  assert.doesNotMatch(pageSource, /myshopify/, 'host table must exist only in the core');
  for (const [source, url] of [
    ['https://reusecl.myshopify.com', 'https://www.reuse.cl/search?q=x'],
    ['https://bogedaoportunidades.myshopify.com', 'https://bodegaoportunidades.cl/collections/samsung'],
    ['https://dlphone.cl', 'https://d8f7f8-76.myshopify.com/products/a'],
    ['https://comprala.cl', 'https://comprala-cl.myshopify.com/products/a'],
    ['https://dlphone.cl', 'https://evil.example/products/a'],
    ['https://dlphone.cl', 'http://dlphone.cl/products/a'],
  ]) {
    assert.equal(page.safeOfferUrl({ source, url }), safeOfferUrl(source, url),
      `${source} -> ${url}`);
  }
});
