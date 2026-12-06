(function (root, factory) {
  // Browser: dashboard-core.js is loaded first (same defer order), so the
  // catalog and its helpers come from the existing module — this file never
  // keeps a second copy of model data.
  const core = typeof module === 'object' && module.exports
    ? require('./dashboard-core.js')
    : root && root.S23PriceCore;
  const api = factory(core);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.S23ComparisonData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (core) {
  'use strict';

  if (!core) throw new Error('comparison-data requires S23PriceCore (dashboard-core.js)');

  // --- benchmark evidence (S3 / T2 blocked) --------------------------------
  // Every benchmark score must name the source it came from. Shipped
  // evidence stays empty until T2 verifies sources: no numeric score may be
  // asserted, so the page can only render the honest unverified/no-source
  // state. Each record: { model, scores: [{ metric, value, sources: [{ label, url? }] }] }.
  const BENCHMARK_EVIDENCE = [];

  function validateBenchmarkRecord(record) {
    const errors = [];
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      return { valid: false, errors: ['not_an_object'] };
    }
    if (typeof record.model !== 'string' || !record.model) {
      errors.push('missing_model');
    } else if (!core.COMPARISON_CATALOG.some((entry) => entry.id === record.model)) {
      errors.push('unknown_model');
    }
    if (!Array.isArray(record.scores)) {
      errors.push('scores_not_an_array');
      return { valid: false, errors };
    }
    if (!record.scores.length) {
      errors.push('scores_empty');
      return { valid: false, errors };
    }
    for (const score of record.scores) {
      if (!score || typeof score !== 'object' || Array.isArray(score) ||
          typeof score.metric !== 'string' || !score.metric.trim() ||
          typeof score.value !== 'number' || !Number.isFinite(score.value)) {
        errors.push('score_invalid');
        continue;
      }
      if (!Array.isArray(score.sources) || !score.sources.length) {
        errors.push('score_missing_sources');
        continue;
      }
      for (const source of score.sources) {
        if (!source || typeof source !== 'object' || Array.isArray(source) ||
            typeof source.label !== 'string' || !source.label.trim()) {
          errors.push('source_missing_label');
        }
      }
    }
    return { valid: errors.length === 0, errors };
  }

  function benchmarkEvidence(catalogId, records) {
    const entry = core.COMPARISON_CATALOG.find((model) => model.id === catalogId);
    if (!entry) {
      return {
        id: catalogId,
        label: null,
        status: 'unknown_model',
        scores: [],
        sources: [],
        message: 'Modelo fuera del catálogo: sin benchmarks que mostrar.',
      };
    }
    const pool = Array.isArray(records) ? records : BENCHMARK_EVIDENCE;
    // Only fully sourced, well-formed records count; anything else is
    // dropped rather than rendered as if it were verified evidence.
    const valid = pool.filter((record) =>
      record && record.model === catalogId && validateBenchmarkRecord(record).valid);
    if (!valid.length) {
      return {
        id: entry.id,
        label: entry.label,
        status: 'unverified',
        scores: [],
        sources: [],
        message: 'Sin benchmarks verificados todavía: ninguna fuente fue confirmada para este modelo.',
      };
    }
    const scores = valid.flatMap((record) => record.scores).map((score) => ({
      metric: score.metric,
      value: score.value,
      sources: score.sources.map((source) => ({
        label: source.label,
        url: typeof source.url === 'string' ? source.url : null,
      })),
    }));
    const sourceLabels = [...new Set(scores.flatMap((score) =>
      score.sources.map((source) => source.label)))];
    return {
      id: entry.id,
      label: entry.label,
      status: 'verified',
      scores,
      sources: sourceLabels,
      message: null,
    };
  }

  // --- daily snapshot reader (T3 shape, S6/S7) -----------------------------
  // Reads one data/daily-snapshots/YYYY-MM-DD.json payload. Absent or
  // malformed input is never an exception and never partial data: the reader
  // answers with a safe no-data result the page can render honestly. The
  // weekly price-history.json parsing contract in dashboard-core.js stays
  // untouched.
  const DAILY_SCHEMA_VERSION = 1;
  const DAILY_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const DAILY_WEEK_RE = /^\d{4}-W\d{2}$/;

  function noData(reason) {
    return { status: 'no_data', reason, snapshot: null };
  }

  function readDailySnapshot(raw) {
    if (raw === null || raw === undefined) return noData('absent');
    let data = raw;
    if (typeof raw === 'string') {
      try {
        data = JSON.parse(raw);
      } catch (error) {
        return noData('malformed');
      }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return noData('invalid');
    if (data.schema_version !== DAILY_SCHEMA_VERSION) return noData('invalid');
    if (typeof data.date !== 'string' || !DAILY_DATE_RE.test(data.date)) return noData('invalid');
    if (typeof data.collected_at !== 'string' || !data.collected_at) return noData('invalid');
    if (typeof data.week !== 'string' || !DAILY_WEEK_RE.test(data.week)) return noData('invalid');
    const budget = data.budget;
    if (!budget || typeof budget !== 'object' || Array.isArray(budget)) return noData('invalid');
    if (typeof budget.currency !== 'string' || !budget.currency) return noData('invalid');
    if (!Number.isSafeInteger(budget.within_max) || budget.within_max <= 0 ||
        !Number.isSafeInteger(budget.near_max) || budget.near_max <= budget.within_max) {
      return noData('invalid');
    }
    const sources = data.sources;
    if (!sources || typeof sources !== 'object' || Array.isArray(sources)) return noData('invalid');
    const offers = data.offers;
    if (!Array.isArray(offers)) return noData('invalid');
    const broken = offers.some((offer) =>
      !offer || typeof offer !== 'object' || Array.isArray(offer) ||
      typeof offer.model !== 'string' || !offer.model ||
      !Number.isSafeInteger(offer.price) || offer.price <= 0);
    if (broken) return noData('invalid');
    return {
      status: 'ok',
      reason: 'valid',
      snapshot: {
        schema_version: data.schema_version,
        date: data.date,
        collected_at: data.collected_at,
        week: data.week,
        budget: {
          currency: budget.currency,
          within_max: budget.within_max,
          near_max: budget.near_max,
        },
        sources,
        offers,
      },
    };
  }

  // --- comparison rows for the T5 page -------------------------------------
  // One row per selected catalog id, in catalog order, reusing
  // COMPARISON_CATALOG/comparisonSelection: local best price from the
  // collected offers that fit the buyer's bands, plus the honest benchmark
  // state (unverified while T2 stays blocked).
  function comparisonRows(selectedIds, offers, budget) {
    const list = Array.isArray(offers) ? offers : [];
    const caps = budget && typeof budget === 'object' &&
      Number.isSafeInteger(budget.within_max) && Number.isSafeInteger(budget.near_max) &&
      budget.near_max > budget.within_max ? budget : null;
    return core.comparisonSelection(selectedIds).map((id) => {
      const entry = core.COMPARISON_CATALOG.find((model) => model.id === id);
      const bestPrice = list
        .filter((offer) => offer && typeof offer === 'object' &&
          offer.model === id && offer.available !== false &&
          Number.isSafeInteger(offer.price) && offer.price > 0 &&
          core.priceBand(offer.price,
            caps ? caps.within_max : undefined,
            caps ? caps.near_max : undefined) !== 'excluded')
        .map((offer) => offer.price)
        .reduce((min, price) => (min === null || price < min ? price : min), null);
      return {
        id: entry.id,
        label: entry.label,
        chip_variants: entry.chip_variants,
        battery_mah: entry.battery_mah,
        security_until: entry.security_until,
        tracked: entry.tracked,
        best_price: bestPrice,
        benchmark: benchmarkEvidence(entry.id),
      };
    });
  }

  return {
    BENCHMARK_EVIDENCE,
    DAILY_SCHEMA_VERSION,
    validateBenchmarkRecord,
    benchmarkEvidence,
    readDailySnapshot,
    comparisonRows,
  };
});
