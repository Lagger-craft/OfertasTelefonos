const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// --- T6 (S4/S6/S7/S9/S12): standalone weekly/daily price-source adapter ----
// The module is required inside each test (not at the top of the file), the
// same pattern as the T4/T5 suites: a missing artifact fails only its own
// tests instead of masking the whole file.
const adapter = () => require('../comparison-price-data.js');
const readProjectFile = (name) =>
  fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

const offer = (model, price, extra = {}) => ({
  key: `${model}-${price}`,
  model,
  price,
  currency: 'CLP',
  ...extra,
});

const weeklyFile = (overrides = {}) => ({
  schema_version: 1,
  budget: { currency: 'CLP', within_max: 340000, near_max: 370000 },
  last_collected_at: '2026-11-08T15:09:06+00:00',
  snapshots: {
    '2026-W45': {
      collected_at: '2026-11-08T15:09:06+00:00',
      sources: { 'https://example.invalid': 'ok' },
      offers: [offer('s23', 349990)],
    },
  },
  ...overrides,
});

const dailyFile = (overrides = {}) => ({
  schema_version: 1,
  date: '2026-11-08',
  collected_at: '2026-11-08T09:45:00+00:00',
  week: '2026-W45',
  budget: { currency: 'CLP', within_max: 340000, near_max: 370000 },
  sources: { 'https://example.invalid': 'ok' },
  offers: [offer('motorola_edge_50', 299990)],
  ...overrides,
});

const jsonResponse = (payload) => ({ ok: true, status: 200, json: async () => payload });
const textResponse = (text) => ({ ok: true, status: 200, text: async () => text });

