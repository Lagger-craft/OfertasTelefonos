(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.S23PriceCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WITHIN_BUDGET_MAX = 340000;
  const NEAR_BUDGET_MAX = 370000;
  const MODELS = ['s23', 's23_fe', 's23_plus', 's24_fe'];
  // Manufacturer support pledges (S1): full months of security updates left
  // per tracked model, per Samsung's published support windows.
  const MODEL_UPDATE_SUPPORT = {
    s23: { security_until: '2028-02', support_pledge: '4 OS + 5 años de seguridad (feb 2023)' },
    s23_plus: { security_until: '2028-02', support_pledge: '4 OS + 5 años de seguridad (feb 2023)' },
    s23_fe: { security_until: '2028-02', support_pledge: '4 OS + 5 años de seguridad (feb 2023)' },
    s24_fe: { security_until: '2031-09', support_pledge: '7 años de OS y seguridad (sep 2024)' },
  };
  // Per-model spec sheet for the side-by-side comparison section (S5). Battery
  // and chips follow the same regional reality the processor section explains:
  // security_until mirrors MODEL_UPDATE_SUPPORT so the windows never drift apart.
  const MODEL_SPECS = {
    s23: {
      chip_label: 'Snapdragon 8 Gen 2 for Galaxy',
      chip_variants: [{ chip: 'Snapdragon 8 Gen 2 for Galaxy', region: 'todas las regiones' }],
      battery_mah: 3900,
      security_until: '2028-02',
    },
    s23_plus: {
      chip_label: 'Snapdragon 8 Gen 2 for Galaxy',
      chip_variants: [{ chip: 'Snapdragon 8 Gen 2 for Galaxy', region: 'todas las regiones' }],
      battery_mah: 4700,
      security_until: '2028-02',
    },
    s23_fe: {
      chip_label: 'Exynos 2200 (Chile) · Snapdragon 8 Gen 1 (EE. UU.)',
      chip_variants: [
        { chip: 'Exynos 2200', region: 'Chile / global' },
        { chip: 'Snapdragon 8 Gen 1', region: 'EE. UU. / importado' },
      ],
      battery_mah: 4500,
      security_until: '2028-02',
    },
    s24_fe: {
      chip_label: 'Exynos 2400e',
      chip_variants: [{ chip: 'Exynos 2400e', region: 'todas las regiones' }],
      battery_mah: 4700,
      security_until: '2031-09',
    },
  };
  // Selectable comparison catalog (T2/T4/S1-S3): the tracked models plus the
  // base Motorola Edge generations the user selected (Edge 40, 50 and 60 —
  // no Pro/Fusion/Neo/Ultra variant may be listed without source support).
  // The tracked models reuse
  // MODEL_SPECS so the windows never drift. The Edge 40 values follow
  // Motorola's published spec sheet (Dimensity 8020, 4400 mAh, 6.55" pOLED
  // 144 Hz, 68 W; announced March 2023) — cross-checked against vendor and
  // spec-site listings for "motorola edge 40 specifications" (GSMArena,
  // PhoneArena, GSMchoice). Motorola does not publish a dated security
  // window for the Chilean Edge 40, so security_until stays null and the
  // table renders "Sin dato". Edge 50 and Edge 60 have no verified spec
  // sheet yet (T2 is blocked), so their chip_variants stay empty and
  // battery/security stay null: the table renders the honest "Sin dato"
  // state instead of an invented specification, and no benchmark value
  // lives in the catalog at all (see comparison-data.js benchmarkEvidence).
  // `tracked` marks the models whose best price the current page pipeline
  // (MODELS) renders: tracked:false shows the no-price-tracking message
  // instead of a fabricated offer. The collector does search the base Edge
  // generations (scripts/update_prices.py TRACKED_MODELS); wiring those
  // collected offers into the table belongs to T5.
  const COMPARISON_DEFAULT = ['s23_fe', 's23', 's23_plus', 's24_fe'];
  const COMPARISON_CATALOG = [
    ...COMPARISON_DEFAULT.map((id) => ({
      id,
      label: {
        s23: 'Galaxy S23',
        s23_plus: 'Galaxy S23+',
        s23_fe: 'Galaxy S23 FE',
        s24_fe: 'Galaxy S24 FE',
      }[id],
      chip_variants: MODEL_SPECS[id].chip_variants,
      battery_mah: MODEL_SPECS[id].battery_mah,
      security_until: MODEL_SPECS[id].security_until,
      tracked: true,
    })),
    {
      id: 'motorola_edge_40',
      label: 'Motorola Edge 40',
      chip_variants: [{ chip: 'Dimensity 8020', region: 'todas las regiones' }],
      battery_mah: 4400,
      security_until: null,
      tracked: false,
    },
    {
      // No source-backed spec verified yet (T2 blocked): empty chips and
      // null battery/security are the honest "no data" state, never a guess.
      id: 'motorola_edge_50',
      label: 'Motorola Edge 50',
      chip_variants: [],
      battery_mah: null,
      security_until: null,
      tracked: false,
    },
    {
      id: 'motorola_edge_60',
      label: 'Motorola Edge 60',
      chip_variants: [],
      battery_mah: null,
      security_until: null,
      tracked: false,
    },
  ];

  // Resolves checked catalog ids to render order: unknown ids are dropped,
  // duplicates ignored, order follows the catalog. null/undefined falls
  // back to the default selection; an explicit empty array stays empty.
  function comparisonSelection(selectedIds) {
    if (!Array.isArray(selectedIds)) return [...COMPARISON_DEFAULT];
    const chosen = new Set(selectedIds);
    return COMPARISON_CATALOG
      .map((entry) => entry.id)
      .filter((id) => chosen.has(id));
  }

  const HISTOGRAM_BINS = [
    { min: 0, max: 250000, label: 'Hasta $250k' },
    { min: 250001, max: 280000, label: '$250k–$280k' },
    { min: 280001, max: 310000, label: '$280k–$310k' },
    { min: 310001, max: 340000, label: '$310k–$340k' },
    { min: 340001, max: 370000, label: '$340k–$370k' },
  ];

  // Reads buyer-configured caps from the history file (S4). Falls back to the
  // project defaults when absent or invalid.
  function budgetFor(history) {
    const raw = history && history.budget;
    const within = raw && raw.within_max;
    const near = raw && raw.near_max;
    if (Number.isSafeInteger(within) && within > 0 &&
        Number.isSafeInteger(near) && near > within) {
      return { within_max: within, near_max: near };
    }
    return { within_max: WITHIN_BUDGET_MAX, near_max: NEAR_BUDGET_MAX };
  }

  function priceBand(price, withinMax, nearMax) {
    if (!Number.isSafeInteger(price) || price <= 0) return 'excluded';
    const within = withinMax ?? WITHIN_BUDGET_MAX;
    const near = nearMax ?? NEAR_BUDGET_MAX;
    if (price <= within) return 'within_budget';
    if (price <= near) return 'near_budget';
    return 'excluded';
  }

  function validSnapshots(history) {
    const snapshots = history && history.snapshots;
    if (!snapshots || typeof snapshots !== 'object' || Array.isArray(snapshots)) return [];
    return Object.entries(snapshots)
      .filter(([, snapshot]) => snapshot && Array.isArray(snapshot.offers))
      .sort(([weekA], [weekB]) => weekA.localeCompare(weekB));
  }

  function latestSnapshot(history) {
    const snapshots = validSnapshots(history);
    if (!snapshots.length) return null;
    const [week, snapshot] = snapshots[snapshots.length - 1];
    return { week, ...snapshot };
  }

  function isTrackableOffer(offer, budget) {
    const caps = budget || { within_max: WITHIN_BUDGET_MAX, near_max: NEAR_BUDGET_MAX };
    return offer && MODELS.includes(offer.model) &&
      priceBand(offer.price, caps.within_max, caps.near_max) !== 'excluded' &&
      offer.available !== false;
  }

  function currentOffers(history) {
    const snapshot = latestSnapshot(history);
    if (!snapshot) return [];
    const budget = budgetFor(history);
    return snapshot.offers.filter((offer) => isTrackableOffer(offer, budget))
      .map((offer) => ({
        ...offer,
        band: priceBand(offer.price, budget.within_max, budget.near_max),
      }))
      .sort((a, b) => MODELS.indexOf(a.model) - MODELS.indexOf(b.model) ||
        a.price - b.price || String(a.title || '').localeCompare(String(b.title || '')));
  }

  function histogramBins(budget) {
    // With the project default caps the classic curated bins are used; user
    // caps get evenly chunked bins so the chart stays truthful.
    if (budget && (budget.within_max !== WITHIN_BUDGET_MAX ||
                   budget.near_max !== NEAR_BUDGET_MAX)) {
      const near = budget.near_max;
      const step = Math.round(near / 5 / 10000) * 10000 || 1;
      const edges = [0];
      for (let value = step; value < near; value += step) edges.push(value);
      edges.push(near);
      return edges.slice(0, -1).map((edge, index) => ({
        min: edge + (index === 0 ? 0 : 1),
        max: edges[index + 1],
        label: index === 0
          ? `Hasta $${Math.round(edges[index + 1] / 1000)}k`
          : `$${Math.round((edge + (index === 0 ? 0 : 1)) / 1000)}k–$${Math.round(edges[index + 1] / 1000)}k`,
      }));
    }
    return HISTOGRAM_BINS;
  }

  function buildPriceHistogram(offers, budget) {
    return histogramBins(budget).map((bin) => ({
      ...bin,
      count: (Array.isArray(offers) ? offers : []).filter((offer) =>
        isTrackableOffer(offer, budget) && offer.price >= bin.min &&
        offer.price <= bin.max).length,
    }));
  }

  function buildPriceTrend(history) {
    const snapshots = validSnapshots(history);
    const budget = budgetFor(history);
    const series = Object.fromEntries(MODELS.map((model) => [model, []]));
    const weeks = [];
    for (const [week, snapshot] of snapshots) {
      weeks.push(week);
      for (const model of MODELS) {
        const prices = snapshot.offers.filter((offer) =>
          isTrackableOffer(offer, budget) && offer.model === model)
          .map((offer) => offer.price);
        series[model].push(prices.length ? Math.min(...prices) : null);
      }
    }
    return { weeks, series };
  }

  function processorFor(offer) {
    if (offer && typeof offer.processor === 'string' &&
        offer.processor !== 'unknown' && offer.processor.trim()) return offer.processor;
    if (!offer) return 'Por confirmar: revisa el código de modelo';
    if (offer.model === 's23' || offer.model === 's23_plus') {
      return 'Snapdragon 8 Gen 2 for Galaxy';
    }
    if (offer.model === 's24_fe') return 'Exynos 2400e';
    const code = String(offer.model_code || '').toUpperCase();
    if (code.startsWith('SM-S711B')) return 'Exynos 2200';
    if (code.startsWith('SM-S711U')) return 'Snapdragon 8 Gen 1';
    return 'Por confirmar: revisa el código de modelo';
  }

  function cheapestOffer(offers, model, budget) {
    return (Array.isArray(offers) ? offers : [])
      .filter((offer) => isTrackableOffer(offer, budget) && offer.model === model)
      .reduce((best, offer) => !best || offer.price < best.price ? offer : best, null);
  }

  function compareModelPrices(offers) {
    const cheapestFor = Object.fromEntries(
      MODELS.map((model) => [model, cheapestOffer(offers, model)]));
    return {
      ...cheapestFor,
      s23Premium: cheapestFor.s23 && cheapestFor.s23_fe
        ? cheapestFor.s23.price - cheapestFor.s23_fe.price
        : null,
    };
  }

  function formatCLP(value) {
    if (!Number.isSafeInteger(value)) return '—';
    return new Intl.NumberFormat('es-CL', {
      style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
    }).format(value);
  }

  function updateMonthsLeft(model, now) {
    // Whole calendar months from `now` (default: the current month) until the
    // manufacturer security window ends; always >= 0, null for unknown models.
    const meta = model && MODEL_UPDATE_SUPPORT[model];
    if (!meta) return null;
    const [year, month] = meta.security_until.split('-').map(Number);
    const reference = now instanceof Date && !Number.isNaN(now.getTime())
      ? now : new Date();
    const elapsed =(reference.getFullYear() * 12 + reference.getMonth());
    const remainingMax = year * 12 + (month - 1);
    return Math.max(0, remainingMax - elapsed);
  }

  // Whether the page can trigger a live collection (T1/S4/S5). Only the
  // loopback server exposes POST /api/run-search; GitHub Pages serves the
  // committed snapshot without live search, and file:// cannot fetch at all,
  // so both report the limitation and how to refresh the snapshot instead.
  function liveSearchAvailability(locationLike) {
    const location = locationLike || {};
    const protocol = typeof location.protocol === 'string' ? location.protocol : '';
    const hostname = typeof location.hostname === 'string'
      ? location.hostname.trim().toLowerCase() : '';
    const loopback = hostname === 'localhost' || hostname === '127.0.0.1' ||
      hostname === '::1' || hostname === '[::1]';
    if (loopback && (protocol === 'http:' || protocol === 'https:')) {
      return {
        mode: 'local',
        available: true,
        message: 'Búsqueda en vivo disponible: el servidor local ejecuta el recolector.',
      };
    }
    if (protocol === 'file:') {
      return {
        mode: 'file',
        available: false,
        message: 'Abri la web con ./start-website.sh: el buscador de la página sólo funciona servida en local (http://localhost:8000).',
      };
    }
    return {
      mode: 'static',
      available: false,
      message: 'Sin búsqueda en vivo en esta versión estática (por ejemplo, GitHub Pages): la página sólo lee el snapshot data/price-history.json del repositorio. Actualizalo en local (./start-website.sh con BUSCAR AHORA o scripts/update_prices.py con el timer diario) y publicá el archivo actualizado.',
    };
  }

  return {
    WITHIN_BUDGET_MAX,
    NEAR_BUDGET_MAX,
    priceBand,
    latestSnapshot,
    currentOffers,
    buildPriceHistogram,
    buildPriceTrend,
    processorFor,
    compareModelPrices,
    formatCLP,
    budgetFor,
    MODEL_UPDATE_SUPPORT,
    MODEL_SPECS,
    COMPARISON_CATALOG,
    COMPARISON_DEFAULT,
    comparisonSelection,
    updateMonthsLeft,
    liveSearchAvailability,
  };
});
