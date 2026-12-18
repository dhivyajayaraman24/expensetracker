const React = require('react');
const { renderToString } = require('react-dom/server');

function createAdapter(workspace) {
  return {
    read() {
      return {
        status: 'ready',
        workspace,
        rawText: JSON.stringify({ workspaceId: workspace.workspaceId }),
        error: null,
      };
    },
    subscribe() {
      return () => {};
    },
    async mutate(command) {
      return {
        status: 'ready',
        workspace: command(workspace),
        rawText: null,
        error: null,
      };
    },
    async reset() {
      return {
        status: 'missing',
        workspace,
        rawText: null,
        error: null,
      };
    },
  };
}

function addTransactions(workspace, transactions) {
  const { addTransaction } = require('../src/workspace/domain.js');

  return transactions.reduce((current, transaction) => (
    addTransaction(current, transaction)
  ), workspace);
}

describe('Dashboard module', () => {
  test('renders fresh zero-state dashboard without demo transactions', () => {
    const { createDefaultWorkspace } = require('../src/workspace/schema.js');
    const { WorkspaceProvider } = require('../src/workspace/WorkspaceProvider.jsx');
    const { Dashboard } = require('../src/modules/Dashboard.jsx');
    const workspace = createDefaultWorkspace('dashboard-empty');

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-002
     * acceptance_criterion: AC-003
     * Verifies a fresh Dashboard shows four zero values, no demo
     * transaction, and the first-entry action.
     */
    const html = renderToString(
      React.createElement(
        WorkspaceProvider,
        { storageAdapter: createAdapter(workspace) },
        React.createElement(Dashboard, {
          onAddTransaction() {},
          onNavigate() {},
        }),
      ),
    );

    expect(html.match(/\$0\.00/g)).toHaveLength(4);
    expect(html).toContain('No transactions yet');
    expect(html).toContain('Add first transaction');
    expect(html).not.toContain('Coffee');
    expect(html).not.toContain('Sample');
  });

  test('orders recent transactions and calculates committed totals', () => {
    const { createDefaultWorkspace } = require('../src/workspace/schema.js');
    const { deriveWorkspace } = require('../src/workspace/domain.js');
    const { buildDashboardModel } = require('../src/modules/dashboardModel.js');
    const workspace = addTransactions(createDefaultWorkspace('dashboard-populated'), [
      {
        id: 'tx-1',
        type: 'expense',
        amount: 2500,
        date: '2026-12-14',
        categoryId: 'food',
        description: 'Dinner',
      },
      {
        id: 'tx-2',
        type: 'income',
        amount: 200000,
        date: '2026-12-12',
        categoryId: 'salary',
        description: 'Salary',
      },
      {
        id: 'tx-3',
        type: 'expense',
        amount: 8000,
        date: '2026-12-18',
        categoryId: 'bills',
        description: 'Utilities',
      },
      {
        id: 'tx-4',
        type: 'expense',
        amount: 1200,
        date: '2026-11-30',
        categoryId: 'travel',
        description: 'Train',
      },
      {
        id: 'tx-5',
        type: 'expense',
        amount: 1100,
        date: '2026-12-17',
        categoryId: 'shopping',
        description: 'Notebook',
      },
      {
        id: 'tx-6',
        type: 'expense',
        amount: 900,
        date: '2026-12-16',
        categoryId: 'food',
        description: 'Lunch',
      },
      {
        id: 'tx-7',
        type: 'income',
        amount: 15000,
        date: '2026-10-01',
        categoryId: 'salary',
        description: 'Bonus',
      },
      {
        id: 'tx-8',
        type: 'expense',
        amount: 700,
        date: '2026-12-15',
        categoryId: 'food',
        description: 'Cafe',
      },
      {
        id: 'tx-9',
        type: 'expense',
        amount: 600,
        date: '2026-12-13',
        categoryId: 'travel',
        description: 'Bus',
      },
    ]);

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-002
     * acceptance_criterion: AC-003
     * Verifies populated Dashboard data is ordered newest first, limited
     * to eight recent records, and calculated from committed totals.
     */
    const model = buildDashboardModel({
      currency: 'USD',
      currentMonth: '2026-12',
      selectors: deriveWorkspace(workspace, '2026-12'),
    });

    expect(model.recentTransactions.map((transaction) => transaction.id)).toEqual([
      'tx-3',
      'tx-5',
      'tx-6',
      'tx-8',
      'tx-1',
      'tx-9',
      'tx-2',
      'tx-4',
    ]);
    expect(model.totals.balance).toBe(200000);
    expect(model.totals.income).toBe(200000);
    expect(model.totals.expenses).toBe(13800);
    expect(model.totals.savings).toBe(186200);
    expect(model.topSpending).toMatchObject({
      amount: 8000,
      categoryId: 'bills',
      label: 'Bills',
    });
  });
});
