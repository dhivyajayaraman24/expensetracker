import { getDateMonth, isValidMonth } from './calendar.js';
import {
  addMoney,
  assertSafeMoneyAmount,
  formatMoney,
  subtractMoney,
} from './money.js';
import {
  cloneWorkspace,
  createDefaultWorkspace,
  validateWorkspaceSnapshot,
} from './schema.js';

const ANALYTICS_MONTH_COUNT = 6;

export function getNextRevision(workspace) {
  if (!Number.isSafeInteger(workspace.revision)) {
    throw new Error('Workspace revision must be a safe integer.');
  }

  const nextRevision = workspace.revision + 1;

  if (!Number.isSafeInteger(nextRevision)) {
    throw new Error('Workspace revision would overflow safe integer bounds.');
  }

  return nextRevision;
}

export function getCategoryMap(workspace) {
  return new Map(workspace.categories.map((category) => [category.id, category]));
}

export function getCategoryLabels(workspace) {
  return Object.fromEntries(
    workspace.categories.map((category) => [category.id, category.name]),
  );
}

function hasPositiveBudgetHistory(budget) {
  return budget.changes.some((change) => change.limit !== null && change.limit > 0);
}

function assertSafeBudgetLimit(limit) {
  if (limit === null) {
    throw new Error('Budget limit must be a positive monthly amount.');
  }

  return assertSafeMoneyAmount(limit);
}

function assertBudgetMonth(month) {
  if (!isValidMonth(month)) {
    throw new Error('Budget month must be a valid YYYY-MM value.');
  }
}

function findBudget(latest, categoryId) {
  const index = latest.budgets.findIndex((budget) => (
    budget.categoryId === categoryId
  ));

  if (index === -1) {
    throw new Error('Budget no longer exists. Reload and review.');
  }

  return { budget: latest.budgets[index], index };
}

function assertBudgetRevision(budget, expectedRevision) {
  if (budget.revision !== expectedRevision) {
    throw new Error('Budget changed in another tab. Reload and review.');
  }
}

function getBudgetChangesBefore(budget, month) {
  return budget.changes.filter((change) => change.month < month);
}

function shiftMonth(month, offset) {
  if (!isValidMonth(month)) {
    throw new Error('Analytics month must be a valid YYYY-MM value.');
  }

  const year = Number.parseInt(month.slice(0, 4), 10);
  const monthIndex = Number.parseInt(month.slice(5, 7), 10) - 1;
  const shifted = new Date(Date.UTC(year, monthIndex + offset, 1));
  const shiftedYear = String(shifted.getUTCFullYear()).padStart(4, '0');
  const shiftedMonth = String(shifted.getUTCMonth() + 1).padStart(2, '0');

  return `${shiftedYear}-${shiftedMonth}`;
}

export function getAnalyticsMonthWindow(selectedMonth) {
  return Array.from({ length: ANALYTICS_MONTH_COUNT }, (_, index) => (
    shiftMonth(selectedMonth, index - (ANALYTICS_MONTH_COUNT - 1))
  ));
}

export function sortTransactionsNewestFirst(transactions) {
  return [...transactions].sort((left, right) => {
    const dateOrder = right.date.localeCompare(left.date);

    if (dateOrder !== 0) {
      return dateOrder;
    }

    return left.id.localeCompare(right.id);
  });
}

export function getExportTransactions(workspace) {
  const snapshot = validateWorkspaceSnapshot(workspace);
  const categoryLabels = getCategoryLabels(snapshot);

  return sortTransactionsNewestFirst(snapshot.transactions).map((transaction) => ({
    amount: formatMoney(transaction.amount),
    category: categoryLabels[transaction.categoryId] ?? 'Uncategorized',
    currency: snapshot.preferences.currency,
    date: transaction.date,
    description: transaction.description,
    type: transaction.type,
  }));
}

export function getTransactionLabel(transaction, categoryLabels) {
  const description = transaction.description.trim();

  if (description !== '') {
    return description;
  }

  return categoryLabels[transaction.categoryId] ?? 'Uncategorized';
}

