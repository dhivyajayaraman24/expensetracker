function createMemoryStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

function createLockManager() {
  return {
    async request(name, options, callback) {
      return callback({ name, mode: options.mode });
    },
  };
}

describe('workspace domain rules', () => {
  test('uses date-only calendar checks without timezone shifting', () => {
    const calendar = require('../src/workspace/calendar.js');

    expect(calendar.isValidDate('2024-02-29')).toBe(true);
    expect(calendar.isValidDate('2023-02-29')).toBe(false);
    expect(calendar.isValidMonth('2026-12')).toBe(true);
    expect(calendar.isValidMonth('2026-13')).toBe(false);
    expect(calendar.getDateMonth('2026-12-18')).toBe('2026-12');
    expect(calendar.compareDateOnly('2026-12-18', '2026-12-19')).toBeLessThan(0);
    expect(calendar.compareMonthOnly('2026-11', '2026-12')).toBeLessThan(0);
    expect(calendar.getLocalToday(new Date(2026, 0, 2, 23, 30))).toBe(
      '2026-01-02',
    );
    expect(calendar.getLocalMonth(new Date(2026, 0, 2))).toBe('2026-01');
    expect(() => calendar.getDateMonth('2026-02-30')).toThrow('Gregorian');
  });

  test('parses and formats exact money without floating-point rounding', () => {
    const money = require('../src/workspace/money.js');

    expect(money.parseMoneyText('0.01')).toBe(1);
    expect(money.parseMoneyText('12.3')).toBe(1230);
    expect(money.parseMoneyText('12.34')).toBe(1234);
    expect(money.formatMoney(1234)).toBe('12.34');
    expect(money.formatMoney(-1234)).toBe('-12.34');
    expect(money.addMoney(100, 25)).toBe(125);
    expect(money.subtractMoney(100, 125)).toBe(-25);
    expect(() => money.parseMoneyText('1.239')).toThrow('decimal');
    expect(() => money.parseMoneyText('9007199254740992')).toThrow('safe');
    expect(() => money.addMoney(Number.MAX_SAFE_INTEGER, 1)).toThrow('overflow');
  });

  test('normalizes schema shape and rejects invalid references', () => {
    const {
      createDefaultWorkspace,
      parseWorkspaceJson,
      serializeWorkspace,
      validateWorkspaceSnapshot,
    } = require('../src/workspace/schema.js');

    const workspace = createDefaultWorkspace('workspace-schema');
    const rawText = serializeWorkspace(workspace);

    expect(parseWorkspaceJson(rawText)).toEqual(workspace);
    expect(() => validateWorkspaceSnapshot({
      ...workspace,
      transactions: [
        {
          id: 'bad-category',
          revision: 7,
          type: 'expense',
          amount: 100,
          date: '2026-12-18',
          categoryId: 'salary',
          description: '',
        },
      ],
      revision: 7,
    })).toThrow;
    expect(() => validateWorkspaceSnapshot({
      ...workspace,
      budgets: [
        {
          categoryId: 'food',
          revision: 7,
          changes: [
            { month: '2026-02', limit: 1000 },
            { month: '2026-01', limit: 900 },
          ],
        },
      ],
      revision: 7,
    })).toThrow('sorted');
    expect(() => parseWorkspaceJson('{"schemaVersion":2}')).toThrow(
      'unsupported',
    );
  });

  test('mutates committed transactions, budgets, preferences, and derived totals', () => {
    const {
      addTransaction,
      createBudget,
      createDefaultWorkspace,
      deriveWorkspace,
      stopBudget,
      updateBudget,
      updatePreferences,
      updateTransaction,
    } = require('../src/workspace/domain.js');

    const withExpense = addTransaction(createDefaultWorkspace('workspace-domain'), {
      id: 'tx-expense',
      type: 'expense',
      amount: 1250,
      date: '2026-12-18',
      categoryId: 'food',
      description: 'Lunch',
    });
    const withIncome = addTransaction(withExpense, {
      id: 'tx-income',
      type: 'income',
      amount: 5000,
      date: '2026-12-17',
      categoryId: 'salary',
      description: 'Pay',
    });
    const updatedExpense = updateTransaction(
      withIncome,
      'tx-expense',
      withExpense.transactions[0].revision,
      { amount: 1500 },
    );
    const withBudget = createBudget(updatedExpense, {
      categoryId: 'food',
      month: '2026-12',
      limit: 2000,
    });
    const changedBudget = updateBudget(
      withBudget,
      'food',
      withBudget.budgets[0].revision,
      { month: '2027-01', limit: 2500 },
    );
    const stoppedBudget = stopBudget(
      changedBudget,
      'food',
      changedBudget.budgets[0].revision,
      '2027-02',
    );
    const updatedPreferences = updatePreferences(
      stoppedBudget,
      stoppedBudget.preferences.revision,
      { currency: 'EUR', theme: 'dark' },
    );
    const derived = deriveWorkspace(updatedPreferences, '2026-12');

    expect(derived.balance).toBe(3500);
    expect(derived.monthlyIncome).toBe(5000);
    expect(derived.monthlyExpenses).toBe(1500);
    expect(derived.spendingByCategory.food).toBe(1500);
    expect(derived.budgetMatches.food.limit).toBe(2000);
    expect(derived.transactions.map((transaction) => transaction.id)).toEqual([
      'tx-expense',
      'tx-income',
    ]);
    expect(updatedPreferences.preferences.currency).toBe('EUR');
    expect(() => updateTransaction(
      updatedPreferences,
      'tx-expense',
      withExpense.transactions[0].revision,
      { amount: 1600 },
    )).toThrow('Transaction changed');
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-003
   * acceptance_criterion: AC-004
   * Verifies valid edits update the same record and invalid edits leave the
   * previously committed workspace unchanged.
   */
  test('updates existing transactions and rejects invalid edits without mutation', () => {
    const {
      addTransaction,
      createDefaultWorkspace,
      deleteTransaction,
      deriveWorkspace,
      updateTransaction,
    } = require('../src/workspace/domain.js');

    const withTransaction = addTransaction(createDefaultWorkspace('workspace-edit'), {
      id: 'tx-committed',
      type: 'expense',
      amount: 2200,
      date: '2026-12-18',
      categoryId: 'food',
      description: 'Groceries',
    });
    const originalTransaction = withTransaction.transactions[0];
    const updated = updateTransaction(
      withTransaction,
      'tx-committed',
      originalTransaction.revision,
      {
        amount: 1800,
        categoryId: 'shopping',
        date: '2026-12-19',
        description: 'Market run',
        type: 'expense',
      },
    );
    const derived = deriveWorkspace(updated, '2026-12');

    expect(updated.transactions).toHaveLength(1);
    expect(updated.transactions[0].id).toBe('tx-committed');
    expect(updated.transactions[0].revision).not.toBe(originalTransaction.revision);
    expect(derived.monthlyExpenses).toBe(1800);
    expect(derived.spendingByCategory.shopping).toBe(1800);
    expect(() => updateTransaction(
      updated,
      'tx-committed',
      updated.transactions[0].revision,
      { amount: 0 },
    )).toThrow('positive safe integer');
    expect(updated.transactions[0].amount).toBe(1800);

    const deleted = deleteTransaction(
      updated,
      'tx-committed',
      updated.transactions[0].revision,
    );

    expect(deleted.transactions).toEqual([]);
    expect(deriveWorkspace(deleted, '2026-12').monthlyExpenses).toBe(0);
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-003
   * acceptance_criterion: AC-005
   * Verifies composed search, type, category and inclusive date filters narrow
   * records and clearing filters restores the full committed list.
   */
  test('applies composed transaction filters and restores results after clearing', () => {
    const {
      addTransaction,
      createDefaultWorkspace,
      deriveWorkspace,
      filterTransactions,
    } = require('../src/workspace/domain.js');

    const base = createDefaultWorkspace('workspace-filters');
    const withFood = addTransaction(base, {
      id: 'tx-food',
      type: 'expense',
      amount: 1200,
      date: '2026-12-18',
      categoryId: 'food',
      description: 'Cafe lunch',
    });
    const withTravel = addTransaction(withFood, {
      id: 'tx-travel',
      type: 'expense',
      amount: 4500,
      date: '2026-12-20',
      categoryId: 'travel',
      description: 'Train',
    });
    const withIncome = addTransaction(withTravel, {
      id: 'tx-income',
      type: 'income',
      amount: 90000,
      date: '2026-12-21',
      categoryId: 'salary',
      description: 'Payroll',
    });
    const selectors = deriveWorkspace(withIncome, '2026-12');
    const narrowed = filterTransactions(
      selectors.transactions,
      selectors.categoryLabels,
      {
        query: '  cafe ',
        type: 'expense',
        categoryId: 'food',
        from: '2026-12-18',
        to: '2026-12-18',
      },
    );
    const categoryQuery = filterTransactions(
      selectors.transactions,
      selectors.categoryLabels,
      { query: 'SALARY' },
    );
    const restored = filterTransactions(
      selectors.transactions,
      selectors.categoryLabels,
      {},
    );
    const invalidRange = filterTransactions(
      selectors.transactions,
      selectors.categoryLabels,
      { from: '2026-12-22', to: '2026-12-18' },
    );

    expect(narrowed.error).toBe('');
    expect(narrowed.transactions.map((transaction) => transaction.id)).toEqual([
      'tx-food',
    ]);
    expect(categoryQuery.transactions.map((transaction) => transaction.id)).toEqual([
      'tx-income',
    ]);
    expect(restored.transactions).toHaveLength(3);
    expect(invalidRange.error).toBe('From date must be on or before To date.');
    expect(invalidRange.transactions).toEqual([]);
  });

  test('rejects changed workspace generation without requiring raw text', async () => {
    const {
      WORKSPACE_STORAGE_KEY,
      createDefaultWorkspace,
      serializeWorkspace,
    } = require('../src/workspace/schema.js');
    const { WorkspaceStorage } = require('../src/workspace/storage.js');

    const storage = createMemoryStorage({
      [WORKSPACE_STORAGE_KEY]: serializeWorkspace(
        createDefaultWorkspace('workspace-before-reset'),
      ),
    });
    const adapter = new WorkspaceStorage({
      storage,
      lockManager: createLockManager(),
    });
    const committed = adapter.read();

    storage.setItem(
      WORKSPACE_STORAGE_KEY,
      serializeWorkspace(createDefaultWorkspace('workspace-after-reset')),
    );

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-001
     * acceptance_criterion: AC-002
     * Verifies a captured workspace generation rejects writes after reset
     * even when the caller did not capture raw text.
     */
    await expect(adapter.mutate((latest) => latest, {
      expectedWorkspaceId: committed.workspace.workspaceId,
    })).rejects.toThrow('reset or cleared');
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-004
   * acceptance_criterion: AC-006
   * Verifies renaming updates linked labels through stable IDs, referenced
   * deletion is blocked, and unreferenced deletion removes only safe metadata.
   */
  test('renames linked category labels and guards category deletion references', () => {
    const {
      addCategory,
      addTransaction,
      createBudget,
      createDefaultWorkspace,
      deleteCategory,
      deriveWorkspace,
      renameCategory,
    } = require('../src/workspace/domain.js');

    const withTransaction = addTransaction(createDefaultWorkspace('workspace-categories'), {
      id: 'tx-food',
      type: 'expense',
      amount: 2400,
      date: '2026-12-18',
      categoryId: 'food',
      description: '',
    });
    const foodCategory = withTransaction.categories.find((category) => (
      category.id === 'food'
    ));
    const renamed = renameCategory(
      withTransaction,
      'food',
      foodCategory.revision,
      ' Groceries ',
    );
    const derived = deriveWorkspace(renamed, '2026-12');
    const renamedFood = renamed.categories.find((category) => category.id === 'food');

    expect(derived.categoryLabels.food).toBe('Groceries');
    expect(derived.transactions[0].categoryId).toBe('food');
    expect(derived.transactions[0].amount).toBe(2400);
    expect(renamedFood.type).toBe('expense');
    expect(() => deleteCategory(
      renamed,
      'food',
      renamedFood.revision,
    )).toThrow('Reassign or remove');

    const withUnused = addCategory(renamed, {
      id: 'side-work',
      name: 'Side work',
      type: 'income',
    });
    const unusedCategory = withUnused.categories.find((category) => (
      category.id === 'side-work'
    ));
    const withoutUnused = deleteCategory(
      withUnused,
      'side-work',
      unusedCategory.revision,
    );

    expect(withoutUnused.categories.some((category) => (
      category.id === 'side-work'
    ))).toBe(false);

    const budgeted = createBudget(createDefaultWorkspace('workspace-budgeted-category'), {
      categoryId: 'shopping',
      month: '2026-12',
      limit: 5000,
    });
    const shoppingCategory = budgeted.categories.find((category) => (
      category.id === 'shopping'
    ));

    expect(() => deleteCategory(
      budgeted,
      'shopping',
      shoppingCategory.revision,
    )).toThrow('budget history');

    const stoppedOnly = {
      ...createDefaultWorkspace('workspace-stopped-only-category'),
      revision: 7,
      budgets: [
        {
          categoryId: 'travel',
          revision: 7,
          changes: [{ month: '2026-12', limit: null }],
        },
      ],
    };
    const travelCategory = stoppedOnly.categories.find((category) => (
      category.id === 'travel'
    ));
    const withoutStoppedOnly = deleteCategory(
      stoppedOnly,
      'travel',
      travelCategory.revision,
    );

    expect(withoutStoppedOnly.categories.some((category) => (
      category.id === 'travel'
    ))).toBe(false);
    expect(withoutStoppedOnly.budgets).toEqual([]);
  });
});
