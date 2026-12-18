import { useEffect, useState } from 'react';

import { getLocalMonth, getLocalToday } from './calendar.js';
import {
  addCategory,
  addTransaction,
  createBudget,
  deleteBudgetHistory,
  deleteCategory,
  deleteTransaction,
  deriveWorkspace,
  renameCategory,
  stopBudget,
  updateBudget,
  updatePreferences,
  updateTransaction,
} from './domain.js';
import { createWorkspaceStorage, STORAGE_STATUSES } from './storage.js';
import { WorkspaceContext } from './workspace-context.js';

function buildInitialState(adapter) {
  const readResult = adapter.read();

  return {
    ...readResult,
    today: getLocalToday(),
    currentMonth: getLocalMonth(),
  };
}

function assertRevision(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} revision is required before saving.`);
  }
}

function assertExpectedCategory(workspace, categoryId, expectedRevision) {
  assertRevision(expectedRevision, 'Category');

  const category = workspace.categories.find((item) => item.id === categoryId);

  if (!category) {
    throw new Error('Category no longer exists. Reload and review.');
  }

  if (category.revision !== expectedRevision) {
    throw new Error('Category changed in another tab. Reload and review.');
  }
}

function assertCurrentBudgetMonth(month, expectedMonth) {
  const currentMonth = getLocalMonth();

  if (expectedMonth && expectedMonth !== currentMonth) {
    throw new Error('Budget month changed. Reload and review the current period.');
  }

  if (month !== currentMonth) {
    throw new Error('Historical budget months are read-only.');
  }
}

export function WorkspaceProvider({ children, storageAdapter }) {
  const [adapter] = useState(() => storageAdapter ?? createWorkspaceStorage());
  const [state, setState] = useState(() => buildInitialState(adapter));

  useEffect(() => {
    const refreshDates = () => {
      setState((current) => ({
        ...current,
        today: getLocalToday(),
        currentMonth: getLocalMonth(),
      }));
    };
    const readLatest = () => {
      setState({
        ...adapter.read(),
        today: getLocalToday(),
        currentMonth: getLocalMonth(),
      });
    };
    const unsubscribe = adapter.subscribe(readLatest);

    window.addEventListener('focus', readLatest);
    document.addEventListener('visibilitychange', readLatest);

    const timerId = window.setInterval(refreshDates, 60 * 1000);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', readLatest);
      document.removeEventListener('visibilitychange', readLatest);
      window.clearInterval(timerId);
    };
  }, [adapter]);

  const commit = async (command, options = {}) => {
    const result = await adapter.mutate(command, options);

    if (result.status === STORAGE_STATUSES.READY) {
      setState({
        ...result,
        today: getLocalToday(),
        currentMonth: getLocalMonth(),
      });
    }

    return result;
  };

  const reset = async (options) => {
    const result = await adapter.reset(options);

    setState({
      ...result,
      today: getLocalToday(),
      currentMonth: getLocalMonth(),
    });

    return result;
  };
  const addTransactionCommand = (input, options = {}) => commit((latest) => {
    assertExpectedCategory(latest, input.categoryId, options.expectedCategoryRevision);

    return addTransaction(latest, input);
  }, options);
  const updateTransactionCommand = (
    transactionId,
    expectedRevision,
    patch,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Transaction');

    return commit((latest) => {
      if (options.expectedCategoryRevision) {
        assertExpectedCategory(latest, patch.categoryId, options.expectedCategoryRevision);
      }

      return updateTransaction(latest, transactionId, expectedRevision, patch);
    }, options);
  };
  const deleteTransactionCommand = (
    transactionId,
    expectedRevision,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Transaction');

    return commit((latest) => (
      deleteTransaction(latest, transactionId, expectedRevision)
    ), options);
  };
  const addCategoryCommand = (input, options = {}) => commit((latest) => (
    addCategory(latest, input)
  ), options);
  const renameCategoryCommand = (
    categoryId,
    expectedRevision,
    name,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Category');

    return commit((latest) => (
      renameCategory(latest, categoryId, expectedRevision, name)
    ), options);
  };
  const deleteCategoryCommand = (
    categoryId,
    expectedRevision,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Category');

    return commit((latest) => (
      deleteCategory(latest, categoryId, expectedRevision)
    ), options);
  };
  const createBudgetCommand = (input, options = {}) => commit((latest) => {
    assertCurrentBudgetMonth(input.month, options.expectedMonth);
    assertExpectedCategory(latest, input.categoryId, options.expectedCategoryRevision);

    return createBudget(latest, input);
  }, options);
  const updateBudgetCommand = (
    categoryId,
    expectedRevision,
    change,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Budget');

    return commit((latest) => {
      assertCurrentBudgetMonth(change.month, options.expectedMonth);

      return updateBudget(latest, categoryId, expectedRevision, change);
    }, options);
  };
  const stopBudgetCommand = (
    categoryId,
    expectedRevision,
    month,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Budget');

    return commit((latest) => {
      assertCurrentBudgetMonth(month, options.expectedMonth);

      return stopBudget(latest, categoryId, expectedRevision, month);
    }, options);
  };
  const deleteBudgetHistoryCommand = (
    categoryId,
    expectedRevision,
    options = {},
  ) => {
    assertRevision(expectedRevision, 'Budget');

    return commit((latest) => (
      deleteBudgetHistory(latest, categoryId, expectedRevision)
    ), options);
  };
  const updatePreferencesCommand = (expectedRevision, patch, options = {}) => {
    assertRevision(expectedRevision, 'Preferences');

    return commit((latest) => (
      updatePreferences(latest, expectedRevision, patch)
    ), options);
  };

  const selectors = state.workspace
    ? deriveWorkspace(state.workspace, state.currentMonth)
    : null;
  const value = {
    ...state,
    selectors,
    commands: {
      addTransaction: addTransactionCommand,
      updateTransaction: updateTransactionCommand,
      deleteTransaction: deleteTransactionCommand,
      addCategory: addCategoryCommand,
      renameCategory: renameCategoryCommand,
      deleteCategory: deleteCategoryCommand,
      createBudget: createBudgetCommand,
      deleteBudgetHistory: deleteBudgetHistoryCommand,
      updateBudget: updateBudgetCommand,
      stopBudget: stopBudgetCommand,
      updatePreferences: updatePreferencesCommand,
      reset,
    },
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
