import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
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

// load older transactions in the background, one year at a time going back
// from `end`, waiting for the browser to be idle before each year
// (unless searching). Stop after 2 years in a row with no transactions.
export const loadOlderTransactions = createAsyncThunk(
  'transactions/loadOlderTransactions',
  async ({ end }, { dispatch, getState }) => {
    // number of years in a row that had no transactions.
    // when it reaches 2, assume we've gone past the first transaction
    let consecutiveEmptyYears = 0;
    while (consecutiveEmptyYears < 2) {
      if (!getState().app.isSearch) {
        await waitForIdle();
      }
      const start = end.minus({ years: 1 });
      // unwrap() gives the thunk's return value directly,
      // and throws if the request failed, which stops the loop
      const { transactions } = await dispatch(
        loadTransactions({ start, end, background: true })
      ).unwrap();
      consecutiveEmptyYears = transactions.length
        ? 0
        : consecutiveEmptyYears + 1;
      end = start;
    }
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
