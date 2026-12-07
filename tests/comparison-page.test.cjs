const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// --- T7 (S4/S5/S6/S7/S12): isolated contract for the page controller ------
// Coverage extracted around the already-implemented T7 draft, so this file
// pins the module behavior independently of tests/dashboard-core.test.cjs
// (which keeps the T5/T8 integration anchors). Everything here runs against
// the committed T6 adapter — no RED/GREEN is claimed for this extraction.
// Modules are required lazily so a missing artifact fails only its own test.
const pageModule = () => require('../comparison-page.js');
const adapterModule = () => require('../comparison-price-data.js');
const uiModule = () => require('../comparison-ui.js');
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
  last_collected_at: '2026-11-24T15:09:06+00:00',
  snapshots: {
    '2026-W47': {
      collected_at: '2026-11-24T15:09:06+00:00',
      sources: { 'https://dlphone.cl': 'ok' },
      offers: [offer('s23', 349990, {
        source: 'https://dlphone.cl',
        url: 'https://dlphone.cl/products/samsung-galaxy-s23',
      })],
    },
  },
  ...overrides,
});

const dailyFile = (overrides = {}) => ({
  schema_version: 1,
  date: '2026-11-24',
  collected_at: '2026-11-24T09:45:00+00:00',
  week: '2026-W47',
  budget: { currency: 'CLP', within_max: 340000, near_max: 370000 },
  sources: { 'https://dlphone.cl': 'ok' },
  offers: [offer('motorola_edge_50', 299990, {
    source: 'https://dlphone.cl',
    url: 'https://dlphone.cl/products/motorola-edge-50',
  })],
  ...overrides,
});

const jsonResponse = (payload) => ({ ok: true, status: 200, json: async () => payload });
const textResponse = (text) => ({ ok: true, status: 200, text: async () => text });

