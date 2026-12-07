const core = window.S23PriceCore;
const SVG_NS = 'http://www.w3.org/2000/svg';

function byId(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const node = byId(id);
  if (node) node.textContent = value;
}

function formatSnapshotDate(value) {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Santiago',
  }).format(date);
}

// T13 (S10): catalog-wide board. Every rendered figure comes from the
// published captures; an honest empty state replaces absent offers.
const BOARD_BAND_LABELS = {
  within: 'DENTRO DEL TOPE',
  near: 'ESTIRADO',
  over: 'SOBRE EL TOPE',
};
const BOARD_BAND_CLASSES = {
  within: 'band-within',
  near: 'band-near',
  over: 'band-over',
};
const BOARD_REFRESH_TEXT = 'La página se actualiza sola mientras exista una captura más nueva.';
const STOCK_CHECK_DELAY_MS = 300;
const STOCK_CHIP_LABELS = {
  in_stock: 'Disponible',
  out_of_stock: 'Agotado',
  unknown: 'Sin verificar',
  na: 'Verificación no disponible',
};
const STOCK_CHIP_CLASSES = {
  in_stock: 'chip-ok',
  out_of_stock: 'chip-out',
  unknown: 'chip-unknown',
  na: 'chip-na',
};
const DAILY_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
let weeklyHistory = null;
let lastFetchAt = 0;
let refreshInFlight = false;

function renderPriceBoard(rows, note) {
  const board = byId('price-board');
  if (!board) return false;
  const items = (Array.isArray(rows) ? rows : []).map((row) => {
    const item = document.createElement(row.url ? 'a' : 'article');
    item.className = 'board-item';
    item.dataset.model = row.id;
    if (row.url) {
      item.href = row.url;
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
    }
    const label = document.createElement('span');
    label.className = 'board-model';
    label.textContent = row.label;
    const price = document.createElement('span');
    const hasPrice = Number.isSafeInteger(row.price);
    price.className = hasPrice ? 'board-price' : 'board-price is-empty';
    price.textContent = hasPrice ? core.formatCLP(row.price) : 'Sin oferta vigente';
    item.append(label, price);
    if (row.band && BOARD_BAND_LABELS[row.band]) {
      const pill = document.createElement('span');
      pill.className = `band-pill ${BOARD_BAND_CLASSES[row.band]}`;
      pill.textContent = BOARD_BAND_LABELS[row.band];
      item.append(pill);
    }
    if (row.url) {
      const go = document.createElement('span');
      go.className = 'board-go';
      go.setAttribute('aria-hidden', 'true');
      go.textContent = '↗';
      item.append(go);
      const chip = document.createElement('span');
      chip.className = 'stock-chip';
      chip.dataset.state = 'checking';
      chip.textContent = 'Verificando…';
      item.append(chip);
    }
    return item;
  });
  board.replaceChildren(...items);
  checkLinkedStock(board);
  let noteNode = byId('price-board-note');
  if (!noteNode) {
    noteNode = document.createElement('p');
    noteNode.id = 'price-board-note';
    board.prepend(noteNode);
  }
  noteNode.textContent = note || '';
  return true;
}

function stockChipTime(checkedAt) {
  const date = new Date(checkedAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString('es-CL', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Santiago',
  });
}

function setStockChip(chip, state, title) {
  if (!STOCK_CHIP_LABELS[state]) return;
  chip.textContent = STOCK_CHIP_LABELS[state];
  chip.dataset.state = state;
  chip.className = `stock-chip ${STOCK_CHIP_CLASSES[state]}`;
  chip.title = title || '';
}

