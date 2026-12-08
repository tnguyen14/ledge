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

/**
 * Load older history in the background, one year at a time, going back from
 * `loadedFrom` (the start of what's already loaded), waiting for the browser
 * to be idle before each year (unless searching).
 * Calls `onProgress` with a one-line summary of size and timing.
 */
export async function loadHistory(loadedFrom, onProgress) {
  if (started) {
    return;
  }
  started = true;
  const startedAt = performance.now();
  let requestMs = 0;
  let end = loadedFrom;
  let emptyStreak = 0;

  const report = (done) => {
    const all = Object.values(store.getState().transactions);
    const kb = Math.round(new Blob([JSON.stringify(all)]).size / 1024);
    const oldest = all.reduce(
      (min, tx) => (!min || tx.date < min ? tx.date : min),
      ''
    );
    const seconds = Math.round((performance.now() - startedAt) / 1000);
    onProgress(
      `History: ${all.length} transactions back to ${oldest.slice(
        0,
        10
      )}, ${kb} KB, ` +
        (done
          ? `loaded in ${seconds}s (${Math.round(
              requestMs / 1000
            )}s of requests)`
          : 'loading...')
    );
  };

  report(false);
  while (emptyStreak < STOP_AFTER_EMPTY_YEARS) {
    if (!store.getState().app.isSearch) {
      await waitForIdle();
    }
    const start = end.minus({ years: 1 });
    const requestStart = performance.now();
    const transactions = await getTransactions(start, end);
    requestMs += performance.now() - requestStart;
    store.dispatch(historyYearLoaded(transactions));
    emptyStreak = transactions.length ? 0 : emptyStreak + 1;
    end = start;
    report(false);
  }
  report(true);
}
