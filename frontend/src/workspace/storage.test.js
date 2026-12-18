import {
  WORKSPACE_STORAGE_KEY,
  createDefaultWorkspace,
  serializeWorkspace,
} from './schema.js';
import {
  addTransaction,
  updateTransaction,
} from './domain.js';
import {
  STORAGE_STATUSES,
  WorkspaceStorage,
} from './storage.js';

function createMemoryStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    removeItem(key) {
      values.delete(key);
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

function createThrowingSetStorage(initialEntries = {}) {
  const storage = createMemoryStorage(initialEntries);

  return {
    ...storage,
    setItem() {
      throw new Error('quota failed');
    },
  };
}

function createLockManager() {
  return {
    async request(name, options, callback) {
      return callback({ mode: options.mode, name });
    },
  };
}

describe('TASK-008 workspace storage integration contracts', () => {
  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies unrelated concurrent saves merge through the latest snapshot,
   * while stale same-entity revisions produce a functional conflict error.
   */
  test('allows unrelated concurrent saves and rejects same entity stale edits', async () => {
    const base = addTransaction(createDefaultWorkspace('task-008-storage'), {
      id: 'tx-coffee',
      amount: 450,
      categoryId: 'food',
      date: '2026-12-18',
      description: 'Coffee',
      type: 'expense',
    });
    const storage = createMemoryStorage({
      [WORKSPACE_STORAGE_KEY]: serializeWorkspace(base),
    });
    const adapter = new WorkspaceStorage({
      lockManager: createLockManager(),
      storage,
    });
    const tabOneRead = adapter.read();

    await adapter.mutate((latest) => updateTransaction(
      latest,
      'tx-coffee',
      base.transactions[0].revision,
      { amount: 500 },
    ), {
      expectedWorkspaceId: tabOneRead.workspace.workspaceId,
    });

    const unrelated = await adapter.mutate((latest) => addTransaction(latest, {
      id: 'tx-pay',
      amount: 100000,
      categoryId: 'salary',
      date: '2026-12-18',
      description: 'Pay',
      type: 'income',
    }), {
      expectedWorkspaceId: tabOneRead.workspace.workspaceId,
    });

    expect(unrelated.workspace.transactions.map((transaction) => transaction.id)).toEqual([
      'tx-coffee',
      'tx-pay',
    ]);
    await expect(adapter.mutate((latest) => updateTransaction(
      latest,
      'tx-coffee',
      base.transactions[0].revision,
      { amount: 600 },
    ), {
      expectedWorkspaceId: tabOneRead.workspace.workspaceId,
    })).rejects.toThrow('Transaction changed');
    expect(adapter.read().workspace.transactions[0].amount).toBe(500);
  });

  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies blocked reads, missing locks, invalid snapshots and quota-failed
   * writes surface explicit statuses while preserving committed data.
   */
  test('reports blocked readonly invalid and failed writes without replacing data', async () => {
    const workspace = createDefaultWorkspace('task-008-statuses');
    const rawText = serializeWorkspace(workspace);
    const readOnly = new WorkspaceStorage({
      lockManager: null,
      storage: createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: rawText }),
    });

    expect(readOnly.read().status).toBe(STORAGE_STATUSES.READ_ONLY_MISSING_LOCK);
    await expect(readOnly.mutate((latest) => latest)).rejects.toThrow('read-only');

    const invalid = new WorkspaceStorage({
      lockManager: createLockManager(),
      storage: createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: '{bad' }),
    });
    const invalidRead = invalid.read();

    expect(invalidRead.status).toBe(STORAGE_STATUSES.INVALID);
    expect(invalidRead.rawText).toBe('{bad');
    await expect(invalid.mutate((latest) => latest)).rejects.toThrow(
      'not writable',
    );

    const blocked = new WorkspaceStorage({
      lockManager: createLockManager(),
      storage: {
        getItem() {
          throw new Error('blocked');
        },
      },
    });

    expect(blocked.read().status).toBe(STORAGE_STATUSES.READ_BLOCKED);

    const failing = new WorkspaceStorage({
      createWorkspace: () => workspace,
      lockManager: createLockManager(),
      storage: createThrowingSetStorage(),
    });

    failing.read();
    const failed = await failing.mutate((latest) => addTransaction(latest, {
      id: 'tx-failed',
      amount: 100,
      categoryId: 'food',
      date: '2026-12-18',
      description: '',
      type: 'expense',
    }));

    expect(failed.status).toBe(STORAGE_STATUSES.WRITE_FAILED);
    expect(failed.workspace).toEqual(workspace);
  });

  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies reload and storage-event refresh re-read the same origin/profile
   * key, while another key remains isolated.
   */
  test('refreshes from storage events and keeps storage keys isolated', () => {
    const first = serializeWorkspace(createDefaultWorkspace('task-008-first'));
    const second = serializeWorkspace(createDefaultWorkspace('task-008-second'));
    const storage = createMemoryStorage({
      [WORKSPACE_STORAGE_KEY]: first,
      'expenseflow.workspace.other-origin': second,
    });
    const adapter = new WorkspaceStorage({
      lockManager: createLockManager(),
      storage,
    });
    const listeners = new Map();
    const fakeWindow = {
      addEventListener(name, listener) {
        listeners.set(name, listener);
      },
      removeEventListener(name) {
        listeners.delete(name);
      },
    };
    const reads = [];
    const unsubscribe = adapter.subscribe((result) => {
      reads.push(result.workspace.workspaceId);
    }, fakeWindow);

    storage.setItem(
      WORKSPACE_STORAGE_KEY,
      serializeWorkspace(createDefaultWorkspace('task-008-refreshed')),
    );
    listeners.get('storage')({ key: 'expenseflow.workspace.other-origin' });
    listeners.get('storage')({ key: WORKSPACE_STORAGE_KEY });

    expect(reads).toEqual(['task-008-refreshed']);
    expect(adapter.read().workspace.workspaceId).toBe('task-008-refreshed');

    unsubscribe();
    expect(listeners.has('storage')).toBe(false);
  });
});