export function filterTransactions(transactions, categoryLabels, filters = {}) {
  const query = (filters.query ?? '').trim().toLocaleLowerCase();
  const type = filters.type ?? '';
  const categoryId = filters.categoryId ?? '';
  const from = filters.from ?? '';
  const to = filters.to ?? '';

  if (from !== '' && to !== '' && from > to) {
    return {
      error: 'From date must be on or before To date.',
      transactions: [],
    };
  }

  return {
    error: '',
    transactions: transactions.filter((transaction) => {
      const categoryLabel = categoryLabels[transaction.categoryId] ?? '';
      const description = transaction.description ?? '';
      const matchesQuery = query === ''
        || description.toLocaleLowerCase().includes(query)
        || categoryLabel.toLocaleLowerCase().includes(query);
      const matchesType = type === '' || transaction.type === type;
      const matchesCategory = categoryId === '' || transaction.categoryId === categoryId;
      const matchesFrom = from === '' || transaction.date >= from;
      const matchesTo = to === '' || transaction.date <= to;

      return (
        matchesQuery
        && matchesType
        && matchesCategory
        && matchesFrom
        && matchesTo
      );
    }),
  };
}

export function groupTransactions(workspace) {
  return workspace.transactions.reduce((groups, transaction) => {
    const month = getDateMonth(transaction.date);
    const keys = [
      `date:${transaction.date}`,
      `month:${month}`,
      `type:${transaction.type}`,
      `category:${transaction.categoryId}`,
    ];

    keys.forEach((key) => {
      const current = groups[key] ?? [];
      groups[key] = [...current, transaction];
    });

    return groups;
  }, {});
}

function getAnalyticsReports(transactions, categoryLabels, selectedMonth) {
  const months = getAnalyticsMonthWindow(selectedMonth);
  const monthlyByMonth = Object.fromEntries(
    months.map((month) => [month, { expenses: 0, income: 0, month }]),
  );
  const spendingByCategory = {};

  transactions.forEach((transaction) => {
    const month = getDateMonth(transaction.date);
    const monthlyBucket = monthlyByMonth[month];

    if (monthlyBucket) {
      if (transaction.type === 'income') {
        monthlyBucket.income = addMoney(monthlyBucket.income, transaction.amount);
      } else {
        monthlyBucket.expenses = addMoney(monthlyBucket.expenses, transaction.amount);
      }
    }

    if (month === selectedMonth && transaction.type === 'expense') {
      spendingByCategory[transaction.categoryId] = addMoney(
        spendingByCategory[transaction.categoryId] ?? 0,
        transaction.amount,
      );
    }
  });

  const categoryRows = Object.entries(spendingByCategory)
    .map(([categoryId, amount]) => ({
      amount,
      categoryId,
      label: categoryLabels[categoryId] ?? 'Uncategorized',
    }))
    .sort((left, right) => {
      if (right.amount !== left.amount) {
        return right.amount - left.amount;
      }

      return left.label.localeCompare(right.label);
    });
  const topAmount = categoryRows[0]?.amount ?? 0;

  return {
    categoryRows,
    monthlySeries: months.map((month) => monthlyByMonth[month]),
    topCategories: categoryRows.filter((row) => row.amount === topAmount),
  };
}

export function deriveWorkspace(workspace, selectedMonth) {
  const snapshot = validateWorkspaceSnapshot(workspace);
  const transactions = sortTransactionsNewestFirst(snapshot.transactions);
  const categoryLabels = getCategoryLabels(snapshot);
  let balance = 0;
  let monthlyIncome = 0;
  let monthlyExpenses = 0;
  const spendingByCategory = {};

  transactions.forEach((transaction) => {
    if (transaction.type === 'income') {
      balance = addMoney(balance, transaction.amount);
    } else {
      balance = subtractMoney(balance, transaction.amount);
    }

    if (getDateMonth(transaction.date) === selectedMonth) {
      if (transaction.type === 'income') {
        monthlyIncome = addMoney(monthlyIncome, transaction.amount);
      } else {
        monthlyExpenses = addMoney(monthlyExpenses, transaction.amount);
        spendingByCategory[transaction.categoryId] = addMoney(
          spendingByCategory[transaction.categoryId] ?? 0,
          transaction.amount,
        );
      }
    }
  });

  return {
    workspace: snapshot,
    transactions,
    categoryLabels,
    groups: groupTransactions(snapshot),
    balance,
    monthlyIncome,
    monthlyExpenses,
    spendingByCategory,
    analytics: getAnalyticsReports(transactions, categoryLabels, selectedMonth),
    budgetMatches: getBudgetMatches(snapshot, selectedMonth),
  };
}

