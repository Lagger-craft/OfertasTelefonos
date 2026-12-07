(function (root, factory) {
  // Load order in index.html: dashboard-core.js -> comparison-data.js ->
  // comparison-ui.js -> comparison-price-data.js -> comparison-page.js ->
  // script.js (all defer). T7 page wiring for the #duel-comparison shell:
  // every weekly/daily path, load and validation step comes from the
  // committed T6 adapter (S23ComparisonPriceData), so this module keeps
  // only the presentation layer — status copy, offer rows and the single
  // safeOfferUrl/sourceLabel allowlist the legacy script.js consumes.
  const isNode = typeof module === 'object' && module.exports;
  const core = isNode ? require('./dashboard-core.js') : root && root.S23PriceCore;
  const ui = isNode ? require('./comparison-ui.js') : root && root.S23ComparisonUI;
  const prices = isNode
    ? require('./comparison-price-data.js')
    : root && root.S23ComparisonPriceData;
  const api = factory(core, ui, prices);
  if (isNode) module.exports = api;
  if (root) root.S23ComparisonPage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (core, ui, prices) {
  'use strict';

  if (!core) throw new Error('comparison-page requires S23PriceCore (dashboard-core.js)');
  if (!ui) throw new Error('comparison-page requires S23ComparisonUI (comparison-ui.js)');
  if (!prices) {
    throw new Error('comparison-page requires S23ComparisonPriceData (comparison-price-data.js)');
  }

  function formatTimestamp(value) {
    if (typeof value !== 'string' || !value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat('es-CL', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Santiago',
    }).format(date);
  }

  // --- shared offer helpers (single allowlist, S5/S9) ----------------------
  // One host allowlist for both shells: the legacy table and the duel
  // shell render links through this exact function, so no host can be
  // broadened in one place and forgotten in the other.
  function sourceLabel(source) {
    try {
      const host = new URL(source).hostname.toLowerCase();
      if (host.includes('reuse')) return 'Reuse Chile';
      if (host.includes('bodegaoportunidades')) return 'Bodega Oportunidades';
      if (host.includes('dlphone')) return 'DL Phone';
      if (host.includes('comprala')) return 'Comprala';
      return host;
    } catch {
      return String(source || '');
    }
  }

  function safeOfferUrl(offer) {
    if (!offer || typeof offer.url !== 'string') return null;
    try {
      const target = new URL(offer.url);
      const sourceHost = new URL(offer.source).hostname.toLowerCase();
      const allowed = sourceHost === 'reusecl.myshopify.com'
        ? ['reusecl.myshopify.com', 'reuse.cl', 'www.reuse.cl']
        : sourceHost === 'bogedaoportunidades.myshopify.com'
          ? ['bogedaoportunidades.myshopify.com', 'bodegaoportunidades.cl', 'www.bodegaoportunidades.cl']
          : sourceHost === 'dlphone.cl'
            ? ['dlphone.cl', 'www.dlphone.cl', 'd8f7f8-76.myshopify.com']
            : sourceHost === 'comprala.cl'
              ? ['comprala.cl', 'www.comprala.cl', 'comprala-cl.myshopify.com']
              : [sourceHost];
      if (target.protocol !== 'https:' || !allowed.includes(target.hostname.toLowerCase()) ||
          target.username || target.password || target.port) return null;
      return target.href;
    } catch {
      return null;
    }
  }

  // --- presentation offer selection (catalog/band policy) ------------------
  // The T6 adapter validates offers structurally; this layer applies the
  // catalog and budget-band presentation policy so the price cells and the
  // live offer list always show the same set. It mirrors the T4
  // comparisonRows filter on purpose.
  function selectLocalOffers(offers, budget) {
    const caps = budget && typeof budget === 'object' &&
      Number.isSafeInteger(budget.within_max) && Number.isSafeInteger(budget.near_max) &&
      budget.near_max > budget.within_max ? budget : null;
    const order = new Map(core.COMPARISON_CATALOG.map((entry, index) => [entry.id, index]));
    return (Array.isArray(offers) ? offers : [])
      .filter((offer) => offer && typeof offer === 'object' && order.has(offer.model) &&
        Number.isSafeInteger(offer.price) && offer.price > 0 &&
        offer.available !== false &&
        core.priceBand(offer.price,
          caps ? caps.within_max : undefined,
          caps ? caps.near_max : undefined) !== 'excluded')
      .sort((a, b) => order.get(a.model) - order.get(b.model) || a.price - b.price);
  }

  // --- status copy (adapter states -> honest lines) ------------------------
  function dailyPathFor(state) {
    return (state && state.path) || prices.dailySnapshotPath(state && state.date) || '';
  }

  function dailyStatusText(state) {
    if (!state || typeof state !== 'object' || !state.status) {
      return 'Elegí un día para consultar el snapshot diario publicado en el repositorio.';
    }
    const date = typeof state.date === 'string' ? state.date : '';
    switch (state.status) {
      case 'loading':
        return `Cargando el snapshot diario de ${date} (${dailyPathFor(state)})…`;
      case 'ok': {
        const snapshot = state.snapshot;
        const when = formatTimestamp(snapshot.collected_at) || snapshot.collected_at;
        return `Snapshot diario del ${snapshot.date}: recolectado el ${when}.`;
      }
      case 'absent':
        return `Sin snapshot publicado para ${date} (${dailyPathFor(state)} todavía no existe): se muestran los precios de la captura semanal.`;
      case 'invalid':
        if (state.reason === 'bad_date') {
          return 'Fecha inválida: elegí un día en el calendario para consultar su snapshot diario.';
        }
        return `El snapshot de ${date} está vacío o no cumple el formato publicado: se muestran los precios de la captura semanal.`;
      case 'error':
        return `No se pudo leer ${dailyPathFor(state)} (falló la red o el servidor): se muestran los precios de la captura semanal.`;
      case 'idle':
      default:
        return 'Elegí un día para consultar el snapshot diario publicado en el repositorio.';
    }
  }

  function priceSlotText(source, weeklyError) {
    if (!source) return { state: 'empty', text: 'Cargando los precios locales de esta vista…' };
    if (source.available) {
      const when = formatTimestamp(source.collected_at) || source.collected_at || '';
      if (source.source === 'daily') {
        return {
          state: 'ok',
          text: `Precios del snapshot diario del ${source.date}: recolectado el ${when}.`,
        };
      }
      const weekLabel = source.week ? ` ${source.week}` : '';
      return {
        state: 'ok',
        text: `Precios de la captura semanal${weekLabel}: recolectado el ${when}.`,
      };
    }
    if (source.daily_status === 'loading') {
      return { state: 'empty', text: 'Cargando los precios locales de esta vista…' };
    }
    if (weeklyError) {
      return {
        state: 'empty',
        text: `No se pudo leer ${prices.WEEKLY_PATH} (${weeklyError}): sin precios locales hasta publicar el historial.`,
      };
    }
    return {
      state: 'empty',
      text: 'Sin precios locales todavía: no hay captura semanal publicada ni snapshot diario válido para la fecha elegida.',
    };
  }

  function offersStateText(source) {
    if (!source) return 'Cargando las ofertas locales…';
    const count = source.offers.length;
    if (!count) {
      return 'Sin ofertas locales dentro de los topes configurados para esta fuente de precios.';
    }
    const base = source.source === 'daily'
      ? `Ofertas del snapshot diario del ${source.date}`
      : `Ofertas de la captura semanal${source.week ? ` ${source.week}` : ''}`;
    return `${base}: ${count} ${count === 1 ? 'oferta' : 'ofertas'} locales; los enlaces sólo apuntan a dominios permitidos.`;
  }

  // --- DOM rendering (browser only; every hook is optional) ----------------
  function renderDailyStatus(doc, state) {
    const node = doc.getElementById('duel-date-status');
    if (!node) return false;
    node.textContent = dailyStatusText(state);
    return true;
  }

  function renderPriceSlot(doc, source, weeklyError) {
    const slot = doc.getElementById('duel-price-slot');
    if (!slot) return false;
    const text = priceSlotText(source, weeklyError);
    slot.dataset.state = text.state;
    const message = typeof slot.querySelector === 'function' ? slot.querySelector('p') : null;
    if (message) message.textContent = text.text;
    return true;
  }

  function modelLabel(modelId) {
    const entry = core.COMPARISON_CATALOG.find((candidate) => candidate.id === modelId);
    return entry ? entry.label : String(modelId || '');
  }

  function offerRow(doc, offer, budget) {
    const row = doc.createElement('tr');

    const storeCell = doc.createElement('td');
    storeCell.dataset.label = 'Tienda';
    const store = doc.createElement('span');
    store.className = 'store-name';
    store.textContent = sourceLabel(offer.source);
    const listing = doc.createElement('span');
    listing.className = 'store-sub';
    listing.textContent = offer.title || modelLabel(offer.model);
    storeCell.append(store, listing);

    const priceCell = doc.createElement('td');
    priceCell.dataset.label = 'Precio';
    const price = doc.createElement('span');
    price.className = 'price';
    price.textContent = core.formatCLP(offer.price);
    const tag = doc.createElement('span');
    const band = core.priceBand(offer.price, budget.within_max, budget.near_max);
    tag.className = band === 'near_budget' ? 'price-tag price-tag-warn' : 'price-tag';
    tag.textContent = band === 'near_budget'
      ? `CERCA DEL TOPE · +${core.formatCLP(offer.price - budget.within_max)}`
      : 'DENTRO DEL TOPE';
    priceCell.append(price, tag);

    const linkCell = doc.createElement('td');
    linkCell.dataset.label = 'Enlace';
    // Same allowlist as the legacy table: a rejected URL is never rendered.
    const href = safeOfferUrl(offer);
    if (href) {
      const link = doc.createElement('a');
      link.className = 'link-button';
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(doc.createTextNode('VER FICHA '));
      const arrow = doc.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      link.append(arrow);
      linkCell.append(link);
    } else {
      linkCell.textContent = 'Enlace no disponible';
    }

    row.append(storeCell, priceCell, linkCell);
    return row;
  }

  function renderOffers(doc, source, budget) {
    const body = doc.getElementById('duel-offers-body');
    const status = doc.getElementById('duel-offers-state');
    if (status) status.textContent = offersStateText(source);
    if (!body) return false;
    body.replaceChildren();
    const offers = source && Array.isArray(source.offers) ? source.offers : [];
    if (!offers.length) {
      const row = doc.createElement('tr');
      row.className = 'empty-row';
      const cell = doc.createElement('td');
      cell.colSpan = 3;
      cell.textContent = offersStateText(source);
      row.append(cell);
      body.append(row);
      return true;
    }
    for (const offer of offers) body.append(offerRow(doc, offer, budget));
    return true;
  }

  // Shared page state: the weekly capture loads once per page view, the
  // dated reference reloads on every date change, and a stale response can
  // never overwrite a newer selection (token guard).
  const pageState = {
    weekly: null, // T6 loadWeekly result
    weeklyPromise: null,
    daily: { status: 'idle' },
    source: null,
    budget: null,
    token: 0,
  };

  function weeklyError() {
    const weekly = pageState.weekly;
    return weekly && weekly.status !== 'ok' ? weekly.reason : null;
  }

  // Budget for the source on screen: the daily file carries its own caps,
  // the weekly capture falls back to the history file (or the defaults).
  function sourceBudget() {
    const source = pageState.source;
    const daily = pageState.daily;
    if (source && source.source === 'daily' && daily && daily.snapshot) {
      const caps = daily.snapshot.budget;
      return { within_max: caps.within_max, near_max: caps.near_max };
    }
    return core.budgetFor(pageState.weekly && pageState.weekly.history);
  }

  function renderWiredShell(doc) {
    const source = pageState.source;
    const offers = selectLocalOffers(source.offers, pageState.budget);
    ui.setDuelPriceContext({ offers, budget: pageState.budget });
    ui.renderDuelCards(doc);
    renderDailyStatus(doc, pageState.daily);
    renderPriceSlot(doc, source, weeklyError());
    renderOffers(doc, { ...source, offers }, pageState.budget);
    return true;
  }

  async function refresh(doc, dateString) {
    const token = ++pageState.token;
    // The adapter owns the dated path and its validity answer.
    const date = typeof dateString === 'string' && prices.dailySnapshotPath(dateString)
      ? dateString : null;
    pageState.daily = date
      ? { status: 'loading', date }
      : {
        status: 'invalid',
        date: typeof dateString === 'string' ? dateString : '',
        reason: 'bad_date',
        path: null,
      };
    renderDailyStatus(doc, pageState.daily);
    if (!pageState.weeklyPromise) {
      pageState.weeklyPromise = prices.loadWeekly().then((result) => {
        pageState.weekly = result;
        return result;
      });
    }
    await pageState.weeklyPromise;
    if (token !== pageState.token) return false; // a newer date won the race
    // First render: the weekly capture is known, and a dated load that is
    // still in flight (or hanging) never blocks the source already on disk.
    pageState.source = prices.resolvePriceSource(pageState.weekly, pageState.daily);
    pageState.budget = sourceBudget();
    renderWiredShell(doc);
    if (!date) return true; // invalid date: nothing to ask for
    const daily = await prices.loadDailySnapshot(date);
    if (token !== pageState.token) return false; // a newer date won the race
    pageState.daily = daily;
    pageState.source = prices.resolvePriceSource(pageState.weekly, daily);
    pageState.budget = sourceBudget();
    return renderWiredShell(doc);
  }

  // Mounts the T7 wiring only; returns false outside the browser or when the
  // markup is not present, so the legacy page never depends on this module.
  function mountDuelPage(doc) {
    if (!doc || typeof doc.getElementById !== 'function' ||
        typeof doc.createElement !== 'function') return false;
    if (!doc.getElementById('duel-comparison')) return false;
    const input = doc.getElementById('duel-date');
    if (input && !input.value) input.value = prices.localDayString(new Date());
    if (input && !input.dataset.duelWired) {
      input.dataset.duelWired = 'true';
      input.addEventListener('change', () => { refresh(doc, input.value); });
    }
    refresh(doc, input ? input.value : prices.localDayString(new Date()));
    return true;
  }

  if (typeof document !== 'undefined' && document.getElementById) mountDuelPage(document);

  return {
    formatTimestamp,
    sourceLabel,
    safeOfferUrl,
    selectLocalOffers,
    dailyStatusText,
    priceSlotText,
    offersStateText,
    renderDailyStatus,
    renderPriceSlot,
    renderOffers,
    refresh,
    mountDuelPage,
  };
});
