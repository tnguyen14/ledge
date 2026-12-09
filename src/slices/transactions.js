import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { DateTime } from 'https://esm.sh/luxon@3';
import { getTransactions } from '../util/api.js';

export const loadTransactions = createAsyncThunk(
  'transactions/loadTransactions',
  async ({ start, end }) => {
    const transactions = await getTransactions(start, end);
    return {
      start,
      end,
      transactions
    };
  }
);

function waitForIdle() {
  return new Promise((resolve) => {
    if (window.requestIdleCallback) {
      requestIdleCallback(resolve, { timeout: 2000 });
    } else {
      setTimeout(resolve, 200);
    }
  });
}

// load the past year first, then everything older in one request
// once the browser is idle
export const loadAllTransactions = createAsyncThunk(
  'transactions/loadAllTransactions',
  async ({ end }, { dispatch, getState }) => {
    const startedAt = performance.now();
    const start = end.minus({ years: 1 });
    await dispatch(loadTransactions({ start, end })).unwrap();
    await waitForIdle();
    await dispatch(
      loadTransactions({ start: DateTime.fromMillis(0), end: start })
    ).unwrap();
    const all = Object.values(getState().transactions);
    const stats = {
      count: all.length,
      oldest: all.reduce(
        (min, tx) => (!min || tx.date < min ? tx.date : min),
        ''
      ),
      seconds: Math.round((performance.now() - startedAt) / 1000)
    };
    console.log('Loaded all transactions', stats);
    return stats;
  }
);

const transactions = createSlice({
  name: 'transactions',
  initialState: {},
  reducers: {
    addTransactionSuccess: (state, action) => {
      state[action.payload.id] = action.payload;
    },
    addTransactionFailure: () => {},
    updateTransactionSuccess: (state, action) => {
      state[action.payload.id] = action.payload;
    },
    updateTransactionFailure: () => {},
    removingTransaction: () => {},
    removeTransactionSuccess: (state, action) => {
      delete state[action.payload];
    },
    removeTransactionFailure: () => {}
  },
  extraReducers: (builder) => {
    builder.addCase(loadTransactions.fulfilled, (state, action) => {
      if (!action.payload.transactions) {
        return;
      }
      action.payload.transactions.forEach((transaction) => {
        if (!state[transaction.id]) {
          state[transaction.id] = transaction;
        }
      });
    });
  }
});

export const {
  addTransactionSuccess,
  addTransactionFailure,
  updateTransactionSuccess,
  updateTransactionFailure,
  removingTransaction,
  removeTransactionSuccess,
  removeTransactionFailure
} = transactions.actions;
export default transactions.reducer;
