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

function renderDashboard(history) {
  if (!core) throw new Error('No se pudo cargar el módulo de precios.');
  const budget = core.budgetFor(history);
  const offers = core.currentOffers(history);
  renderPriceSummary(history, offers, budget);
  drawTrend(history);
  drawHistogram(offers, budget);
}

async function loadPriceHistory() {
  try {
    const response = await fetch('data/price-history.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderDashboard(await response.json());
  } catch {
    const onFileProtocol = window.location.protocol === 'file:';
    const hint = onFileProtocol
      ? 'Abrí la página con ./start-website.sh (o python3 -m http.server 8000): el navegador bloquea la lectura de datos cuando se abre index.html directo.'
      : 'No se pudo leer data/price-history.json. Ejecutá python3 scripts/update_prices.py para poblar el historial.';
    setText('price-update-status', hint);
    setText('trend-empty', hint);
    setText('histogram-empty', hint);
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

loadPriceHistory();
