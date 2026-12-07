(function (root, factory) {
  // Load order in index.html: dashboard-core.js -> comparison-data.js ->
  // comparison-ui.js -> script.js (all defer). The legacy dashboard script is
  // untouched: this module only renders the new #duel-comparison shell and
  // never touches a legacy id, so the old panels keep working (T5 hybrid).
  const isNode = typeof module === 'object' && module.exports;
  const core = isNode ? require('./dashboard-core.js') : root && root.S23PriceCore;
  const data = isNode ? require('./comparison-data.js') : root && root.S23ComparisonData;
  const api = factory(core, data);
  if (isNode) module.exports = api;
  if (root) root.S23ComparisonUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (core, data) {
  'use strict';

  if (!core) throw new Error('comparison-ui requires S23PriceCore (dashboard-core.js)');
  if (!data) throw new Error('comparison-ui requires S23ComparisonData (comparison-data.js)');

  // Honest labels for everything the catalog cannot assert today (S3/S12):
  // an absent value is always named, never replaced by an invented figure.
  const NO_SPEC = 'Sin dato';
  const NO_DATA = 'Sin dato confirmado';
  const PENDING_PRICE = 'Sin precio cargado en esta vista';
  const UNTRACKED_PRICE = 'Sin seguimiento de precios en el snapshot';

  // Truthful slot copy for the pre-wiring fallbacks; the T6 page module
  // replaces the price slot/status at runtime with the weekly/daily source
  // that is actually on screen. No digits: nothing here may look like a price.
  const EMPTY_SLOTS = {
    loading: 'Cargando el comparador del catálogo…',
    benchmark: 'Sin benchmarks verificados todavía: ninguna fuente fue confirmada para los modelos del catálogo.',
    price: 'Sin precio cargado en esta vista: los precios recolectados llegan al conectar esta sección con la captura semanal del repositorio.',
    no_selection: 'Elegí al menos un teléfono para ver el duelo.',
  };

  function buildPickerEntries(selectedIds) {
    const selected = new Set(core.comparisonSelection(selectedIds));
    return core.COMPARISON_CATALOG.map((entry) => ({
      id: entry.id,
      label: entry.label,
      checked: selected.has(entry.id),
    }));
  }

  function securityLabel(securityUntil) {
    if (!securityUntil) return NO_DATA;
    const date = new Date(`${securityUntil}-01T00:00:00`);
    if (Number.isNaN(date.getTime())) return NO_DATA;
    return new Intl.DateTimeFormat('es-CL', {
      year: 'numeric', month: 'long', timeZone: 'America/Santiago',
    }).format(date);
  }

  function batteryLabel(batteryMah) {
    return Number.isSafeInteger(batteryMah) && batteryMah > 0
      ? `${new Intl.NumberFormat('es-CL').format(batteryMah)} mAh`
      : NO_SPEC;
  }

  // Price context set by comparison-page.js (T6): the renderer keeps the
  // last wired source so picker toggles re-render rows without losing it.
  let duelPrice = { offers: [], budget: null };

  function setDuelPriceContext(context) {
    const offers = context && Array.isArray(context.offers) ? context.offers : [];
    const budget = context && context.budget && typeof context.budget === 'object'
      ? context.budget : null;
    duelPrice = { offers, budget };
    return { ...duelPrice, offers: [...offers] };
  }

  function getDuelPriceContext() {
    return { ...duelPrice, offers: [...duelPrice.offers] };
  }

  // Rows come from the T4 data API with the offers the T6 page module wired
  // in (weekly capture by default, the selected day's snapshot when it is
  // valid): specs from COMPARISON_CATALOG, the honest benchmark state (never
  // a score before T2 verifies a source) and the local best price when one
  // fits the buyer's bands.
  function buildDuelRows(selectedIds, offers = [], budget = null) {
    return data.comparisonRows(selectedIds, offers, budget);
  }

  function buildDuelCells(row) {
    const variants = Array.isArray(row.chip_variants) ? row.chip_variants : [];
    const benchmark = row.benchmark || { status: 'unverified' };
    const verified = benchmark.status === 'verified';
    return [
      { key: 'model', label: 'Modelo', state: 'ok', text: row.label },
      {
        key: 'chip',
        label: 'Procesador',
        state: variants.length ? 'ok' : 'missing',
        text: variants.length ? variants.map((variant) => variant.chip).join(' · ') : NO_SPEC,
      },
      {
        key: 'battery',
        label: 'Batería',
        state: Number.isSafeInteger(row.battery_mah) && row.battery_mah > 0 ? 'ok' : 'missing',
        text: batteryLabel(row.battery_mah),
      },
      {
        key: 'security',
        label: 'Seguridad hasta',
        state: row.security_until ? 'ok' : 'missing',
        text: securityLabel(row.security_until),
      },
      {
        key: 'benchmark',
        label: 'Benchmark',
        state: verified ? 'ok' : 'empty',
        text: verified ? 'Valor con cita publicada' : NO_DATA,
      },
      {
        key: 'price',
        label: 'Precio local',
        state: Number.isSafeInteger(row.best_price) && row.best_price > 0
          ? 'ok'
          : row.tracked ? 'pending' : 'missing',
        text: Number.isSafeInteger(row.best_price) && row.best_price > 0
          ? core.formatCLP(row.best_price)
          : row.tracked ? PENDING_PRICE : UNTRACKED_PRICE,
      },
    ];
  }

  function selectedIdsFrom(picker) {
    return Array.from(picker.querySelectorAll('input[type="checkbox"]'))
      .filter((input) => input.checked)
      .map((input) => input.value);
  }

  function renderDuelRows(doc, priceContext) {
    if (priceContext !== undefined) setDuelPriceContext(priceContext);
    const tbody = doc.getElementById('duel-table-body');
    if (!tbody) return false;
    const picker = doc.getElementById('duel-picker');
    const rows = buildDuelRows(picker ? selectedIdsFrom(picker) : null,
      duelPrice.offers, duelPrice.budget);
    tbody.replaceChildren();
    if (!rows.length) {
      const row = doc.createElement('tr');
      row.className = 'duel-empty-row';
      const cell = doc.createElement('td');
      cell.colSpan = 6;
      cell.textContent = EMPTY_SLOTS.no_selection;
      row.append(cell);
      tbody.append(row);
      return true;
    }
    for (const row of rows) {
      const tr = doc.createElement('tr');
      for (const cell of buildDuelCells(row)) {
        const td = doc.createElement('td');
        td.dataset.label = cell.label;
        const span = doc.createElement('span');
        span.className = cell.key === 'model'
          ? 'duel-model'
          : `duel-cell duel-cell-${cell.state}`;
        span.textContent = cell.text;
        td.append(span);
        tr.append(td);
      }
      tbody.append(tr);
    }
    return true;
  }

  function renderDuelPicker(doc) {
    const picker = doc.getElementById('duel-picker');
    if (!picker) return false;
    picker.replaceChildren();
    for (const entry of buildPickerEntries(null)) {
      const label = doc.createElement('label');
      label.className = 'duel-chip';
      const input = doc.createElement('input');
      input.type = 'checkbox';
      input.value = entry.id;
      input.checked = entry.checked;
      // Native checkbox: touch, mouse and keyboard all reach the same
      // control; toggling only re-renders the duel rows below (no fetch).
      input.addEventListener('change', () => renderDuelRows(doc));
      const text = doc.createElement('span');
      text.textContent = entry.label;
      label.append(input, text);
      picker.append(label);
    }
    return renderDuelRows(doc);
  }

  // Mounts the new shell only; returns false outside the browser or when the
  // markup is not present, so the legacy page never depends on this module.
  function mountDuelShell(doc) {
    if (!doc || typeof doc.getElementById !== 'function' ||
        typeof doc.createElement !== 'function') return false;
    if (!doc.getElementById('duel-comparison')) return false;
    return renderDuelPicker(doc);
  }

  if (typeof document !== 'undefined' && document.getElementById) mountDuelShell(document);

  return {
    NO_SPEC,
    NO_DATA,
    PENDING_PRICE,
    UNTRACKED_PRICE,
    EMPTY_SLOTS,
    setDuelPriceContext,
    getDuelPriceContext,
    buildPickerEntries,
    buildDuelRows,
    buildDuelCells,
    renderDuelRows,
    renderDuelPicker,
    mountDuelShell,
  };
});