export function getBudgetMatches(workspace, selectedMonth) {
  return workspace.budgets.reduce((matches, budget) => {
    const activeChange = budget.changes
      .filter((change) => change.month <= selectedMonth)
      .at(-1);

    if (activeChange && activeChange.limit !== null) {
      matches[budget.categoryId] = {
        categoryId: budget.categoryId,
        limit: activeChange.limit,
        revision: budget.revision,
        effectiveMonth: activeChange.month,
      };
    }

    return matches;
  }, {});
}

export function getBudgetStatusLabel(spent, limit) {
  if (limit === null) {
    return 'Not active';
  }

  if (spent < limit) {
    return 'Below limit';
  }

  if (spent === limit) {
    return 'Limit reached';
  }

  return 'Exceeded';
}

export function addTransaction(workspace, input) {
  const latest = validateWorkspaceSnapshot(workspace);
  const categoriesById = getCategoryMap(latest);
  const category = categoriesById.get(input.categoryId);

  if (!category || category.type !== input.type) {
    throw new Error('Transaction category is missing or incompatible.');
  }

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    transactions: [
      ...latest.transactions,
      {
        id: input.id,
        revision,
        type: input.type,
        amount: input.amount,
        date: input.date,
        categoryId: input.categoryId,
        description: input.description ?? '',
      },
    ],
  };

  return validateWorkspaceSnapshot(candidate);
}

export function updateTransaction(workspace, transactionId, expectedRevision, patch) {
  const latest = validateWorkspaceSnapshot(workspace);
  const index = latest.transactions.findIndex((transaction) => (
    transaction.id === transactionId
  ));

  if (index === -1) {
    throw new Error('Transaction no longer exists. Reload and review.');
  }

  const existing = latest.transactions[index];

  if (existing.revision !== expectedRevision) {
    throw new Error('Transaction changed in another tab. Reload and review.');
  }

  const revision = getNextRevision(latest);
  const transactions = latest.transactions.map((transaction) => (
    transaction.id === transactionId
      ? { ...transaction, ...patch, id: transaction.id, revision }
      : transaction
  ));
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    transactions,
  };

  return validateWorkspaceSnapshot(candidate);
}

export function deleteTransaction(workspace, transactionId, expectedRevision) {
  const latest = validateWorkspaceSnapshot(workspace);
  const existing = latest.transactions.find((transaction) => (
    transaction.id === transactionId
  ));

  if (!existing) {
    throw new Error('Transaction no longer exists. Reload and review.');
  }

  if (existing.revision !== expectedRevision) {
    throw new Error('Transaction changed in another tab. Reload and review.');
  }

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    transactions: latest.transactions.filter((transaction) => (
      transaction.id !== transactionId
    )),
  };

  return validateWorkspaceSnapshot(candidate);
}

export function addCategory(workspace, input) {
  const latest = validateWorkspaceSnapshot(workspace);
  const name = String(input.name);

  if (name.trim() === '') {
    throw new Error('Category name is required.');
  }

  if (!['income', 'expense'].includes(input.type)) {
    throw new Error('Category type must be income or expense.');
  }

  if (latest.categories.some((category) => category.id === input.id)) {
    throw new Error('Category ID already exists.');
  }

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    categories: [
      ...latest.categories,
      {
        id: input.id,
        revision,
        name,
        type: input.type,
      },
    ],
  };

  return validateWorkspaceSnapshot(candidate);
}

export function renameCategory(workspace, categoryId, expectedRevision, name) {
  const latest = validateWorkspaceSnapshot(workspace);
  const trimmedName = name.trim();
  const existing = latest.categories.find((category) => category.id === categoryId);

  if (!existing) {
    throw new Error('Category no longer exists. Reload and review.');
  }

  if (existing.revision !== expectedRevision) {
    throw new Error('Category changed in another tab. Reload and review.');
  }

  if (trimmedName === '') {
    throw new Error('Category name is required.');
  }

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    categories: latest.categories.map((category) => (
      category.id === categoryId
        ? { ...category, revision, name: trimmedName, type: category.type }
        : category
    )),
  };

  return validateWorkspaceSnapshot(candidate);
}