// The local server verifies linked offers one at a time: static hosting has
// no endpoint, so a failed check becomes an honest chip, never a thrown error.
async function checkLinkedStock(board) {
  const chips = Array.from(board.querySelectorAll('.stock-chip[data-state="checking"]'));
  for (let index = 0; index < chips.length; index += 1) {
    if (index) await new Promise((resolve) => setTimeout(resolve, STOCK_CHECK_DELAY_MS));
    const chip = chips[index];
    const url = chip.parentElement && chip.parentElement.getAttribute('href');
    if (!url) {
      setStockChip(chip, 'na');
      continue;
    }
    try {
      const response = await fetch('/api/stock-check?url=' + encodeURIComponent(url));
      if (!response || !response.ok) throw new Error('HTTP');
      const result = await response.json();
      if (!result || result.ok !== true) throw new Error('respuesta incompleta');
      const state = ['in_stock', 'out_of_stock', 'unknown'].includes(result.state)
        ? result.state : 'unknown';
      const time = stockChipTime(result.checked_at);
      setStockChip(chip, state, time ? `Verificado ${time}` : 'Sin verificar');
    } catch {
      setStockChip(chip, 'na');
    }
  }
}

function boardNoteFor(source, history) {
  if (source && source.kind === 'daily' && source.snapshot) {
    return `Precios del snapshot del día ${source.snapshot.date}. ${BOARD_REFRESH_TEXT}`;
  }
  const snapshot = history ? core.latestSnapshot(history) : null;
  if (snapshot) {
    const collectedAt = formatSnapshotDate(history.last_collected_at || snapshot.collected_at);
    const datePart = collectedAt ? ` · ${collectedAt.replace(/\.$/, '')}` : '';
    return `Precios de la captura semanal ${snapshot.week}${datePart}. ${BOARD_REFRESH_TEXT}`;
  }
  return `Sin captura publicada todavía. ${BOARD_REFRESH_TEXT}`;
}

// Same local-day convention as scripts/update_prices.py and the comparison
// adapter: the collector writes data/daily-snapshots/YYYY-MM-DD.json for the
// visitor's own calendar day, zero-padded, with no directory listing.
function localDayString(now) {
  const date = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dailyPathFor(day) {
  return DAILY_DATE_RE.test(day) ? `data/daily-snapshots/${day}.json` : null;
}

// Mirrors the published T3 snapshot shape: a partial or malformed file never
// replaces the weekly capture (and never invents a price).
function isValidDailySnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return false;
  const budget = snapshot.budget;
  const sources = snapshot.sources;
  return snapshot.schema_version === 1 &&
    typeof snapshot.date === 'string' && DAILY_DATE_RE.test(snapshot.date) &&
    typeof snapshot.collected_at === 'string' && snapshot.collected_at.length > 0 &&
    typeof snapshot.week === 'string' && /^\d{4}-W\d{2}$/.test(snapshot.week) &&
    budget && typeof budget === 'object' && !Array.isArray(budget) &&
    Number.isSafeInteger(budget.within_max) && budget.within_max > 0 &&
    Number.isSafeInteger(budget.near_max) && budget.near_max > budget.within_max &&
    sources && typeof sources === 'object' && !Array.isArray(sources) &&
    Array.isArray(snapshot.offers) && snapshot.offers.every((offer) =>
      offer && typeof offer === 'object' && !Array.isArray(offer) &&
      typeof offer.model === 'string' && offer.model.length > 0 &&
      Number.isSafeInteger(offer.price) && offer.price > 0);
}

async function fetchTodaysDailySnapshot() {
  const path = dailyPathFor(localDayString(new Date()));
  if (!path) return null;
  let response;
  try {
    response = await fetch(path, { cache: 'no-store' });
  } catch {
    return null;
  }
  if (!response || !response.ok) return null;
  let snapshot;
  try {
    snapshot = await response.json();
  } catch {
    return null;
  }
  return isValidDailySnapshot(snapshot) ? snapshot : null;
}

