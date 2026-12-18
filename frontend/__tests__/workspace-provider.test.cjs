const React = require('react');
const { renderToString } = require('react-dom/server');

function createAdapter(workspace) {
  return {
    read() {
      return {
        status: 'ready',
        workspace,
        rawText: '{"workspaceId":"provider-workspace"}',
        error: null,
      };
    },
    subscribe() {
      return () => {};
    },
    async mutate(command) {
      return {
        status: 'write_failed',
        workspace: command(workspace),
        rawText: null,
        error: new Error('not saved'),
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

describe('WorkspaceProvider command context', () => {
  test('renders selectors and exposes revision-aware commands', async () => {
    const { createDefaultWorkspace } = require('../src/workspace/schema.js');
    const { WorkspaceProvider } = require('../src/workspace/WorkspaceProvider.jsx');
    const { useWorkspace } = require('../src/workspace/useWorkspace.js');

    const workspace = createDefaultWorkspace('provider-workspace');
    let context;

    function Probe() {
      context = useWorkspace();

      return React.createElement('span', null, context.status);
    }

    const html = renderToString(
      React.createElement(
        WorkspaceProvider,
        { storageAdapter: createAdapter(workspace) },
        React.createElement(Probe),
      ),
    );

    expect(html).toContain('ready');
    expect(context.selectors.balance).toBe(0);
    expect(Object.keys(context.commands).sort()).toEqual([
      'addCategory',
      'addTransaction',
      'createBudget',
      'deleteBudgetHistory',
      'deleteCategory',
      'deleteTransaction',
      'renameCategory',
      'reset',
      'stopBudget',
      'updateBudget',
      'updatePreferences',
      'updateTransaction',
    ]);
    await expect(context.commands.addTransaction({
      id: 'tx-provider',
      type: 'expense',
      amount: 100,
      date: '2026-12-18',
      categoryId: 'food',
      description: '',
    }, {
      expectedCategoryRevision: 1,
      expectedWorkspaceId: 'provider-workspace',
    })).resolves.toMatchObject({ status: 'write_failed' });
    await expect(context.commands.addTransaction({
      id: 'tx-stale-category',
      type: 'expense',
      amount: 100,
      date: '2026-12-18',
      categoryId: 'food',
      description: '',
    }, {
      expectedCategoryRevision: 99,
      expectedWorkspaceId: 'provider-workspace',
    })).rejects.toThrow('Category changed');
    expect(() => context.commands.updateTransaction(
      'missing',
      0,
      { amount: 200 },
    )).toThrow('revision is required');
    expect(() => context.commands.deleteTransaction(
      'missing',
      0,
    )).toThrow('revision is required');
    await expect(context.commands.deleteTransaction(
      'missing',
      7,
    )).rejects.toThrow('Transaction no longer exists');
    await expect(context.commands.createBudget({
      categoryId: 'food',
      month: '2026-12',
      limit: 5000,
    }, {
      expectedCategoryRevision: 1,
      expectedWorkspaceId: 'provider-workspace',
    })).resolves.toMatchObject({ status: 'write_failed' });
    await expect(context.commands.addCategory({
      id: 'provider-side-work',
      name: ' Side Work ',
      type: 'income',
    }, {
      expectedWorkspaceId: 'provider-workspace',
    })).resolves.toMatchObject({ status: 'write_failed' });
    await expect(context.commands.renameCategory(
      'food',
      1,
      'Groceries',
      { expectedWorkspaceId: 'provider-workspace' },
    )).resolves.toMatchObject({ status: 'write_failed' });
    expect(() => context.commands.renameCategory(
      'food',
      0,
      'Groceries',
    )).toThrow('revision is required');
    await expect(context.commands.renameCategory(
      'missing',
      7,
      'Ghost',
    )).rejects.toThrow('Category no longer exists');
    await expect(context.commands.deleteCategory(
      'salary',
      5,
      { expectedWorkspaceId: 'provider-workspace' },
    )).resolves.toMatchObject({ status: 'write_failed' });
    expect(() => context.commands.deleteCategory(
      'salary',
      0,
    )).toThrow('revision is required');
    await expect(context.commands.deleteCategory(
      'missing',
      7,
    )).rejects.toThrow('Category no longer exists');
    await expect(context.commands.updateBudget(
      'food',
      7,
      { month: '2026-12', limit: 6000 },
    )).rejects.toThrow('Budget no longer exists');
    await expect(context.commands.stopBudget(
      'food',
      7,
      '2026-12',
    )).rejects.toThrow('Budget no longer exists');
    await expect(context.commands.updateBudget(
      'food',
      7,
      { month: '2027-01', limit: 6000 },
    )).rejects.toThrow('Historical budget months are read-only');
    await expect(context.commands.stopBudget(
      'food',
      7,
      '2027-02',
    )).rejects.toThrow('Historical budget months are read-only');
    await expect(context.commands.updatePreferences(
      workspace.preferences.revision,
      { currency: 'GBP' },
    )).resolves.toMatchObject({ status: 'write_failed' });
    await expect(context.commands.reset({
      expectedRawText: '{"workspaceId":"provider-workspace"}',
    })).resolves.toMatchObject({ status: 'missing' });
  });

  test('rejects useWorkspace outside provider', () => {
    const { useWorkspace } = require('../src/workspace/useWorkspace.js');

    function Probe() {
      useWorkspace();

      return React.createElement('span', null, 'unreachable');
    }

    expect(() => renderToString(React.createElement(Probe))).toThrow(
      'WorkspaceProvider',
    );
  });
});
