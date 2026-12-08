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
    removeTransactionFailure: () => {},
    // a year of older history loaded in the background
    historyYearLoaded: (state, action) => {
      action.payload.forEach((transaction) => {
        if (!state[transaction.id]) {
          state[transaction.id] = transaction;
        }
      });
    }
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
  removeTransactionFailure,
  historyYearLoaded
} = transactions.actions;
export default transactions.reducer;
