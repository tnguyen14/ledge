import store from '../store.js';
import { getTransactionsWithMetrics } from './api.js';
import { historyChunkLoaded } from '../slices/transactions.js';
import {
  historyLoadStarted,
  historyLoadFinished,
  historyLoadFailed
} from '../slices/app.js';

// stop once this many years in a row come back empty
const STOP_AFTER_EMPTY_YEARS = 2;
// never go back further than this, as a safety net
const EARLIEST_YEAR = 2000;
// longest we wait for the browser to be idle before loading the next chunk
const IDLE_TIMEOUT_MS = 2000;

function waitForIdle() {
  return new Promise((resolve) => {
    if (window.requestIdleCallback) {
      requestIdleCallback(resolve, { timeout: IDLE_TIMEOUT_MS });
    } else {
      setTimeout(resolve, 200);
    }
  });
}

function waitForVisible() {
  if (!document.hidden) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const onChange = () => {
      if (!document.hidden) {
        document.removeEventListener('visibilitychange', onChange);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', onChange);
  });
}

export function formatBytes(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/**
 * Load older transaction history in the background, one year at a time,
 * going back from `loadedFrom` (the start of what's already loaded).
 * Waits for the browser to be idle between chunks, pauses while the tab is
 * hidden, and skips the idle wait while the user is searching.
 * Logs size and timing metrics to the console and exposes them on
 * `window.ledgeHistory`.
 */
export async function loadHistory(loadedFrom) {
  const { history } = store.getState().app;
  if (history.status == 'loading' || history.status == 'done') {
    return;
  }
  const startedAt = Date.now();
  store.dispatch(
    historyLoadStarted({ loadedFrom: loadedFrom.toISO(), startedAt })
  );
  const chunks = [];
  window.ledgeHistory = { chunks };

  let end = loadedFrom;
  let emptyStreak = 0;
  try {
    while (emptyStreak < STOP_AFTER_EMPTY_YEARS && end.year > EARLIEST_YEAR) {
      await waitForVisible();
      if (!store.getState().app.isSearch) {
        await waitForIdle();
      }
      const start = end.minus({ years: 1 });
      const { transactions, count, bytes, ms } =
        await getTransactionsWithMetrics(start, end);
      store.dispatch(
        historyChunkLoaded({
          transactions,
          from: start.toISO(),
          count,
          bytes,
          ms
        })
      );
      const chunk = {
        from: start.toISODate(),
        to: end.toISODate(),
        count,
        size: formatBytes(bytes),
        bytes,
        bytesPerItem: count ? Math.round(bytes / count) : 0,
        ms
      };
      chunks.push(chunk);
      console.log(
        `[history] ${chunk.from} to ${chunk.to}: ${count} transactions, ${chunk.size}, ${ms}ms`
      );
      emptyStreak = count ? 0 : emptyStreak + 1;
      end = start;
    }
  } catch (e) {
    console.error('[history] failed to load history', e);
    store.dispatch(historyLoadFailed(e.message));
    return;
  }

  const finishedAt = Date.now();
  store.dispatch(historyLoadFinished({ finishedAt }));

  const state = store.getState();
  const totalInMemory = Object.keys(state.transactions).length;
  const summary = {
    olderHistory: {
      count: state.app.history.count,
      size: formatBytes(state.app.history.bytes),
      requestMs: state.app.history.ms
    },
    totalTransactionsInMemory: totalInMemory,
    // rough total, scaling the measured bytes/item to everything in memory
    estimatedTotalSize: state.app.history.count
      ? formatBytes(
          (state.app.history.bytes / state.app.history.count) * totalInMemory
        )
      : null,
    oldestTransaction: Object.values(state.transactions).reduce(
      (oldest, tx) => (!oldest || tx.date < oldest ? tx.date : oldest),
      null
    ),
    wallClockSeconds: Math.round((finishedAt - startedAt) / 1000),
    // Chrome only
    jsHeapUsed: performance.memory
      ? formatBytes(performance.memory.usedJSHeapSize)
      : 'n/a'
  };
  window.ledgeHistory.summary = summary;
  console.log('[history] done');
  console.table(chunks.map(({ bytes, ...rest }) => rest)); // eslint-disable-line no-unused-vars
  console.table(summary);
}
