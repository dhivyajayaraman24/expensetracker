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
   * task_id: TASK-007
   * acceptance_criterion: AC-010
   * Verifies currency and theme changes persist as preferences while stored
   * transaction amounts remain unchanged with no numeric conversion.
   */
  test('persists display preferences without converting transaction amounts', () => {
    const {
      addTransaction,
      createDefaultWorkspace,
      updatePreferences,
    } = require('../src/workspace/domain.js');

    const withTransaction = addTransaction(
      createDefaultWorkspace('workspace-settings'),
      {
        id: 'tx-display',
        type: 'expense',
        amount: 12345,
        date: '2026-12-18',
        categoryId: 'food',
        description: 'Display-only amount',
      },
    );
    const updated = updatePreferences(
      withTransaction,
      withTransaction.preferences.revision,
      { currency: 'GBP', theme: 'dark' },
    );

    expect(updated.preferences.currency).toBe('GBP');
    expect(updated.preferences.theme).toBe('dark');
    expect(updated.transactions[0].amount).toBe(12345);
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

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-005
   * acceptance_criterion: AC-007
   * Verifies budget edits carry forward from the edit month without changing
   * prior periods, and stop versus full history deletion have distinct effects.
   */
  test('carries budget edits forward while preserving prior periods and deletion semantics', () => {
    const {
      createBudget,
      createDefaultWorkspace,
      deleteBudgetHistory,
      deriveWorkspace,
      stopBudget,
      updateBudget,
    } = require('../src/workspace/domain.js');

    const withFoodBudget = createBudget(createDefaultWorkspace('workspace-budgets'), {
      categoryId: 'food',
      month: '2026-10',
      limit: 10000,
    });
    const withJanuaryLimit = updateBudget(
      withFoodBudget,
      'food',
      withFoodBudget.budgets[0].revision,
      { month: '2027-01', limit: 12000 },
    );
    const withFebruaryLimit = updateBudget(
      withJanuaryLimit,
      'food',
      withJanuaryLimit.budgets[0].revision,
      { month: '2027-02', limit: 15000 },
    );

    expect(deriveWorkspace(withFebruaryLimit, '2026-12').budgetMatches.food.limit).toBe(
      10000,
    );
    expect(deriveWorkspace(withFebruaryLimit, '2027-01').budgetMatches.food.limit).toBe(
      12000,
    );
    expect(deriveWorkspace(withFebruaryLimit, '2027-03').budgetMatches.food.limit).toBe(
      15000,
    );

    const stopped = stopBudget(
      withFebruaryLimit,
      'food',
      withFebruaryLimit.budgets[0].revision,
      '2027-02',
    );

    expect(stopped.budgets[0].changes).toEqual([
      { month: '2026-10', limit: 10000 },
      { month: '2027-01', limit: 12000 },
      { month: '2027-02', limit: null },
    ]);
    expect(deriveWorkspace(stopped, '2027-01').budgetMatches.food.limit).toBe(12000);
    expect(deriveWorkspace(stopped, '2027-02').budgetMatches.food).toBeUndefined();

    const deleted = deleteBudgetHistory(stopped, 'food', stopped.budgets[0].revision);

    expect(deleted.budgets).toEqual([]);

    const onlyCurrent = createBudget(deleted, {
      categoryId: 'shopping',
      month: '2027-02',
      limit: 8000,
    });
    const stoppedOnlyCurrent = stopBudget(
      onlyCurrent,
      'shopping',
      onlyCurrent.budgets[0].revision,
      '2027-02',
    );

    expect(stoppedOnlyCurrent.budgets).toEqual([]);
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-005
   * acceptance_criterion: AC-008
   * Verifies actual spend and exact textual budget status reconcile after
   * expense adds, edits, backdating and deletion.
   */
  test('reconciles budget spend and status labels after expense changes', () => {
    const {
      addTransaction,
      createBudget,
      createDefaultWorkspace,
      deleteTransaction,
      deriveWorkspace,
      getBudgetStatusLabel,
      updateTransaction,
    } = require('../src/workspace/domain.js');

    const withBudget = createBudget(createDefaultWorkspace('workspace-budget-spend'), {
      categoryId: 'food',
      month: '2026-12',
      limit: 2000,
    });
    const withExpense = addTransaction(withBudget, {
      id: 'tx-food',
      type: 'expense',
      amount: 1500,
      date: '2026-12-18',
      categoryId: 'food',
      description: 'Groceries',
    });
    const firstDerived = deriveWorkspace(withExpense, '2026-12');

    expect(firstDerived.spendingByCategory.food).toBe(1500);
    expect(getBudgetStatusLabel(firstDerived.spendingByCategory.food, 2000)).toBe(
      'Below limit',
    );

    const reached = updateTransaction(
      withExpense,
      'tx-food',
      withExpense.transactions[0].revision,
      { amount: 2000 },
    );
    const reachedDerived = deriveWorkspace(reached, '2026-12');

    expect(reachedDerived.spendingByCategory.food).toBe(2000);
    expect(getBudgetStatusLabel(reachedDerived.spendingByCategory.food, 2000)).toBe(
      'Limit reached',
    );

    const exceeded = updateTransaction(
      reached,
      'tx-food',
      reached.transactions[0].revision,
      { amount: 2500 },
    );
    const exceededDerived = deriveWorkspace(exceeded, '2026-12');

    expect(exceededDerived.spendingByCategory.food).toBe(2500);
    expect(getBudgetStatusLabel(exceededDerived.spendingByCategory.food, 2000)).toBe(
      'Exceeded',
    );

    const backdated = updateTransaction(
      exceeded,
      'tx-food',
      exceeded.transactions[0].revision,
      { date: '2026-11-30' },
    );

    expect(deriveWorkspace(backdated, '2026-12').spendingByCategory.food).toBeUndefined();
    expect(deriveWorkspace(backdated, '2026-12').budgetMatches.food.limit).toBe(2000);
    expect(deriveWorkspace(backdated, '2026-11').budgetMatches.food).toBeUndefined();

    const deleted = deleteTransaction(
      backdated,
      'tx-food',
      backdated.transactions[0].revision,
    );

    expect(deriveWorkspace(deleted, '2026-11').spendingByCategory.food).toBeUndefined();
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-006
   * acceptance_criterion: AC-009
   * Verifies selected-period income, expenses, expense-only category totals,
   * tied leaders, zero months and future reporting months reconcile against
   * committed records.
   */
  test('derives period-aware analytics from committed records', () => {
    const {
      addTransaction,
      createDefaultWorkspace,
      deriveWorkspace,
    } = require('../src/workspace/domain.js');

    const transactions = [
      {
        id: 'tx-july-income',
        type: 'income',
        amount: 50000,
        date: '2026-07-02',
        categoryId: 'salary',
        description: 'July pay',
      },
      {
        id: 'tx-september-food',
        type: 'expense',
        amount: 3000,
        date: '2026-09-10',
        categoryId: 'food',
        description: 'Market',
      },
      {
        id: 'tx-december-income',
        type: 'income',
        amount: 120000,
        date: '2026-12-01',
        categoryId: 'salary',
        description: 'December pay',
      },
      {
        id: 'tx-december-food',
        type: 'expense',
        amount: 1200,
        date: '2026-12-04',
        categoryId: 'food',
        description: 'Lunch',
      },
      {
        id: 'tx-december-shopping',
        type: 'expense',
        amount: 1200,
        date: '2026-12-07',
        categoryId: 'shopping',
        description: 'Gift',
      },
      {
        id: 'tx-december-bills',
        type: 'expense',
        amount: 500,
        date: '2026-12-08',
        categoryId: 'bills',
        description: 'Utility',
      },
      {
        id: 'tx-january-future',
        type: 'expense',
        amount: 4500,
        date: '2027-01-05',
        categoryId: 'travel',
        description: 'Future train',
      },
    ];
    const workspace = transactions.reduce((current, transaction) => (
      addTransaction(current, transaction)
    ), createDefaultWorkspace('workspace-analytics'));
    const december = deriveWorkspace(workspace, '2026-12');

    expect(december.monthlyIncome).toBe(120000);
    expect(december.monthlyExpenses).toBe(2900);
    expect(december.analytics.monthlySeries).toEqual([
      { month: '2026-07', income: 50000, expenses: 0 },
      { month: '2026-08', income: 0, expenses: 0 },
      { month: '2026-09', income: 0, expenses: 3000 },
      { month: '2026-10', income: 0, expenses: 0 },
      { month: '2026-11', income: 0, expenses: 0 },
      { month: '2026-12', income: 120000, expenses: 2900 },
    ]);
    expect(december.analytics.categoryRows).toEqual([
      { amount: 1200, categoryId: 'food', label: 'Food' },
      { amount: 1200, categoryId: 'shopping', label: 'Shopping' },
      { amount: 500, categoryId: 'bills', label: 'Bills' },
    ]);
    expect(december.analytics.topCategories.map((row) => row.categoryId)).toEqual([
      'food',
      'shopping',
    ]);

    const january = deriveWorkspace(workspace, '2027-01');

    expect(january.monthlyIncome).toBe(0);
    expect(january.monthlyExpenses).toBe(4500);
    expect(january.analytics.monthlySeries.at(-1)).toEqual({
      month: '2027-01',
      income: 0,
      expenses: 4500,
    });
    expect(january.analytics.categoryRows).toEqual([
      { amount: 4500, categoryId: 'travel', label: 'Travel' },
    ]);
  });
});
