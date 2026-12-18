import {
  addTransaction,
  createBudget,
  createDefaultWorkspace,
  deleteBudgetHistory,
  deleteTransaction,
  deriveWorkspace,
  getBudgetStatusLabel,
  renameCategory,
  stopBudget,
  updateBudget,
  updateTransaction,
  validateWorkspaceSnapshot,
} from './domain.js';

function createSeededWorkspace() {
  const withBudget = createBudget(createDefaultWorkspace('task-008-domain'), {
    categoryId: 'food',
    limit: 5000,
    month: '2026-12',
  });
  const withExpense = addTransaction(withBudget, {
    id: 'tx-food',
    amount: 3200,
    categoryId: 'food',
    date: '2026-12-18',
    description: 'Groceries',
    type: 'expense',
  });

  return addTransaction(withExpense, {
    id: 'tx-pay',
    amount: 200000,
    categoryId: 'salary',
    date: '2026-12-01',
    description: 'Payroll',
    type: 'income',
  });
}

describe('TASK-008 workspace domain reconciliation contracts', () => {
  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies add/edit/delete operations reconcile dashboard totals, category
   * spending, budget status and signed savings from committed records.
   */
  test('reconciles add edit and delete across transaction budget and analytics views', () => {
    const seeded = createSeededWorkspace();
    const edited = updateTransaction(
      seeded,
      'tx-food',
      seeded.transactions.find((transaction) => transaction.id === 'tx-food').revision,
      {
        amount: 5000,
        categoryId: 'food',
        date: '2026-12-31',
        description: 'Year end groceries',
        type: 'expense',
      },
    );
    const editedDerived = deriveWorkspace(edited, '2026-12');

    expect(editedDerived.balance).toBe(195000);
    expect(editedDerived.monthlyIncome).toBe(200000);
    expect(editedDerived.monthlyExpenses).toBe(5000);
    expect(editedDerived.spendingByCategory.food).toBe(5000);
    expect(editedDerived.analytics.categoryRows).toEqual([
      { amount: 5000, categoryId: 'food', label: 'Food' },
    ]);
    expect(editedDerived.budgetMatches.food.limit).toBe(5000);
    expect(getBudgetStatusLabel(editedDerived.spendingByCategory.food, 5000)).toBe(
      'Limit reached',
    );
    expect(editedDerived.monthlyIncome - editedDerived.monthlyExpenses).toBe(195000);

    const deleted = deleteTransaction(
      edited,
      'tx-food',
      edited.transactions.find((transaction) => transaction.id === 'tx-food').revision,
    );
    const deletedDerived = deriveWorkspace(deleted, '2026-12');

    expect(deletedDerived.balance).toBe(200000);
    expect(deletedDerived.monthlyExpenses).toBe(0);
    expect(deletedDerived.spendingByCategory.food).toBeUndefined();
    expect(deletedDerived.analytics.categoryRows).toEqual([]);
    expect(deletedDerived.budgetMatches.food.limit).toBe(5000);
  });

  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies domain validation rejects overflow, invalid Gregorian dates,
   * incompatible category references and same-entity stale edits.
   */
  test('returns functional errors for invalid values references and stale edits', () => {
    const seeded = createSeededWorkspace();
    const expenseRevision = seeded.transactions.find((transaction) => (
      transaction.id === 'tx-food'
    )).revision;

    expect(() => addTransaction(seeded, {
      id: 'tx-overflow',
      amount: Number.MAX_SAFE_INTEGER + 1,
      categoryId: 'food',
      date: '2026-12-19',
      description: '',
      type: 'expense',
    })).toThrow('positive safe integer');
    expect(() => addTransaction(seeded, {
      id: 'tx-invalid-date',
      amount: 100,
      categoryId: 'food',
      date: '2026-02-29',
      description: '',
      type: 'expense',
    })).toThrow('Gregorian');
    expect(() => addTransaction(seeded, {
      id: 'tx-invalid-category',
      amount: 100,
      categoryId: 'salary',
      date: '2026-12-19',
      description: '',
      type: 'expense',
    })).toThrow('missing or incompatible');

    const edited = updateTransaction(seeded, 'tx-food', expenseRevision, {
      amount: 4200,
    });

    expect(() => updateTransaction(edited, 'tx-food', expenseRevision, {
      amount: 4300,
    })).toThrow('Transaction changed');
    expect(() => validateWorkspaceSnapshot({
      ...edited,
      transactions: [
        ...edited.transactions,
        {
          id: 'tx-duplicate-revision',
          amount: 100,
          categoryId: 'food',
          date: '2026-12-20',
          description: '',
          revision: edited.transactions[0].revision,
          type: 'expense',
        },
      ],
    })).toThrow('revisions must be unique');
  });

  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies category rename, budget stop/restart/history purge and
   * backdated moves preserve stable references and period-specific totals.
   */
  test('preserves references through category rename budget lifecycle and date moves', () => {
    const seeded = createSeededWorkspace();
    const food = seeded.categories.find((category) => category.id === 'food');
    const renamed = renameCategory(seeded, 'food', food.revision, 'Household food');
    const moved = updateTransaction(
      renamed,
      'tx-food',
      renamed.transactions.find((transaction) => transaction.id === 'tx-food').revision,
      { date: '2026-11-30' },
    );

    expect(deriveWorkspace(moved, '2026-12').spendingByCategory.food).toBeUndefined();
    expect(deriveWorkspace(moved, '2026-11').spendingByCategory.food).toBe(3200);
    expect(deriveWorkspace(moved, '2026-11').categoryLabels.food).toBe(
      'Household food',
    );

    const stopped = stopBudget(
      moved,
      'food',
      moved.budgets[0].revision,
      '2027-01',
    );

    expect(deriveWorkspace(stopped, '2026-12').budgetMatches.food.limit).toBe(5000);
    expect(deriveWorkspace(stopped, '2027-01').budgetMatches.food).toBeUndefined();

    const restarted = updateBudget(
      stopped,
      'food',
      stopped.budgets[0].revision,
      { limit: 6500, month: '2027-02' },
    );

    expect(deriveWorkspace(restarted, '2027-02').budgetMatches.food.limit).toBe(6500);

    const purged = deleteBudgetHistory(
      restarted,
      'food',
      restarted.budgets[0].revision,
    );
    const recreated = createBudget(purged, {
      categoryId: 'food',
      limit: 7000,
      month: '2027-03',
    });

    expect(purged.budgets).toEqual([]);
    expect(deriveWorkspace(recreated, '2027-03').budgetMatches.food.limit).toBe(7000);
  });
});