export function deleteCategory(workspace, categoryId, expectedRevision) {
  const latest = validateWorkspaceSnapshot(workspace);
  const existing = latest.categories.find((category) => category.id === categoryId);

  if (!existing) {
    throw new Error('Category no longer exists. Reload and review.');
  }

  if (existing.revision !== expectedRevision) {
    throw new Error('Category changed in another tab. Reload and review.');
  }

  const transactionCount = latest.transactions.filter((transaction) => (
    transaction.categoryId === categoryId
  )).length;

  if (transactionCount > 0) {
    throw new Error(
      'Category is used by transactions. Reassign or remove those transactions before deleting it.',
    );
  }

  const budget = latest.budgets.find((item) => item.categoryId === categoryId);

  if (budget && hasPositiveBudgetHistory(budget)) {
    throw new Error(
      'Category has budget history. Remove retained positive limits before deleting it.',
    );
  }

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    categories: latest.categories.filter((category) => category.id !== categoryId),
    budgets: latest.budgets.filter((item) => item.categoryId !== categoryId),
  };

  return validateWorkspaceSnapshot(candidate);
}

export function createBudget(workspace, input) {
  const latest = validateWorkspaceSnapshot(workspace);
  const category = getCategoryMap(latest).get(input.categoryId);

  if (!category || category.type !== 'expense') {
    throw new Error('Budget must target an existing expense category.');
  }

  if (latest.budgets.some((budget) => budget.categoryId === input.categoryId)) {
    throw new Error('Budget already exists for this category.');
  }

  assertBudgetMonth(input.month);
  assertSafeBudgetLimit(input.limit);

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    budgets: [
      ...latest.budgets,
      {
        categoryId: input.categoryId,
        revision,
        changes: [{ month: input.month, limit: input.limit }],
      },
    ],
  };

  return validateWorkspaceSnapshot(candidate);
}

export function updateBudget(workspace, categoryId, expectedRevision, change) {
  const latest = validateWorkspaceSnapshot(workspace);
  const { budget: existing } = findBudget(latest, categoryId);

  assertBudgetRevision(existing, expectedRevision);
  assertBudgetMonth(change.month);
  assertSafeBudgetLimit(change.limit);

  const revision = getNextRevision(latest);
  const nextChanges = [
    ...getBudgetChangesBefore(existing, change.month),
    { month: change.month, limit: change.limit },
  ];

  const budgets = latest.budgets.map((budget) => (
    budget.categoryId === categoryId
      ? {
        ...budget,
        revision,
        changes: nextChanges,
      }
      : budget
  ));
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    budgets,
  };

  return validateWorkspaceSnapshot(candidate);
}

export function stopBudget(workspace, categoryId, expectedRevision, month) {
  const latest = validateWorkspaceSnapshot(workspace);
  const { budget: existing } = findBudget(latest, categoryId);

  assertBudgetRevision(existing, expectedRevision);
  assertBudgetMonth(month);

  const earlierChanges = getBudgetChangesBefore(existing, month);
  const hadEarlierLimit = earlierChanges.some((change) => change.limit !== null);
  const revision = getNextRevision(latest);
  const budgets = hadEarlierLimit
    ? latest.budgets.map((budget) => (
      budget.categoryId === categoryId
        ? {
          ...budget,
          revision,
          changes: [...earlierChanges, { month, limit: null }],
        }
        : budget
    ))
    : latest.budgets.filter((budget) => budget.categoryId !== categoryId);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    budgets,
  };

  return validateWorkspaceSnapshot(candidate);
}

export function deleteBudgetHistory(workspace, categoryId, expectedRevision) {
  const latest = validateWorkspaceSnapshot(workspace);
  const { budget: existing } = findBudget(latest, categoryId);

  assertBudgetRevision(existing, expectedRevision);

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    budgets: latest.budgets.filter((budget) => budget.categoryId !== categoryId),
  };

  return validateWorkspaceSnapshot(candidate);
}

export function updatePreferences(workspace, expectedRevision, patch) {
  const latest = validateWorkspaceSnapshot(workspace);

  if (latest.preferences.revision !== expectedRevision) {
    throw new Error('Preferences changed in another tab. Reload and review.');
  }

  const revision = getNextRevision(latest);
  const candidate = {
    ...cloneWorkspace(latest),
    revision,
    preferences: {
      ...latest.preferences,
      ...patch,
      revision,
    },
  };

  return validateWorkspaceSnapshot(candidate);
}

export { createDefaultWorkspace, validateWorkspaceSnapshot };
