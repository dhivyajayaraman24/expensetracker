import { isValidDate, isValidMonth } from './calendar.js';
import { assertSafeMoneyAmount } from './money.js';

export const WORKSPACE_STORAGE_KEY = 'expenseflow.workspace.v1';
export const WORKSPACE_LOCK_NAME = 'expenseflow.workspace.v1';
export const SCHEMA_VERSION = 1;
export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP'];
export const THEMES = ['light', 'dark'];
export const TRANSACTION_TYPES = ['income', 'expense'];
export const CATEGORY_TYPES = ['income', 'expense'];

const STARTER_CATEGORIES = [
  { id: 'food', revision: 1, name: 'Food', type: 'expense' },
  { id: 'shopping', revision: 2, name: 'Shopping', type: 'expense' },
  { id: 'travel', revision: 3, name: 'Travel', type: 'expense' },
  { id: 'bills', revision: 4, name: 'Bills', type: 'expense' },
  { id: 'salary', revision: 5, name: 'Salary', type: 'income' },
];

export function createDefaultWorkspace(workspaceId = crypto.randomUUID()) {
  return {
    schemaVersion: SCHEMA_VERSION,
    workspaceId,
    revision: 6,
    transactions: [],
    categories: STARTER_CATEGORIES.map((category) => ({ ...category })),
    budgets: [],
    preferences: {
      revision: 6,
      currency: 'USD',
      theme: 'light',
    },
  };
}

export function cloneWorkspace(workspace) {
  return {
    schemaVersion: workspace.schemaVersion,
    workspaceId: workspace.workspaceId,
    revision: workspace.revision,
    transactions: workspace.transactions.map((transaction) => ({ ...transaction })),
    categories: workspace.categories.map((category) => ({ ...category })),
    budgets: workspace.budgets.map((budget) => ({
      categoryId: budget.categoryId,
      revision: budget.revision,
      changes: budget.changes.map((change) => ({ ...change })),
    })),
    preferences: { ...workspace.preferences },
  };
}

function assertPlainObject(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
}

function assertString(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${label} must be a non-empty string.`);
  }
}

function assertRevision(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive safe integer revision.`);
  }
}

function assertUniqueId(seen, id, label) {
  if (seen.has(id)) {
    throw new Error(`${label} IDs must be unique.`);
  }

  seen.add(id);
}

function normalizeCategory(category, seenIds) {
  assertPlainObject(category, 'Category');
  assertString(category.id, 'Category id');
  assertString(category.name, 'Category name');
  assertRevision(category.revision, 'Category revision');

  if (!CATEGORY_TYPES.includes(category.type)) {
    throw new Error('Category type must be income or expense.');
  }

  assertUniqueId(seenIds, category.id, 'Category');

  return {
    id: category.id,
    revision: category.revision,
    name: category.name,
    type: category.type,
  };
}

function normalizeTransaction(transaction, seenIds, categoriesById) {
  assertPlainObject(transaction, 'Transaction');
  assertString(transaction.id, 'Transaction id');
  assertRevision(transaction.revision, 'Transaction revision');
  assertSafeMoneyAmount(transaction.amount);

  if (!TRANSACTION_TYPES.includes(transaction.type)) {
    throw new Error('Transaction type must be income or expense.');
  }

  if (!isValidDate(transaction.date)) {
    throw new Error('Transaction date must be a valid Gregorian YYYY-MM-DD value.');
  }

  assertString(transaction.categoryId, 'Transaction category id');
  assertUniqueId(seenIds, transaction.id, 'Transaction');

  const category = categoriesById.get(transaction.categoryId);

  if (!category || category.type !== transaction.type) {
    throw new Error('Transaction category must exist and match transaction type.');
  }

  return {
    id: transaction.id,
    revision: transaction.revision,
    type: transaction.type,
    amount: transaction.amount,
    date: transaction.date,
    categoryId: transaction.categoryId,
    description:
      typeof transaction.description === 'string' ? transaction.description : '',
  };
}