async function fetchWeeklyHistory() {
  const response = await fetch('data/price-history.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const history = await response.json();
  if (!history || typeof history !== 'object' || Array.isArray(history) ||
      !history.snapshots || typeof history.snapshots !== 'object' ||
      Array.isArray(history.snapshots)) {
    throw new Error('historial inválido');
  }
  return history;
}

// T9 (S12): the offer tables moved to the duel shell (comparison-page.js
// renders them from the shared allowlist); this script keeps the weekly
// history charts, the budget strip summary and the local live search.
function renderPriceSummary(history, offers, budget) {
  const comparison = core.compareModelPrices(offers);
  for (const key of ['s23_fe', 's23', 's23_plus', 's24_fe']) {
    const bestId = key === 's23_fe' ? 'best-fe-price' : `best-${key.replace('_', '-')}-price`;
    setText(bestId, comparison[key] ? core.formatCLP(comparison[key].price) : '—');
  }
  const caps = budget || core.budgetFor(history);
  setText('strip-within', core.formatCLP(caps.within_max));
  setText('strip-near', core.formatCLP(caps.near_max));

  const snapshot = core.latestSnapshot(history);
  if (!snapshot) {
    setText('price-update-status', 'Sin capturas semanales todavía.');
    return;
  }
  const collectedAt = formatSnapshotDate(history.last_collected_at || snapshot.collected_at);
  const failedSources = Object.values(snapshot.sources || {}).filter((status) =>
    typeof status === 'string' && status.startsWith('error:')).length;
  const freshness = collectedAt ? `Última captura: ${collectedAt}` : `Última semana: ${snapshot.week}`;
  setText('price-update-status', failedSources
    ? `${freshness} · ${failedSources} fuente(s) no respondieron`
    : freshness);
}

function svgElement(name, attributes = {}, text = null) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text !== null) element.textContent = text;
  return element;
}

function resetSvg(svg, titleId, descriptionId, description) {
  const title = document.createElementNS(SVG_NS, 'title');
  title.id = titleId;
  title.textContent = svg.querySelector(`#${titleId}`)?.textContent || '';
  const desc = document.createElementNS(SVG_NS, 'desc');
  desc.id = descriptionId;
  desc.textContent = description;
  svg.replaceChildren(title, desc);
}

function drawTrend(history) {
  const svg = byId('trend-chart');
  const empty = byId('trend-empty');
  if (!svg || !empty) return;
  const trend = core.buildPriceTrend(history);
  const allValues = [...trend.series.s23, ...trend.series.s23_fe,
    ...trend.series.s23_plus, ...trend.series.s24_fe].filter(Number.isFinite);
  if (!trend.weeks.length || !allValues.length) {
    svg.hidden = true;
    empty.hidden = false;
    return;
  }
  svg.hidden = false;
  empty.hidden = true;
  resetSvg(svg, 'trend-svg-title', 'trend-svg-desc',
    `Menor precio semanal observado para Galaxy S23, S23+, S23 FE y S24 FE durante ${trend.weeks.length} semanas. Valores en pesos chilenos.`);

  const width = 720;
  const height = 280;
  const plot = { left: 68, right: 20, top: 18, bottom: 48 };
  const plotWidth = width - plot.left - plot.right;
  const plotHeight = height - plot.top - plot.bottom;
  let min = Math.min(...allValues);
  let max = Math.max(...allValues);
  if (min === max) { min = Math.max(0, min - 15000); max += 15000; }
  const xFor = (index) => trend.weeks.length === 1
    ? plot.left + plotWidth / 2
    : plot.left + index * plotWidth / (trend.weeks.length - 1);
  const yFor = (value) => plot.top + (max - value) * plotHeight / (max - min);

  for (let tick = 0; tick <= 4; tick += 1) {
    const value = min + (max - min) * tick / 4;
    const y = yFor(value);
    svg.append(svgElement('line', { x1: plot.left, y1: y, x2: width - plot.right, y2: y, class: 'chart-gridline' }));
    svg.append(svgElement('text', { x: plot.left - 9, y: y + 4, 'text-anchor': 'end', class: 'chart-axis-label' },
      `$${Math.round(value / 1000)}k`));
  }

  const seriesInfo = [
    { key: 's23', className: 'chart-line-s23', pointClass: 'chart-point-s23' },
    { key: 's23_fe', className: 'chart-line-fe', pointClass: 'chart-point-fe' },
    { key: 's23_plus', className: 'chart-line-s23-plus', pointClass: 'chart-point-s23-plus' },
    { key: 's24_fe', className: 'chart-line-s24-fe', pointClass: 'chart-point-s24-fe' },
  ];
  for (const info of seriesInfo) {
    let segment = [];
    const flush = () => {
      if (segment.length > 1) {
        svg.append(svgElement('polyline', {
          points: segment.map(({ x, y }) => `${x},${y}`).join(' '),
          class: info.className,
        }));
      }
      for (const point of segment) {
        const circle = svgElement('circle', { cx: point.x, cy: point.y, r: 4, class: info.pointClass });
        circle.append(svgElement('title', {}, `${point.week}: ${core.formatCLP(point.value)}`));
        svg.append(circle);
      }
      segment = [];
    };
    trend.series[info.key].forEach((value, index) => {
      if (value === null || !Number.isFinite(value)) { flush(); return; }
      segment.push({ x: xFor(index), y: yFor(value), value, week: trend.weeks[index] });
    });
    flush();
  }

  const labelStep = Math.max(1, Math.ceil(trend.weeks.length / 6));
  trend.weeks.forEach((week, index) => {
    if (index % labelStep !== 0 && index !== trend.weeks.length - 1) return;
    svg.append(svgElement('text', {
      x: xFor(index), y: height - 15, 'text-anchor': 'middle', class: 'chart-axis-label',
    }, week));
  });
}

