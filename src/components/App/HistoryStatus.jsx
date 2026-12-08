import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';

// temporary: show how much history is loaded, to gauge its size
function HistoryStatus({ seconds }) {
  const transactions = useSelector((state) => state.transactions);
  const { count, oldest, kb } = useMemo(() => {
    const all = Object.values(transactions);
    return {
      count: all.length,
      oldest: all.reduce(
        (min, tx) => (!min || tx.date < min ? tx.date : min),
        ''
      ),
      kb: Math.round(new Blob([JSON.stringify(all)]).size / 1024)
    };
  }, [transactions]);
  return (
    <div className="history-status">
      History: {count} transactions back to {oldest.slice(0, 10)}, {kb} KB,{' '}
      {seconds === undefined ? 'loading...' : `loaded in ${seconds}s`}
    </div>
  );
}

export default HistoryStatus;
