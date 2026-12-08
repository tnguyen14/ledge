import React from 'react';
import { useSelector } from 'react-redux';
import { formatBytes } from '../../util/history.js';

// shows progress and metrics of loading older history in the background
function HistoryStatus() {
  const history = useSelector((state) => state.app.history);
  const totalCount = useSelector(
    (state) => Object.keys(state.transactions).length
  );
  if (history.status == 'idle') {
    return null;
  }
  const loadedFrom = history.loadedFrom && history.loadedFrom.slice(0, 10);
  const metrics = `${totalCount.toLocaleString()} transactions in memory · older history: ${history.count.toLocaleString()} transactions, ${formatBytes(
    history.bytes
  )}, ${(history.ms / 1000).toFixed(1)}s of requests`;
  let text;
  switch (history.status) {
    case 'loading':
      text = `Loading history in the background, back to ${loadedFrom} so far · ${metrics}`;
      break;
    case 'done': {
      const seconds = Math.round(
        (history.finishedAt - history.startedAt) / 1000
      );
      text = `Full history loaded back to ${loadedFrom} in ${seconds}s · ${metrics}`;
      break;
    }
    case 'error':
      text = `Stopped loading history at ${loadedFrom}: ${history.error}`;
      break;
  }
  return <div className="history-status">{text}</div>;
}

export default HistoryStatus;