test('page controller delegates to the T6 adapter with no path, listing or manifest copy', () => {
  const source = readProjectFile('comparison-page.js');
  // One implementation: the page requires the adapter in Node and reads the
  // browser global after index.html loads it.
  assert.match(source, /require\('\.\/comparison-price-data\.js'\)/);
  assert.match(source, /S23ComparisonPriceData/);
  // No duplicated weekly/daily path, loading or validation logic: paths and
  // fetches live only in the adapter, never in the page module.
  assert.doesNotMatch(source, /data\/price-history\.json/);
  assert.doesNotMatch(source, /data\/daily-snapshots/);
  assert.doesNotMatch(source, /readDailySnapshot/);
  assert.doesNotMatch(source, /\\d\{4\}-\\d\{2\}-\\d\{2\}/);
  assert.doesNotMatch(source, /\bfetch\s*\(/);
  // No manifest/index document and no directory listing anywhere in the
  // page module: the selected day maps straight to its published file.
  assert.doesNotMatch(source, /manifest|index\.json/i);
  assert.doesNotMatch(source, /require\(['"]fs['"]\)|readdir|listDir/i);
  const mod = pageModule();
  const adapter = adapterModule();
  for (const name of ['WEEKLY_PATH', 'DAILY_DIR', 'localDayString',
    'dailySnapshotPath', 'loadWeekly', 'loadDailySnapshot', 'resolvePriceSource']) {
    assert.ok(!(name in mod), `${name} belongs to the T6 adapter, not the page`);
    assert.ok(name in adapter, `${name} missing from the T6 adapter`);
  }
  for (const name of ['formatTimestamp', 'sourceLabel', 'safeOfferUrl',
    'selectLocalOffers', 'dailyStatusText', 'priceSlotText', 'offersStateText',
    'renderOffers', 'refresh', 'mountDuelPage']) {
    assert.ok(name in mod, `page surface missing: ${name}`);
  }
});

test('weekly capture is the default source until a valid daily file exists', async () => {
  const mod = pageModule();
  const adapter = adapterModule();
  const weekly = await adapter.loadWeekly(async () => jsonResponse(weeklyFile()));
  assert.equal(weekly.status, 'ok');
  for (const daily of [
    { status: 'absent', reason: 'not_found', date: '2026-11-24',
      path: 'data/daily-snapshots/2026-11-24.json', snapshot: null },
    { status: 'invalid', reason: 'malformed', date: '2026-11-24',
      path: 'data/daily-snapshots/2026-11-24.json', snapshot: null },
    { status: 'error', reason: 'network', date: '2026-11-24',
      path: 'data/daily-snapshots/2026-11-24.json', snapshot: null },
    { status: 'loading', date: '2026-11-24' },
    null,
  ]) {
    const label = JSON.stringify(daily);
    const source = adapter.resolvePriceSource(weekly, daily);
    assert.equal(source.source, 'weekly', label);
    assert.equal(source.available, true, label);
    assert.equal(source.week, '2026-W47', label);
    assert.equal(source.collected_at, '2026-11-24T15:09:06+00:00', label);
    assert.deepEqual(source.offers.map((o) => [o.model, o.price]),
      [['s23', 349990]], label);
    const slot = mod.priceSlotText(source, null);
    assert.equal(slot.state, 'ok', label);
    assert.match(slot.text, /captura semanal 2026-W47/, label);
    assert.match(slot.text, /recolectado el/, label);
    assert.match(mod.offersStateText(source),
      /Ofertas de la captura semanal 2026-W47/, label);
  }
  // Unreadable weekly history: an empty slot naming the adapter's own path,
  // never a made-up price.
  const broken = await adapter.loadWeekly(async () => { throw new TypeError('down'); });
  const empty = adapter.resolvePriceSource(broken, { status: 'absent' });
  assert.equal(empty.available, false);
  assert.deepEqual(empty.offers, []);
  const slot = mod.priceSlotText(empty, broken.reason);
  assert.equal(slot.state, 'empty');
  assert.ok(slot.text.includes(adapter.WEEKLY_PATH));
  assert.equal(mod.priceSlotText(null).state, 'empty');
});

test('a valid daily snapshot wins and its collection timestamp reaches the copy', async () => {
  const mod = pageModule();
  const adapter = adapterModule();
  const weekly = await adapter.loadWeekly(async () => jsonResponse(weeklyFile()));
  const calls = [];
  const daily = await adapter.loadDailySnapshot('2026-11-24', async (url) => {
    calls.push(url);
    return textResponse(JSON.stringify(dailyFile()));
  });
  assert.deepEqual(calls, ['data/daily-snapshots/2026-11-24.json']);
  assert.equal(daily.status, 'ok');
  const source = adapter.resolvePriceSource(weekly, daily);
  assert.equal(source.source, 'daily');
  assert.equal(source.date, '2026-11-24');
  assert.equal(source.collected_at, '2026-11-24T09:45:00+00:00');
  const formatted = mod.formatTimestamp('2026-11-24T09:45:00+00:00');
  assert.ok(formatted && formatted.length > 5);
  assert.equal(mod.formatTimestamp('not a date'), null);
  // The selected day's collection timestamp is rendered verbatim.
  assert.equal(mod.dailyStatusText(daily),
    `Snapshot diario del 2026-11-24: recolectado el ${formatted}.`);
  const slot = mod.priceSlotText(source, null);
  assert.equal(slot.state, 'ok');
  assert.match(slot.text, /snapshot diario del 2026-11-24/);
  assert.match(slot.text, new RegExp(formatted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(mod.offersStateText(source)
    .startsWith('Ofertas del snapshot diario del 2026-11-24'));
  // The catalog/band presentation policy runs on adapter offers unchanged.
  assert.deepEqual(mod.selectLocalOffers(source.offers,
    { within_max: 340000, near_max: 370000 }).map((o) => [o.model, o.price]),
  [['motorola_edge_50', 299990]]);
});

test('absent, invalid and error daily states fall back to weekly with honest lines', async () => {
  const mod = pageModule();
  const adapter = adapterModule();
  const weekly = await adapter.loadWeekly(async () => jsonResponse(weeklyFile()));
  let fetches = 0;
  const never = async () => { fetches += 1; throw new Error('must not fetch'); };
  const badDate = await adapter.loadDailySnapshot('24-11-2026', never);
  assert.deepEqual([badDate.status, badDate.reason], ['invalid', 'bad_date']);
  assert.equal(fetches, 0, 'an invalid date never guesses a path');
  const absent = await adapter.loadDailySnapshot('2026-11-24',
    async () => ({ ok: false, status: 404 }));
  assert.deepEqual([absent.status, absent.reason], ['absent', 'not_found']);
  const malformed = await adapter.loadDailySnapshot('2026-11-24',
    async () => textResponse('no es json {'));
  assert.deepEqual([malformed.status, malformed.reason], ['invalid', 'malformed']);
  const serverError = await adapter.loadDailySnapshot('2026-11-24',
    async () => ({ ok: false, status: 500 }));
  assert.deepEqual([serverError.status, serverError.reason], ['error', 'HTTP 500']);
  const offline = await adapter.loadDailySnapshot('2026-11-24',
    async () => { throw new TypeError('fetch failed'); });
  assert.deepEqual([offline.status, offline.reason], ['error', 'network']);

  for (const state of [badDate, absent, malformed, serverError, offline]) {
    const label = state.reason;
    const source = adapter.resolvePriceSource(weekly, state);
    assert.equal(source.source, 'weekly', label); // weekly stays the default
    assert.equal(source.available, true, label);
    assert.equal(source.offers.length, 1, label);
    assert.equal(source.offers[0].price, 349990, label);
  }
  assert.match(mod.dailyStatusText(absent),
    /Sin snapshot publicado para 2026-11-24/);
  assert.match(mod.dailyStatusText(malformed), /no cumple el formato/);
  assert.match(mod.dailyStatusText(badDate), /Fecha inválida/);
  assert.match(mod.dailyStatusText(offline),
    /No se pudo leer data\/daily-snapshots\/2026-11-24\.json/);
  assert.match(mod.dailyStatusText({ status: 'loading', date: '2026-11-24' }),
    /Cargando el snapshot diario de 2026-11-24/);
  assert.match(mod.dailyStatusText({ status: 'idle' }), /Elegí un día/);
});

test('safe offer links render through the single allowlist and unsafe urls stay disabled', async () => {
  const mod = pageModule();
  const href = (source, url) => mod.safeOfferUrl({ source, url });
  // Existing allowlist, unchanged: the collector sources and their
  // direct/shopify hosts, plus the same-host fallback.
  assert.equal(href('https://reusecl.myshopify.com',
    'https://reuse.cl/products/a?variant=1'), 'https://reuse.cl/products/a?variant=1');
  assert.equal(href('https://bogedaoportunidades.myshopify.com',
    'https://bodegaoportunidades.cl/collections/samsung'),
  'https://bodegaoportunidades.cl/collections/samsung');
  assert.equal(href('https://dlphone.cl',
    'https://d8f7f8-76.myshopify.com/products/a'), 'https://d8f7f8-76.myshopify.com/products/a');
  assert.equal(href('https://comprala.cl',
    'https://comprala-cl.myshopify.com/products/a'), 'https://comprala-cl.myshopify.com/products/a');
  assert.equal(href('https://other.cl',
    'https://other.cl/products/a'), 'https://other.cl/products/a');
  // Rejected: cross-host, non-https, credentials, port, junk.
  assert.equal(href('https://dlphone.cl', 'https://evil.example/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'http://dlphone.cl/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'https://user:pass@dlphone.cl/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'https://dlphone.cl:8443/products/a'), null);
  assert.equal(href('https://dlphone.cl', 'javascript:alert(1)'), null);
  assert.equal(href('https://dlphone.cl', 'not a url'), null);
  assert.equal(href(undefined, 'https://dlphone.cl/products/a'), null);

  // Rendering: an allowlisted offer becomes a real anchor, a cross-host url
  // renders as disabled text and its raw href never reaches the DOM.
  const makeNode = (tag) => ({
    tag, children: [], className: '', textContent: '', href: '', colSpan: 0,
    dataset: {},
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = [...nodes]; },
    setAttribute(key, value) { this[key] = value; },
  });
  const body = makeNode('tbody');
  const state = makeNode('p');
  const doc = {
    getElementById: (id) => ({ 'duel-offers-body': body, 'duel-offers-state': state }[id] || null),
    createElement: (tag) => makeNode(tag),
    createTextNode: (text) => ({ text, children: [] }),
  };
  const source = {
    source: 'weekly',
    date: null,
    week: '2026-W47',
    offers: [
      offer('s23', 349990, {
        source: 'https://dlphone.cl',
        url: 'https://dlphone.cl/products/samsung-galaxy-s23',
      }),
      offer('s23_fe', 309990, {
        source: 'https://dlphone.cl',
        url: 'https://evil.example/steal',
      }),
    ],
  };
  assert.equal(mod.renderOffers(doc, source, { within_max: 340000, near_max: 370000 }), true);
  assert.match(state.textContent, /Ofertas de la captura semanal 2026-W47/);
  assert.equal(body.children.length, 2);
  const [safeRow, unsafeRow] = body.children;
  const safeLink = safeRow.children[2].children[0];
  assert.equal(safeLink.className, 'link-button');
  assert.equal(safeLink.href, 'https://dlphone.cl/products/samsung-galaxy-s23');
  assert.equal(unsafeRow.children[2].children.length, 0);
  assert.equal(unsafeRow.children[2].textContent, 'Enlace no disponible');
  assert.equal(JSON.stringify(body).includes('evil.example/steal'), false);
});

test('benchmark cells stay no-source while local prices are wired', () => {
  const { buildDuelRows, buildDuelCells, setDuelPriceContext } = uiModule();
  const context = setDuelPriceContext({
    offers: [offer('s23', 349990), offer('motorola_edge_50', 299990)],
    budget: { within_max: 340000, near_max: 370000 },
  });
  try {
    const rows = buildDuelRows(['s23', 'motorola_edge_50'],
      context.offers, context.budget);
    const cellsOf = (row) => Object.fromEntries(
      buildDuelCells(row).map((cell) => [cell.key, cell]));
    const samsung = cellsOf(rows[0]);
    assert.equal(samsung.price.state, 'ok');
    assert.match(samsung.price.text, /349\.990/);
    // T2 stays blocked: every benchmark cell keeps the honest no-source
    // state with no digit, whatever the price column shows.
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
  // The T4 benchmark pool stays empty: this module adds no evidence.
  const { BENCHMARK_EVIDENCE } = require('../comparison-data.js');
  assert.deepEqual(BENCHMARK_EVIDENCE, []);
});
