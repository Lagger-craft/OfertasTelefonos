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

  // Areas rendered by the duel: the sourced chip is both the small card-header
  // line and a full card area, so every compared phone shows its processor.
  // Their uppercase labels are the same area names the #duel-cards container
  // names for screen readers. Column 1 names the header chip; column 2 starts
  // the labeled card areas (PROCESADOR included).
  const LEADER_BADGE_TEXT = 'líder en área';
  const DUEL_COLUMN_LABELS = [
    'Modelo', 'Procesador', 'Procesador', 'Pantalla', 'Batería y carga', 'Cámaras',
    'Actualizaciones', 'Seguridad hasta', 'Benchmark', 'Precio local',
  ];
  const DUEL_CARD_AREA_KEYS = [
    'chip', 'display', 'battery', 'camera', 'updates', 'security', 'benchmark', 'price',
  ];
  const DUEL_CARD_AREA_LABELS = DUEL_COLUMN_LABELS.slice(2)
    .map((label) => label.toUpperCase());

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

  // --- T11 (S13): sourced hardware columns + per-area leaders ---------------
  // The hardware columns render the catalog's sourced spec object (one
  // GSMArena page per model). A missing spec object is the honest
  // "Sin dato confirmado" state; inside a sourced spec, null means the source
  // confirms the absence (Edge 40: no telephoto, Edge 60: no wireless
  // charging), so those cells name the absence instead of inventing a value.
  const SPEC_EMPTY = NO_DATA;

  function specForId(id) {
    const entry = core.COMPARISON_CATALOG.find((model) => model.id === id);
    const spec = entry && entry.spec;
    return spec && typeof spec === 'object' && !Array.isArray(spec) ? spec : null;
  }

  function countLabel(value) {
    return Number.isFinite(value) ? new Intl.NumberFormat('es-CL').format(value) : null;
  }

  function sizeLabel(value) {
    return Number.isFinite(value)
      ? new Intl.NumberFormat('es-CL', { useGrouping: false, maximumFractionDigits: 2 }).format(value)
      : null;
  }

  function displayLabel(spec) {
    const display = spec && spec.display && typeof spec.display === 'object'
      ? spec.display : null;
    if (!display) return null;
    const parts = [];
    const size = sizeLabel(display.size_in);
    if (size) parts.push(`${size}″`);
    if (typeof display.type === 'string' && display.type) parts.push(display.type);
    if (Number.isFinite(display.hz)) parts.push(`${display.hz} Hz`);
    if (typeof display.resolution === 'string' && display.resolution) {
      parts.push(display.resolution);
    }
    const nits = countLabel(display.nits);
    if (nits) parts.push(`${nits} nits`);
    return parts.length ? parts.join(' · ') : null;
  }

  function batteryAndChargeLabel(spec) {
    const battery = spec && spec.battery && typeof spec.battery === 'object'
      ? spec.battery : null;
    const mah = countLabel(battery && battery.mah);
    if (!mah) return null;
    let text = `${mah} mAh`;
    const charging = spec.charging && typeof spec.charging === 'object'
      ? spec.charging : null;
    if (charging) {
      if (Number.isFinite(charging.wired_w)) text += ` · ${charging.wired_w} W cable`;
      text += Number.isFinite(charging.wireless_w)
        ? ` · ${charging.wireless_w} W inalámbrica`
        : ' · sin inalámbrica';
    }
    // A source-confirmed regional note is carried verbatim, never rounded
    // into the main battery figure.
    if (typeof spec.battery_note === 'string' && spec.battery_note) {
      text += ` · ${spec.battery_note}`;
    }
    return text;
  }

  function cameraLabel(spec) {
    const camera = spec && spec.camera && typeof spec.camera === 'object'
      ? spec.camera : null;
    if (!camera) return null;
    const rear = [];
    if (Number.isFinite(camera.main_mp)) {
      rear.push(`${camera.main_mp} MP${camera.main_ois ? ' OIS' : ''}`);
    }
    if (camera.tele && typeof camera.tele === 'object') {
      let lens = `${camera.tele.mp} MP tele`;
      if (typeof camera.tele.zoom === 'string' && camera.tele.zoom) {
        lens += ` ${camera.tele.zoom}`;
      }
      if (camera.tele.ois) lens += ' OIS';
      rear.push(lens);
    }
    const uw = camera.uw;
    if (uw && typeof uw === 'object' && Number.isFinite(uw.mp)) {
      rear.push(`${uw.mp} MP ultrawide${uw.af ? ' AF' : ''}`);
    }
    if (!rear.length) return null;
    let text = rear.join(' + ');
    if (camera.tele === null) text += ' · sin telefoto';
    if (Number.isFinite(camera.selfie_mp)) text += ` · Frontal ${camera.selfie_mp} MP`;
    return text;
  }

  function osUpdatesLabel(spec) {
    const os = spec && spec.os && typeof spec.os === 'object' ? spec.os : null;
    if (!os || !Number.isFinite(os.major_updates)) return null;
    let text = `${os.major_updates} OS mayores`;
    if (typeof os.version === 'string' && os.version) text += ` · ${os.version}`;
    if (typeof os.note === 'string' && os.note) text += ` · ${os.note}`;
    return text;
  }

  // Areas where two selected phones are directly comparable on a number: the
  // strictly higher value of the selection is the leader. A tie at the top,
  // a missing value or a single selected phone means no leader at all — the
  // badge never pretends a difference that the numbers do not show. Cameras
  // and processors are deliberately absent: composition is shown as facts
  // and T2 (benchmarks) stays blocked, so no winner is ever declared there.
  const DUEL_AREAS = [
    { key: 'display_hz', cell: 'display', value: (spec) => spec.display && spec.display.hz },
    { key: 'display_nits', cell: 'display', value: (spec) => spec.display && spec.display.nits },
    { key: 'battery_mah', cell: 'battery', value: (spec) => spec.battery && spec.battery.mah },
    { key: 'charging_wired', cell: 'battery', value: (spec) => spec.charging && spec.charging.wired_w },
    { key: 'charging_wireless', cell: 'battery', value: (spec) => spec.charging && spec.charging.wireless_w },
    { key: 'os_major_updates', cell: 'updates', value: (spec) => spec.os && spec.os.major_updates },
  ];

  // { areaKey: idOfTheLeaderOrNull } for one selection of rows.
  function duelLeaders(rows) {
    const list = (Array.isArray(rows) ? rows : [])
      .filter((row) => row && typeof row.id === 'string');
    const leaders = {};
    for (const area of DUEL_AREAS) {
      const values = [];
      for (const row of list) {
        const spec = specForId(row.id);
        const value = spec ? area.value(spec) : null;
        if (Number.isFinite(value)) values.push({ id: row.id, value });
      }
      if (values.length < 2) {
        leaders[area.key] = null;
        continue;
      }
      let best = null;
      let winner = null;
      let tie = false;
      for (const entry of values) {
        if (best === null || entry.value > best) {
          best = entry.value;
          winner = entry.id;
          tie = false;
        } else if (entry.value === best) {
          tie = true;
        }
      }
      leaders[area.key] = tie ? null : winner;
    }
    return leaders;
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

  // `peers` is the full selection: it is what makes a "líder en área" badge
  // possible. Without it (a single row) no area is comparable and no badge
  // is produced. Every cell carries `leader`, true only for the strictly
  // higher value of a directly comparable number.
  // T11 (S13): the sourced chip (name + process + GPU, with the source
  // confirmed regional note) takes precedence; the legacy chip_variants
  // remain the fallback so behavior is unchanged when no spec exists.
  function chipLabel(spec) {
    if (!spec || !spec.chip || !spec.chip.name) return null;
    const parts = [spec.chip.name];
    if (spec.chip.process_nm) parts.push(`${spec.chip.process_nm} nm`);
    if (spec.chip.gpu) parts.push(spec.chip.gpu);
    let text = parts.join(' · ');
    if (spec.chip.note) text += ` · ${spec.chip.note}`;
    return text;
  }

  function buildDuelCells(row, peers) {
    const variants = Array.isArray(row.chip_variants) ? row.chip_variants : [];
    const benchmark = row.benchmark || { status: 'unverified' };
    const verified = benchmark.status === 'verified';
    const spec = specForId(row.id);
    const leaders = duelLeaders(peers || [row]);
    const leads = (cellKey) => DUEL_AREAS.some((area) =>
      area.cell === cellKey && leaders[area.key] === row.id);
    const specCell = (key, label, text) => ({
      key,
      label,
      state: text ? 'ok' : 'missing',
      text: text || SPEC_EMPTY,
      leader: leads(key),
    });
    return [
      { key: 'model', label: 'Modelo', state: 'ok', text: row.label, leader: false },
      {
        key: 'chip',
        label: 'Procesador',
        state: (spec && spec.chip && spec.chip.name) || variants.length ? 'ok' : 'missing',
        text: chipLabel(spec) || (variants.length
          ? variants.map((variant) => variant.chip).join(' · ')
          : NO_SPEC),
        leader: false,
      },
      specCell('display', 'Pantalla', spec && displayLabel(spec)),
      specCell('battery', 'Batería y carga', spec && batteryAndChargeLabel(spec)),
      specCell('camera', 'Cámaras', spec && cameraLabel(spec)),
      specCell('updates', 'Actualizaciones', spec && osUpdatesLabel(spec)),
      {
        key: 'security',
        label: 'Seguridad hasta',
        state: row.security_until ? 'ok' : 'missing',
        text: securityLabel(row.security_until),
        leader: false,
      },
      {
        key: 'benchmark',
        label: 'Benchmark',
        state: verified ? 'ok' : 'empty',
        text: verified ? 'Valor con cita publicada' : NO_DATA,
        leader: false,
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
        leader: false,
      },
    ];
  }

  function selectedIdsFrom(picker) {
    return Array.from(picker.querySelectorAll('input[type="checkbox"]'))
      .filter((input) => input.checked)
      .map((input) => input.value);
  }

  // Summary strip: count only the badges the renderer actually put on the
  // cards. A single phone has nobody to compare with; matching top counts
  // are a tie, so neither is claimed as the leader. The denominator is the
  // number of distinct card areas that can carry a badge, derived from the
  // same DUEL_AREAS the renderer uses (processor and camera never compete).
  function duelAreaSummary(cards) {
    const counts = new Map();
    for (const { row, cells } of cards) {
      counts.set(row.id, cells.filter((cell) =>
        DUEL_CARD_AREA_KEYS.includes(cell.key) && cell.leader).length);
    }
    if (counts.size < 2) return '';
    const total = new Set(DUEL_AREAS
      .map((area) => area.cell)
      .filter((key) => DUEL_CARD_AREA_KEYS.includes(key))).size;
    const top = Math.max(...counts.values());
    const leaders = [...counts.entries()].filter(([, count]) => count === top);
    const labelFor = (id) => cards.find(({ row }) => row.id === id).row.label;
    if (leaders.length !== 1) {
      const labels = leaders.map(([id]) => labelFor(id)).join(', ');
      return `Empate: ${labels} lideran ${top} de ${total} áreas`;
    }
    return `Mejor de los comparados: ${labelFor(leaders[0][0])} · lidera ${top} de ${total} áreas`;
  }

  // T13: one card per selected phone instead of the nine-column table. The
  // value formatters, states and badges are the same ones buildDuelCells
  // always produced; only the DOM shape changes (header + labeled areas).
  function renderDuelCards(doc, priceContext) {
    if (priceContext !== undefined) setDuelPriceContext(priceContext);
    const host = doc.getElementById('duel-cards');
    if (!host) return false;
    const picker = doc.getElementById('duel-picker');
    const rows = buildDuelRows(picker ? selectedIdsFrom(picker) : null,
      duelPrice.offers, duelPrice.budget);
    const cards = rows.map((row) => ({ row, cells: buildDuelCells(row, rows) }));
    const summary = doc.getElementById('duel-leader-summary');
    if (summary) {
      const text = duelAreaSummary(cards);
      summary.textContent = text;
      summary.hidden = !text;
      summary.dataset.state = !text ? 'empty'
        : text.startsWith('Empate:') ? 'tie' : 'leader';
    }
    host.replaceChildren();
    if (!cards.length) {
      const empty = doc.createElement('p');
      empty.className = 'duel-cards-empty';
      empty.dataset.state = 'empty';
      empty.textContent = EMPTY_SLOTS.no_selection;
      host.append(empty);
      return true;
    }
    for (const { row, cells } of cards) {
      const card = doc.createElement('article');
      card.className = 'duel-card';
      card.dataset.model = row.id;
      const header = doc.createElement('header');
      header.className = 'duel-card-header';
      const model = doc.createElement('h3');
      model.className = 'duel-card-model';
      model.textContent = row.label;
      const chip = doc.createElement('p');
      chip.className = 'duel-card-chip';
      chip.textContent = cells.find((cell) => cell.key === 'chip').text;
      header.append(model, chip);
      const areas = doc.createElement('dl');
      areas.className = 'duel-card-areas';
      for (const cell of cells) {
        if (!DUEL_CARD_AREA_KEYS.includes(cell.key)) continue;
        const area = doc.createElement('div');
        area.className = 'duel-card-area';
        area.dataset.area = cell.key;
        const label = doc.createElement('dt');
        label.textContent = cell.label.toUpperCase();
        const value = doc.createElement('dd');
        value.className = `duel-cell duel-cell-${cell.state}`;
        value.textContent = cell.text;
        if (cell.leader) {
          // Small badge: this phone holds the strictly higher value of this
          // hardware area among the phones on screen (ties show no badge).
          const badge = doc.createElement('span');
          badge.className = 'duel-leader-badge';
          badge.textContent = LEADER_BADGE_TEXT;
          value.append(badge);
        }
        area.append(label, value);
        areas.append(area);
      }
      card.append(header, areas);
      host.append(card);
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
      // control; toggling only re-renders the duel cards below (no fetch).
      input.addEventListener('change', () => renderDuelCards(doc));
      const text = doc.createElement('span');
      text.textContent = entry.label;
      label.append(input, text);
      picker.append(label);
    }
    return renderDuelCards(doc);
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
    LEADER_BADGE_TEXT,
    DUEL_COLUMN_LABELS,
    DUEL_CARD_AREA_KEYS,
    DUEL_CARD_AREA_LABELS,
    DUEL_AREAS,
    duelLeaders,
    setDuelPriceContext,
    getDuelPriceContext,
    buildPickerEntries,
    buildDuelRows,
    buildDuelCells,
    renderDuelCards,
    renderDuelPicker,
    mountDuelShell,
  };
});
