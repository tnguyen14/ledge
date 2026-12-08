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

// load all transactions in the background, one year at a time going back
// from `end`, waiting for the browser to be idle before each year
// (unless searching). Stop at the first year with no transactions.
export const loadAllTransactions = createAsyncThunk(
  'transactions/loadAllTransactions',
  async ({ end }, { dispatch, getState }) => {
    let transactions;
    do {
      if (!getState().app.isSearch) {
        await waitForIdle();
      }
      const start = end.minus({ years: 1 });
      ({ transactions } = await dispatch(
        loadTransactions({ start, end })
      ).unwrap());
      end = start;
    } while (transactions.length);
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
