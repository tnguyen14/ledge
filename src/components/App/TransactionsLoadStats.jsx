import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';

// temporary: show how many transactions are loaded, to gauge their size
function TransactionsLoadStats({ seconds }) {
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
    <div className="transactions-load-stats">
      Loaded {count} transactions back to {oldest.slice(0, 10)}, {kb} KB,{' '}
      {seconds === undefined ? 'loading...' : `loaded in ${seconds}s`}
    </div>
  );
}

export default TransactionsLoadStats;
