import store from '../store.js';
import { getTransactions } from './api.js';
import { historyYearLoaded } from '../slices/transactions.js';

// stop once this many years in a row come back empty
const STOP_AFTER_EMPTY_YEARS = 2;

let started = false;

function waitForIdle() {
  return new Promise((resolve) => {
    if (window.requestIdleCallback) {
      requestIdleCallback(resolve, { timeout: 2000 });
    } else {
      setTimeout(resolve, 200);
    }
  });
}

function kb(bytes) {
  return Math.round(bytes / 1024);
}

/**
 * Load older history in the background, one year at a time, going back from
 * `loadedFrom` (the start of what's already loaded), waiting for the browser
 * to be idle before each year (unless searching).
 * Logs size and timing per year and a summary to the console,
 * also available as `window.ledgeHistory`.
 */
export async function loadHistory(loadedFrom) {
  if (started) {
    return;
  }
  started = true;
  const startedAt = performance.now();
  const years = [];
  window.ledgeHistory = { years };

  let end = loadedFrom;
  let emptyStreak = 0;
  while (emptyStreak < STOP_AFTER_EMPTY_YEARS) {
    if (!store.getState().app.isSearch) {
      await waitForIdle();
    }
    const start = end.minus({ years: 1 });
    const requestStart = performance.now();
    const transactions = await getTransactions(start, end);
    const ms = Math.round(performance.now() - requestStart);
    store.dispatch(historyYearLoaded(transactions));
    // size of the transactions as held in memory (JSON),
    // slightly larger than the API payload
    const bytes = new Blob([JSON.stringify(transactions)]).size;
    years.push({
      from: start.toISODate(),
      to: end.toISODate(),
      count: transactions.length,
      kb: kb(bytes),
      bytesPerItem: transactions.length
        ? Math.round(bytes / transactions.length)
        : 0,
      ms
    });
    emptyStreak = transactions.length ? 0 : emptyStreak + 1;
    end = start;
  }

  const all = Object.values(store.getState().transactions);
  const summary = {
    transactions: all.length,
    kb: kb(new Blob([JSON.stringify(all)]).size),
    oldest: all.reduce(
      (oldest, tx) => (!oldest || tx.date < oldest ? tx.date : oldest),
      null
    ),
    backgroundSeconds: Math.round((performance.now() - startedAt) / 1000),
    requestSeconds: Math.round(years.reduce((sum, y) => sum + y.ms, 0) / 1000),
    // Chrome only
    jsHeapMb: performance.memory
      ? Math.round(performance.memory.usedJSHeapSize / 1024 / 1024)
      : 'n/a'
  };
  window.ledgeHistory.summary = summary;
  console.table(years);
  console.table(summary);
}