function drawHistogram(offers, budget) {
  const svg = byId('histogram-chart');
  const empty = byId('histogram-empty');
  if (!svg || !empty) return;
  const bins = core.buildPriceHistogram(offers, budget);
  const total = bins.reduce((sum, bin) => sum + bin.count, 0);
  if (!total) {
    svg.hidden = true;
    empty.hidden = false;
    return;
  }
  svg.hidden = false;
  empty.hidden = true;
  resetSvg(svg, 'histogram-svg-title', 'histogram-svg-desc',
    `Distribución de ${total} ofertas vigentes por rango de precio en pesos chilenos.`);

  const width = 560;
  const height = 280;
  const top = 22;
  const bottom = 52;
  const chartHeight = height - top - bottom;
  const maxCount = Math.max(...bins.map((bin) => bin.count), 1);
  const startX = 36;
  const step = 104;
  const barWidth = 62;
  bins.forEach((bin, index) => {
    const barHeight = bin.count ? bin.count * chartHeight / maxCount : 0;
    const x = startX + index * step;
    const y = top + chartHeight - barHeight;
    svg.append(svgElement('rect', {
      x, y, width: barWidth, height: Math.max(0, barHeight), rx: 3,
      class: index === bins.length - 1 ? 'histogram-bar histogram-bar-near' : 'histogram-bar',
    }));
    svg.append(svgElement('text', {
      x: x + barWidth / 2, y: y - 8, 'text-anchor': 'middle', class: 'chart-value-label',
    }, String(bin.count)));
    svg.append(svgElement('text', {
      x: x + barWidth / 2, y: height - 17, 'text-anchor': 'middle', class: 'chart-axis-label',
    }, bin.label));
  });
}

function renderDashboard(history, source) {
  if (!core) throw new Error('No se pudo cargar el módulo de precios.');
  weeklyHistory = history;
  const budget = core.budgetFor(history);
  const offers = core.currentOffers(history);
  renderPriceSummary(history, offers, budget);
  drawTrend(history);
  drawHistogram(offers, budget);
  // Raw offers keep a real above-cap price visible as SOBRE EL TOPE; the
  // strip and histogram retain their existing tracked-offer filters.
  const latest = core.latestSnapshot(history);
  renderPriceBoard(core.priceBoardRows(latest ? latest.offers : [], budget),
    boardNoteFor(source || { kind: 'weekly' }, history));
}

function showPriceLoadError() {
  const onFileProtocol = window.location.protocol === 'file:';
  const hint = onFileProtocol
    ? 'Abrí la página con ./start-website.sh (o python3 -m http.server 8000): el navegador bloquea la lectura de datos cuando se abre index.html directo.'
    : 'No se pudo leer data/price-history.json. Ejecutá python3 scripts/update_prices.py para poblar el historial.';
  setText('price-update-status', hint);
  setText('trend-empty', hint);
  setText('histogram-empty', hint);
}