test('local day maps to the direct dated path; no manifest or index file', () => {
  const a = adapter();
  assert.equal(a.WEEKLY_PATH, 'data/price-history.json');
  assert.equal(a.DAILY_DIR, 'data/daily-snapshots');
  // Local calendar components, never the UTC day: the selected day must be
  // the same local day the collector archives.
  assert.equal(a.localDayString(new Date(2026, 10, 8, 23, 59)), '2026-11-08');
  assert.equal(a.localDayString(new Date(2027, 0, 1, 0, 1)), '2027-01-01');
  assert.match(a.localDayString(new Date()), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(a.dailySnapshotPath('2026-11-08'), 'data/daily-snapshots/2026-11-08.json');
  for (const bad of [null, undefined, 42, '', '08-11-2026', '2026-11-8',
    '2026-11-08.json', 'hoy']) {
    assert.equal(a.dailySnapshotPath(bad), null, String(bad));
  }
  // GitHub Pages cannot list the dated directory: the module builds file
  // paths directly and never reads or writes a listing/manifest document.
  const source = readProjectFile('comparison-price-data.js');
  assert.doesNotMatch(source, /manifest|index\.json/i);
});

test('weekly history loads from the fixed path, schema untouched, invalid offers dropped', async () => {
  const a = adapter();
  const file = weeklyFile();
  const pristine = JSON.parse(JSON.stringify(file));
  const calls = [];
  const result = await a.loadWeekly(async (url, options) => {
    calls.push([url, options && options.cache]);
    return jsonResponse(file);
  });
  assert.deepEqual(calls, [['data/price-history.json', 'no-store']]);
  assert.equal(result.status, 'ok');
  assert.equal(result.reason, 'valid');
  // The weekly-history schema is passed through unchanged and unmutated (S9):
  // this adapter only reads it.
  assert.deepEqual(result.history, pristine);
  assert.deepEqual(file, pristine, 'input history must not be mutated');
  assert.equal(result.week, '2026-W45');
  assert.equal(result.collected_at, '2026-11-08T15:09:06+00:00');
  assert.deepEqual(result.offers, [offer('s23', 349990)]);
  // Only structurally valid, available offers survive; nothing is invented.
  const dirty = weeklyFile({
    snapshots: {
      '2026-W45': {
        collected_at: '2026-11-08T15:09:06+00:00',
        offers: [
          offer('s23', 349990),
          offer('s23', 0),
          offer('s23', 'caro'),
          offer('s23', 300000, { available: false }),
          null,
          { price: 300000 },
          { model: 's23' },
        ],
      },
    },
  });
  const kept = await a.loadWeekly(async () => jsonResponse(dirty));
  assert.equal(kept.status, 'ok');
  assert.deepEqual(kept.offers, [offer('s23', 349990)]);
  // A published history with no weeks yet stays honestly empty.
  const empty = await a.loadWeekly(async () => jsonResponse({
    schema_version: 1,
    budget: { currency: 'CLP', within_max: 340000, near_max: 370000 },
    last_collected_at: null,
    snapshots: {},
  }));
  assert.equal(empty.status, 'ok');
  assert.equal(empty.week, null);
  assert.equal(empty.collected_at, null);
  assert.deepEqual(empty.offers, []);
});

test('weekly loader reports absent, invalid and network error states explicitly', async () => {
  const a = adapter();
  const absent = await a.loadWeekly(async () => ({ ok: false, status: 404 }));
  assert.deepEqual([absent.status, absent.reason], ['absent', 'not_found']);
  const server = await a.loadWeekly(async () => ({ ok: false, status: 500 }));
  assert.deepEqual([server.status, server.reason], ['error', 'HTTP 500']);
  const offline = await a.loadWeekly(async () => { throw new TypeError('fetch failed'); });
  assert.deepEqual([offline.status, offline.reason], ['error', 'network']);
  const corrupt = await a.loadWeekly(async () => jsonResponse({ nope: true }));
  assert.deepEqual([corrupt.status, corrupt.reason], ['invalid', 'invalid']);
  const garbage = await a.loadWeekly(async () => ({
    ok: true,
    status: 200,
    json: async () => { throw new SyntaxError('bad json'); },
  }));
  assert.deepEqual([garbage.status, garbage.reason], ['invalid', 'malformed']);
  for (const state of [absent, server, offline, corrupt, garbage]) {
    assert.equal(state.history, null, state.reason);
    assert.deepEqual(state.offers, [], state.reason);
    assert.equal(state.week, null, state.reason);
    assert.equal(state.collected_at, null, state.reason);
  }
});

test('valid daily snapshot loads through the T4 reader with its collection timestamp', async () => {
  const a = adapter();
  const file = dailyFile();
  const calls = [];
  const result = await a.loadDailySnapshot('2026-11-08', async (url) => {
    calls.push(url);
    return textResponse(JSON.stringify(file));
  });
  assert.deepEqual(calls, ['data/daily-snapshots/2026-11-08.json']);
  assert.equal(result.status, 'ok');
  assert.equal(result.reason, 'valid');
  assert.equal(result.path, 'data/daily-snapshots/2026-11-08.json');
  assert.equal(result.snapshot.date, '2026-11-08');
  assert.equal(result.snapshot.collected_at, '2026-11-08T09:45:00+00:00');
  assert.deepEqual(result.snapshot.offers, [offer('motorola_edge_50', 299990)]);
  // A valid daily file wins over an equally valid weekly capture, and the
  // selected day's collection timestamp reaches the resolved source.
  const weekly = await a.loadWeekly(async () => jsonResponse(weeklyFile()));
  const source = a.resolvePriceSource(weekly, result);
  assert.equal(source.source, 'daily');
  assert.equal(source.available, true);
  assert.equal(source.date, '2026-11-08');
  assert.equal(source.week, '2026-W45');
  assert.equal(source.collected_at, '2026-11-08T09:45:00+00:00');
  assert.equal(source.daily_status, 'ok');
  assert.deepEqual(source.offers.map((o) => [o.model, o.price]),
    [['motorola_edge_50', 299990]]);
});

test('daily snapshot reports absent, invalid and network error states explicitly', async () => {
  const a = adapter();
  const reader = require('../comparison-data.js');
  let fetches = 0;
  const badDate = await a.loadDailySnapshot('08-11-2026', async () => {
    fetches += 1;
    throw new Error('must not fetch for an invalid date');
  });
  assert.deepEqual([badDate.status, badDate.reason], ['invalid', 'bad_date']);
  assert.equal(badDate.path, null);
  assert.equal(badDate.snapshot, null);
  assert.equal(fetches, 0, 'an invalid date never guesses a path');
  const notFound = await a.loadDailySnapshot('2026-11-08',
    async () => ({ ok: false, status: 404 }));
  assert.deepEqual([notFound.status, notFound.reason], ['absent', 'not_found']);
  assert.equal(notFound.path, 'data/daily-snapshots/2026-11-08.json');
  const server = await a.loadDailySnapshot('2026-11-08',
    async () => ({ ok: false, status: 503 }));
  assert.deepEqual([server.status, server.reason], ['error', 'HTTP 503']);
  const offline = await a.loadDailySnapshot('2026-11-08',
    async () => { throw new TypeError('fetch failed'); });
  assert.deepEqual([offline.status, offline.reason], ['error', 'network']);
  const malformed = await a.loadDailySnapshot('2026-11-08',
    async () => textResponse('no es json {'));
  assert.deepEqual([malformed.status, malformed.reason], ['invalid', 'malformed']);
  // The adapter reuses the T4 reader's vocabulary instead of inventing one.
  assert.equal(malformed.reason, reader.readDailySnapshot('no es json {').reason);
  const invalidShape = await a.loadDailySnapshot('2026-11-08',
    async () => textResponse(JSON.stringify({ schema_version: 2 })));
  assert.deepEqual([invalidShape.status, invalidShape.reason], ['invalid', 'invalid']);
  assert.equal(invalidShape.snapshot, null);
  const emptyBody = await a.loadDailySnapshot('2026-11-08', async () => textResponse(undefined));
  assert.deepEqual([emptyBody.status, emptyBody.reason], ['absent', 'absent']);
});

test('weekly capture is the default source whenever the daily file is unavailable', async () => {
  const a = adapter();
  const weekly = await a.loadWeekly(async () => jsonResponse(weeklyFile()));
  assert.equal(weekly.status, 'ok');
  for (const daily of [
    { status: 'absent', reason: 'not_found' },
    { status: 'invalid', reason: 'malformed' },
    { status: 'invalid', reason: 'invalid' },
    { status: 'invalid', reason: 'bad_date' },
    { status: 'error', reason: 'network' },
    { status: 'error', reason: 'HTTP 500' },
    null,
    undefined,
  ]) {
    const label = JSON.stringify(daily);
    const source = a.resolvePriceSource(weekly, daily);
    assert.equal(source.source, 'weekly', label);
    assert.equal(source.available, true, label);
    assert.equal(source.date, null, label);
    assert.equal(source.week, '2026-W45', label);
    assert.equal(source.collected_at, '2026-11-08T15:09:06+00:00', label);
    assert.deepEqual(source.offers, [offer('s23', 349990)], label);
    assert.equal(source.daily_status,
      daily && daily.status ? daily.status : 'idle', label);
  }
  // With neither source readable the result is honestly empty, never made up.
  const broken = await a.loadWeekly(async () => { throw new TypeError('down'); });
  const empty = a.resolvePriceSource(broken, { status: 'absent' });
  assert.equal(empty.source, 'weekly');
  assert.equal(empty.available, false);
  assert.deepEqual(empty.offers, []);
  assert.equal(empty.week, null);
  assert.equal(empty.collected_at, null);
});

test('the adapter fabricates nothing: no benchmark values, writes, hosts or extra exports', async () => {
  const a = adapter();
  const source = readProjectFile('comparison-price-data.js');
  // Read-only against repository JSON: no filesystem writes, no POSTs.
  assert.doesNotMatch(source, /require\(['"]fs['"]\)|writeFile|appendFile|unlink|mkdir/);
  assert.doesNotMatch(source, /\bPOST\b/);
  // Relative repository paths only: no absolute URLs, no live-retailer hosts.
  assert.doesNotMatch(source, /https?:\/\//);
  for (const host of ['myshopify', 'reuse.cl', 'dlphone', 'comprala',
    'bodegaoportunidades', 'falabella', 'movistar', 'smartdeal', 'reacondi',
    'ofertitas']) {
    assert.ok(!source.includes(host), `live host leaked into the adapter: ${host}`);
  }
  // No benchmark API or values anywhere in the adapter's results.
  const weekly = await a.loadWeekly(async () => jsonResponse(weeklyFile()));
  const daily = await a.loadDailySnapshot('2026-11-08',
    async () => textResponse(JSON.stringify(dailyFile())));
  for (const payload of [weekly, daily, a.resolvePriceSource(weekly, daily)]) {
    assert.doesNotMatch(JSON.stringify(payload), /benchmark|score|geekbench/i);
  }
  // The public contract is exactly the adapter surface T7 will consume.
  assert.deepEqual(Object.keys(a).sort(), [
    'DAILY_DIR', 'WEEKLY_PATH', 'dailySnapshotPath', 'loadDailySnapshot',
    'loadWeekly', 'localDayString', 'resolvePriceSource',
  ].sort());
  // The T4 benchmark pool stays empty: the adapter adds no evidence.
  const comparisonData = require('../comparison-data.js');
  assert.deepEqual(comparisonData.BENCHMARK_EVIDENCE, []);
});
