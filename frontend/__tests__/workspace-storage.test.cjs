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

function createThrowingStorage() {
  const storage = createMemoryStorage();

  return {
    ...storage,
    setItem() {
      throw new Error('quota exceeded');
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

describe('workspace LocalStorage adapter', () => {
  test('restores valid snapshots and missing storage yields starter data only', () => {
    const {
      WORKSPACE_STORAGE_KEY,
      createDefaultWorkspace,
      serializeWorkspace,
    } = require('../src/workspace/schema.js');
    const { WorkspaceStorage, STORAGE_STATUSES } = require(
      '../src/workspace/storage.js',
    );

    const missingAdapter = new WorkspaceStorage({
      storage: createMemoryStorage(),
      lockManager: createLockManager(),
      createWorkspace: () => createDefaultWorkspace('workspace-missing'),
    });
    const missing = missingAdapter.read();

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-001
     * acceptance_criterion: AC-001
     * Verifies a missing LocalStorage key produces only starter categories,
     * no transactions, no budgets, and USD/light preferences.
     */
    expect(missing.status).toBe(STORAGE_STATUSES.MISSING);
    expect(missing.workspace.workspaceId).toBe('workspace-missing');
    expect(missing.workspace.transactions).toEqual([]);
    expect(missing.workspace.budgets).toEqual([]);
    expect(missing.workspace.categories.map((category) => category.id)).toEqual([
      'food',
      'shopping',
      'travel',
      'bills',
      'salary',
    ]);
    expect(missing.workspace.preferences).toEqual({
      revision: 6,
      currency: 'USD',
      theme: 'light',
    });

    const savedWorkspace = {
      ...createDefaultWorkspace('workspace-saved'),
      revision: 7,
      transactions: [
        {
          id: 'tx-1',
          revision: 7,
          type: 'expense',
          amount: 1299,
          date: '2026-12-18',
          categoryId: 'food',
          description: 'Lunch',
        },
      ],
    };
    const rawSnapshot = serializeWorkspace(savedWorkspace);
    const restoredAdapter = new WorkspaceStorage({
      storage: createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: rawSnapshot }),
      lockManager: createLockManager(),
    });
    const restored = restoredAdapter.read();

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-001
     * acceptance_criterion: AC-001
     * Verifies a valid committed snapshot is parsed and restored on reload.
     */
    expect(restored.status).toBe(STORAGE_STATUSES.READY);
    expect(restored.workspace.workspaceId).toBe('workspace-saved');
    expect(restored.workspace.transactions).toEqual(savedWorkspace.transactions);
  });

  test('conflicts, failed writes, and unreadable data protect committed records', async () => {
    const {
      WORKSPACE_STORAGE_KEY,
      createDefaultWorkspace,
      serializeWorkspace,
    } = require('../src/workspace/schema.js');
    const { addTransaction, updateTransaction } = require(
      '../src/workspace/domain.js',
    );
    const { WorkspaceStorage, STORAGE_STATUSES } = require(
      '../src/workspace/storage.js',
    );

    const baseWorkspace = addTransaction(createDefaultWorkspace('workspace-1'), {
      id: 'tx-1',
      type: 'expense',
      amount: 500,
      date: '2026-12-18',
      categoryId: 'food',
      description: 'Coffee',
    });
    const storage = createMemoryStorage({
      [WORKSPACE_STORAGE_KEY]: serializeWorkspace(baseWorkspace),
    });
    const adapter = new WorkspaceStorage({
      storage,
      lockManager: createLockManager(),
    });
    const committed = adapter.read();
    await adapter.mutate((latest) => (
      updateTransaction(latest, 'tx-1', baseWorkspace.transactions[0].revision, {
        amount: 600,
      })
    ), {
      expectedWorkspaceId: committed.workspace.workspaceId,
      expectedRawText: committed.rawText,
    });
    const unrelatedResult = await adapter.mutate((latest) => (
      addTransaction(latest, {
        id: 'tx-2',
        type: 'income',
        amount: 100000,
        date: '2026-12-18',
        categoryId: 'salary',
        description: 'Payday',
      })
    ), {
      expectedWorkspaceId: committed.workspace.workspaceId,
      expectedRawText: committed.rawText,
    });

    expect(unrelatedResult.workspace.transactions.map((item) => item.id)).toEqual([
      'tx-1',
      'tx-2',
    ]);

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-001
     * acceptance_criterion: AC-002
     * Verifies same-record stale edits reject against the latest revision,
     * leaving both committed and unrelated records intact.
     */
    await expect(adapter.mutate((latest) => (
      updateTransaction(latest, 'tx-1', baseWorkspace.transactions[0].revision, {
        amount: 750,
      })
    ), {
      expectedWorkspaceId: committed.workspace.workspaceId,
      expectedRawText: committed.rawText,
    })).rejects.toThrow('Transaction changed');

    const afterConflict = adapter.read();
    expect(afterConflict.workspace.transactions.map((item) => item.id)).toEqual([
      'tx-1',
      'tx-2',
    ]);
    expect(afterConflict.workspace.transactions[0].amount).toBe(600);

    const failingAdapter = new WorkspaceStorage({
      storage: createThrowingStorage(),
      lockManager: createLockManager(),
      createWorkspace: () => committed.workspace,
    });
    failingAdapter.read();
    const failedWrite = await failingAdapter.mutate((latest) => (
      addTransaction(latest, {
        id: 'tx-failed',
        type: 'expense',
        amount: 100,
        date: '2026-12-18',
        categoryId: 'food',
        description: '',
      })
    ));

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-001
     * acceptance_criterion: AC-002
     * Verifies quota/write failure reports unsaved and returns the last
     * committed snapshot instead of the failed candidate.
     */
    expect(failedWrite.status).toBe(STORAGE_STATUSES.WRITE_FAILED);
    expect(failedWrite.workspace.transactions.map((item) => item.id)).toEqual([
      'tx-1',
    ]);

    const invalidAdapter = new WorkspaceStorage({
      storage: createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: '{broken' }),
      lockManager: createLockManager(),
    });
    const invalidRead = invalidAdapter.read();

    /**
     * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
     * task_id: TASK-001
     * acceptance_criterion: AC-002
     * Verifies readable but invalid raw data is preserved and normal mutation
     * is blocked instead of silently replacing the workspace.
     */
    expect(invalidRead.status).toBe(STORAGE_STATUSES.INVALID);
    expect(invalidRead.rawText).toBe('{broken');
    await expect(invalidAdapter.mutate((latest) => latest)).rejects.toThrow(
      'Workspace is not writable',
    );
  });

  test('read-only, reset, subscription, and raw-sensitive save states are explicit', async () => {
    const {
      WORKSPACE_STORAGE_KEY,
      createDefaultWorkspace,
      serializeWorkspace,
    } = require('../src/workspace/schema.js');
    const { WorkspaceStorage, STORAGE_STATUSES } = require(
      '../src/workspace/storage.js',
    );

    const workspace = createDefaultWorkspace('workspace-lifecycle');
    const rawText = serializeWorkspace(workspace);
    const storage = createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: rawText });
    const readOnlyAdapter = new WorkspaceStorage({
      storage,
      lockManager: null,
    });

    expect(readOnlyAdapter.read().status).toBe(
      STORAGE_STATUSES.READ_ONLY_MISSING_LOCK,
    );
    await expect(readOnlyAdapter.mutate((latest) => latest)).rejects.toThrow(
      'read-only',
    );
    await expect(readOnlyAdapter.reset({ expectedRawText: rawText })).rejects.toThrow(
      'read-only',
    );

    const adapter = new WorkspaceStorage({
      storage,
      lockManager: createLockManager(),
    });
    const committed = adapter.read();

    storage.setItem(
      WORKSPACE_STORAGE_KEY,
      serializeWorkspace({
        ...workspace,
        revision: 7,
        preferences: {
          revision: 7,
          currency: 'GBP',
          theme: 'light',
        },
      }),
    );

    await expect(adapter.mutate((latest) => latest, {
      expectedWorkspaceId: committed.workspace.workspaceId,
      expectedRawText: committed.rawText,
      requireRawTextMatch: true,
    })).rejects.toThrow('changed before save');

    const listeners = new Map();
    const fakeWindow = {
      addEventListener(name, listener) {
        listeners.set(name, listener);
      },
      removeEventListener(name) {
        listeners.delete(name);
      },
    };
    const unsubscribe = adapter.subscribe(() => {}, fakeWindow);

    expect(listeners.has('storage')).toBe(true);
    listeners.get('storage')({ key: WORKSPACE_STORAGE_KEY });
    unsubscribe();
    expect(listeners.has('storage')).toBe(false);

    await expect(adapter.reset({ expectedRawText: rawText })).rejects.toThrow(
      'changed before reset',
    );
    const latest = adapter.read();
    const resetResult = await adapter.reset({ expectedRawText: latest.rawText });

    expect(resetResult.status).toBe(STORAGE_STATUSES.MISSING);
    expect(storage.getItem(WORKSPACE_STORAGE_KEY)).toBeNull();
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-007
   * acceptance_criterion: AC-011
   * Verifies recovery reset compares the captured invalid raw value under
   * lock and does not erase a repaired workspace written before reset.
   */
  test('stale recovery reset preserves repaired storage', async () => {
    const {
      WORKSPACE_STORAGE_KEY,
      createDefaultWorkspace,
      serializeWorkspace,
    } = require('../src/workspace/schema.js');
    const { WorkspaceStorage } = require('../src/workspace/storage.js');

    const storage = createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: '{broken' });
    const adapter = new WorkspaceStorage({
      storage,
      lockManager: createLockManager(),
    });
    const invalidRead = adapter.read();
    const repairedRawText = serializeWorkspace(
      createDefaultWorkspace('workspace-repaired'),
    );

    storage.setItem(WORKSPACE_STORAGE_KEY, repairedRawText);

    await expect(adapter.reset({
      expectedRawText: invalidRead.rawText,
    })).rejects.toThrow('changed before reset');
    expect(storage.getItem(WORKSPACE_STORAGE_KEY)).toBe(repairedRawText);
  });
});