function renderDailyDashboard(snapshot, history) {
  if (!core) throw new Error('No se pudo cargar el módulo de precios.');
  weeklyHistory = history || weeklyHistory;
  const budget = snapshot.budget;
  const offers = snapshot.offers.filter((offer) => offer && offer.available !== false &&
    Number.isSafeInteger(offer.price) && offer.price > 0);
  if (weeklyHistory) {
    // The strip and weekly trend keep their committed weekly history; the
    // daily capture supplies the current offers, caps and board note.
    renderPriceSummary(weeklyHistory, offers, budget);
    drawTrend(weeklyHistory);
  } else {
    const when = formatSnapshotDate(snapshot.collected_at) || snapshot.collected_at;
    setText('price-update-status', `Última captura: ${when}`);
    setText('trend-empty', 'Todavía no hay semanas guardadas. El historial comienza con la primera captura.');
  }
  drawHistogram(offers, budget);
  renderPriceBoard(core.priceBoardRows(snapshot.offers, budget),
    boardNoteFor({ kind: 'daily', snapshot }, weeklyHistory));
}

async function refreshPriceData() {
  if (refreshInFlight) return;
  refreshInFlight = true;
  lastFetchAt = Date.now();
  try {
    const daily = await fetchTodaysDailySnapshot();
    let history = null;
    let weeklyError = null;
    try {
      history = await fetchWeeklyHistory();
    } catch (error) {
      weeklyError = error;
    }
    if (daily) {
      renderDailyDashboard(daily, history);
      return;
    }
    if (history) {
      renderDashboard(history);
      return;
    }
    throw weeklyError || new Error('sin capturas');
  } catch {
    showPriceLoadError();
    renderPriceBoard([], `Sin captura disponible. ${BOARD_REFRESH_TEXT}`);
  } finally {
    refreshInFlight = false;
  }
}

// Registered once: a ten-minute poll plus a visibility check so returning to
// the tab picks up a newer published capture without waiting for the poll.
function registerPriceAutoRefresh() {
  if (window.__priceBoardAutoRefresh) return;
  window.__priceBoardAutoRefresh = true;
  setInterval(refreshPriceData, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastFetchAt > 5 * 60 * 1000) refreshPriceData();
  });
}

async function loadPriceHistory() {
  try {
    const response = await fetch('data/price-history.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderDashboard(await response.json());
  } catch {
    showPriceLoadError();
  }
}

async function runSearchNow() {
  const button = byId('run-search');
  const status = byId('run-search-status');
  if (!button || !status || button.disabled) return;
  const availability = core.liveSearchAvailability(window.location);
  if (!availability.available) {
    // GitHub Pages (and file://) have no local collector to call: explain the
    // limitation instead of POSTing to an endpoint that does not exist there.
    status.textContent = availability.message;
    return;
  }
  button.disabled = true;
  status.textContent = 'Buscando ofertas en la última ronda de tiendas…';
  try {
    const response = await fetch('/api/run-search', { method: 'POST' });
    const result = await response.json();
    if (!result || typeof result.ok !== 'boolean') throw new Error('respuesta incompleta');
    if (result.ok) {
      status.textContent = `Búsqueda completada en ${result.duration_s} s. Actualizando la tabla…`;
      await loadPriceHistory();
      status.textContent = `Búsqueda completada en ${result.duration_s} s. La tabla abajo ya muestra la captura más reciente.`;
    } else {
      status.textContent = `La búsqueda falló (${result.exit_code == null ? 'sin respuesta del collector' : `código ${result.exit_code}`}). Detalle: ${result.tail || 'sin salida'}`;
    }
  } catch {
    const onFileProtocol = window.location.protocol === 'file:';
    status.textContent = onFileProtocol
      ? 'Abri la web con ./start-website.sh: el buscador de la página sólo funciona servida en local (http://localhost:8000).'
      : 'No se pudo ejecutar la búsqueda. Confirmá que el servidor local (start-website.sh) esté corriendo.';
  } finally {
    button.disabled = false;
  }
}

const runSearchButton = byId('run-search');
if (runSearchButton) runSearchButton.addEventListener('click', runSearchNow);

refreshPriceData();
registerPriceAutoRefresh();