function normalizeBudget(budget, seenBudgets, categoriesById) {
  assertPlainObject(budget, 'Budget timeline');
  assertString(budget.categoryId, 'Budget category id');
  assertRevision(budget.revision, 'Budget revision');

  if (seenBudgets.has(budget.categoryId)) {
    throw new Error('Budget category IDs must be unique.');
  }

  seenBudgets.add(budget.categoryId);

  const category = categoriesById.get(budget.categoryId);

  if (!category || category.type !== 'expense') {
    throw new Error('Budget category must reference an expense category.');
  }

  if (!Array.isArray(budget.changes)) {
    throw new Error('Budget changes must be an array.');
  }

  let previousMonth = '';
  const seenMonths = new Set();
  const changes = budget.changes.map((change) => {
    assertPlainObject(change, 'Budget change');

    if (!isValidMonth(change.month)) {
      throw new Error('Budget change month must be a valid YYYY-MM value.');
    }

    if (seenMonths.has(change.month)) {
      throw new Error('Budget change months must be unique.');
    }

    if (previousMonth !== '' && previousMonth.localeCompare(change.month) >= 0) {
      throw new Error('Budget changes must be sorted by ascending month.');
    }

    seenMonths.add(change.month);
    previousMonth = change.month;

    if (change.limit !== null) {
      assertSafeMoneyAmount(change.limit);
    }

    return { month: change.month, limit: change.limit };
  });

  return {
    categoryId: budget.categoryId,
    revision: budget.revision,
    changes,
  };
}

function normalizePreferences(preferences) {
  assertPlainObject(preferences, 'Preferences');
  assertRevision(preferences.revision, 'Preferences revision');

  if (!SUPPORTED_CURRENCIES.includes(preferences.currency)) {
    throw new Error('Preferences currency is not supported.');
  }

  if (!THEMES.includes(preferences.theme)) {
    throw new Error('Preferences theme is not supported.');
  }

  return {
    revision: preferences.revision,
    currency: preferences.currency,
    theme: preferences.theme,
  };
}

export function validateWorkspaceSnapshot(candidate) {
  assertPlainObject(candidate, 'Workspace');

  if (candidate.schemaVersion !== SCHEMA_VERSION) {
    throw new Error('Workspace schema version is unsupported.');
  }

  assertString(candidate.workspaceId, 'Workspace id');
  assertRevision(candidate.revision, 'Workspace revision');

  if (
    !Array.isArray(candidate.transactions)
    || !Array.isArray(candidate.categories)
    || !Array.isArray(candidate.budgets)
  ) {
    throw new Error('Workspace collections must be arrays.');
  }

  const categoryIds = new Set();
  const categories = candidate.categories.map((category) => (
    normalizeCategory(category, categoryIds)
  ));
  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );

  const transactionIds = new Set();
  const transactions = candidate.transactions.map((transaction) => (
    normalizeTransaction(transaction, transactionIds, categoriesById)
  ));

  const budgetIds = new Set();
  const budgets = candidate.budgets.map((budget) => (
    normalizeBudget(budget, budgetIds, categoriesById)
  ));

  const preferences = normalizePreferences(candidate.preferences);
  const entityRevisions = [
    preferences.revision,
    ...categories.map((category) => category.revision),
    ...transactions.map((transaction) => transaction.revision),
    ...budgets.map((budget) => budget.revision),
  ];
  const maxEntityRevision = Math.max(...entityRevisions);
  const uniqueEntityRevisions = new Set(entityRevisions);

  if (maxEntityRevision > candidate.revision) {
    throw new Error('Entity revisions cannot exceed workspace revision.');
  }

  if (uniqueEntityRevisions.size !== entityRevisions.length) {
    throw new Error('Entity revisions must be unique.');
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    workspaceId: candidate.workspaceId,
    revision: candidate.revision,
    transactions,
    categories,
    budgets,
    preferences,
  };
}

export function parseWorkspaceJson(rawText) {
  if (typeof rawText !== 'string') {
    throw new Error('Workspace raw value must be text.');
  }

  return validateWorkspaceSnapshot(JSON.parse(rawText));
}

export function serializeWorkspace(workspace) {
  return JSON.stringify(validateWorkspaceSnapshot(workspace));
}
