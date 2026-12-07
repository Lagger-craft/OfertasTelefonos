(function (root, factory) {
  // T6 (S4/S6/S7/S9/S12): standalone weekly/daily price-source adapter.
  // It only reads the two repository JSON files the static site already
  // publishes: the weekly data/price-history.json and the selected day's
  // data/daily-snapshots/YYYY-MM-DD.json. Pages cannot list the dated
  // directory, so paths are built directly from the selected day — no
  // listing document is read or written. The adapter never writes data,
  // never touches a live retailer host and never carries benchmark values;
  // T7 wires this module into the comparison shell.
  const isNode = typeof module === 'object' && module.exports;
  const core = isNode ? require('./dashboard-core.js') : root && root.S23PriceCore;
  const data = isNode ? require('./comparison-data.js') : root && root.S23ComparisonData;
  const api = factory(core, data);
  if (isNode) module.exports = api;
  if (root) root.S23ComparisonPriceData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (core, data) {
  'use strict';

  if (!core) {
    throw new Error('comparison-price-data requires S23PriceCore (dashboard-core.js)');
  }
  if (!data) {
    throw new Error('comparison-price-data requires S23ComparisonData (comparison-data.js)');
  }

  const WEEKLY_PATH = 'data/price-history.json';
  const DAILY_DIR = 'data/daily-snapshots';
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  // The visitor's own calendar day, built from local components so a day
  // boundary near UTC never asks for a file the collector did not write.
  function localDayString(now) {
    const date = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  // Direct dated path for the selected day. An invalid date answers null
  // instead of guessing a file name.
  function dailySnapshotPath(dateString) {
    if (typeof dateString !== 'string' || !DATE_RE.test(dateString)) return null;
    return `${DAILY_DIR}/${dateString}.json`;
  }

  // Structural validity only: an offer counts when it already exists in the
  // loaded file with a model id and a positive integer price, and is not
  // reported unavailable. Band, catalog and link policy belong to the T4
  // comparison API and to T7 — this adapter never alters an offer.
  function selectValidOffers(offers) {
    return (Array.isArray(offers) ? offers : [])
      .filter((offer) => offer && typeof offer === 'object' && !Array.isArray(offer) &&
        typeof offer.model === 'string' && offer.model &&
        Number.isSafeInteger(offer.price) && offer.price > 0 &&
        offer.available !== false);
  }

  function defaultFetch(url, options) {
    if (typeof globalThis.fetch !== 'function') {
      return Promise.reject(new Error('fetch_unavailable'));
    }
    return globalThis.fetch(url, options);
  }

  function noWeekly(reason) {
    return {
      status: reason === 'not_found' ? 'absent' : ['malformed', 'invalid'].includes(reason)
        ? 'invalid' : 'error',
      reason,
      history: null,
      offers: [],
      week: null,
      collected_at: null,
    };
  }

  // Weekly capture: one read of the fixed repository file, schema passed
  // through untouched (S9). Every failure is an explicit state — absent
  // (no file published), invalid (unparseable or wrong shape) or error
  // (network/server) — never a silent empty result.
  async function loadWeekly(fetchImpl) {
    const doFetch = fetchImpl || defaultFetch;
    let response;
    try {
      response = await doFetch(WEEKLY_PATH, { cache: 'no-store' });
    } catch {
      return noWeekly('network');
    }
    if (!response) return noWeekly('network');
    if (response.status === 404) return noWeekly('not_found');
    if (!response.ok) return noWeekly(`HTTP ${response.status}`);
    let history;
    try {
      history = await response.json();
    } catch {
      return noWeekly('malformed');
    }
    if (!history || typeof history !== 'object' || Array.isArray(history) ||
        !history.snapshots || typeof history.snapshots !== 'object' ||
        Array.isArray(history.snapshots)) {
      return noWeekly('invalid');
    }
    // Reuse the T4/latest-snapshot selection: ISO-week order, only entries
    // whose offers are a real list, so a corrupt week never invents data.
    const latest = core.latestSnapshot(history);
    return {
      status: 'ok',
      reason: 'valid',
      history,
      week: latest ? latest.week : null,
      collected_at: (typeof history.last_collected_at === 'string' &&
        history.last_collected_at) ||
      (latest && typeof latest.collected_at === 'string' && latest.collected_at) ||
      null,
      offers: selectValidOffers(latest ? latest.offers : []),
    };
  }

  // Daily reference: the T4 readDailySnapshot validator owns the content
  // check, so absent/malformed/invalid keep its honest no-data vocabulary
  // instead of a second parser. States: ok, absent (no file for that day),
  // invalid (bad date or refused content) and error (network/server).
  async function loadDailySnapshot(dateString, fetchImpl) {
    const date = typeof dateString === 'string' ? dateString : '';
    const path = dailySnapshotPath(date);
    if (!path) {
      return { status: 'invalid', reason: 'bad_date', date, path: null, snapshot: null };
    }
    const doFetch = fetchImpl || defaultFetch;
    let response;
    try {
      response = await doFetch(path, { cache: 'no-store' });
    } catch {
      return { status: 'error', reason: 'network', date, path, snapshot: null };
    }
    if (!response) {
      return { status: 'error', reason: 'network', date, path, snapshot: null };
    }
    if (response.status === 404) {
      return { status: 'absent', reason: 'not_found', date, path, snapshot: null };
    }
    if (!response.ok) {
      return { status: 'error', reason: `HTTP ${response.status}`, date, path, snapshot: null };
    }
    let raw;
    try {
      raw = await response.text();
    } catch {
      return { status: 'error', reason: 'network', date, path, snapshot: null };
    }
    const result = data.readDailySnapshot(raw);
    if (result.status === 'ok') {
      return { status: 'ok', reason: 'valid', date, path, snapshot: result.snapshot };
    }
    if (result.reason === 'absent') {
      return { status: 'absent', reason: 'absent', date, path, snapshot: null };
    }
    return { status: 'invalid', reason: result.reason, date, path, snapshot: null };
  }

  // The daily file wins only when the T4 reader validated it end to end;
  // every other daily state falls back to the weekly capture, which stays
  // the default local-price source (S4). Offers only ever come from the
  // loaded files — nothing here fabricates a price or a benchmark value.
  function resolvePriceSource(weeklyResult, dailyResult) {
    const daily = dailyResult && typeof dailyResult === 'object' ? dailyResult : null;
    if (daily && daily.status === 'ok' && daily.snapshot) {
      const snapshot = daily.snapshot;
      return {
        source: 'daily',
        available: true,
        date: snapshot.date,
        week: snapshot.week,
        collected_at: snapshot.collected_at,
        offers: selectValidOffers(snapshot.offers),
        daily_status: 'ok',
      };
    }
    const weekly = weeklyResult && typeof weeklyResult === 'object' ? weeklyResult : null;
    const weeklyOk = !!weekly && weekly.status === 'ok';
    return {
      source: 'weekly',
      available: weeklyOk,
      date: null,
      week: weeklyOk ? weekly.week : null,
      collected_at: weeklyOk ? weekly.collected_at : null,
      offers: weeklyOk ? weekly.offers : [],
      daily_status: daily && daily.status ? daily.status : 'idle',
    };
  }

  return {
    WEEKLY_PATH,
    DAILY_DIR,
    localDayString,
    dailySnapshotPath,
    loadWeekly,
    loadDailySnapshot,
    resolvePriceSource,
  };
});
