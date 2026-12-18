import {
  WORKSPACE_LOCK_NAME,
  WORKSPACE_STORAGE_KEY,
  cloneWorkspace,
  createDefaultWorkspace,
  parseWorkspaceJson,
  serializeWorkspace,
  validateWorkspaceSnapshot,
} from './schema.js';

export const STORAGE_STATUSES = {
  MISSING: 'missing',
  READY: 'ready',
  READ_BLOCKED: 'read_blocked',
  INVALID: 'unreadable_or_unsupported',
  READ_ONLY_MISSING_LOCK: 'missing_lock_read_only',
  WRITE_FAILED: 'write_failed',
};

function getLockManager(globalScope = globalThis) {
  return globalScope.navigator?.locks ?? null;
}

function createSnapshotResult(
  status,
  workspace,
  rawText = null,
  error = null,
  mutationSupported = false,
) {
  return {
    status,
    workspace: workspace ? cloneWorkspace(workspace) : null,
    rawText,
    error,
    mutationSupported,
  };
}

export class WorkspaceStorage {
  constructor({
    storage = globalThis.localStorage,
    lockManager = getLockManager(),
    storageKey = WORKSPACE_STORAGE_KEY,
    lockName = WORKSPACE_LOCK_NAME,
    createWorkspace = createDefaultWorkspace,
  } = {}) {
    this.storage = storage;
    this.lockManager = lockManager;
    this.storageKey = storageKey;
    this.lockName = lockName;
    this.createWorkspace = createWorkspace;
    this.committed = null;
    this.rawText = null;
  }

  isMutationSupported() {
    return Boolean(this.lockManager?.request);
  }

  read() {
    let rawText;
    const mutationSupported = this.isMutationSupported();

    try {
      rawText = this.storage.getItem(this.storageKey);
    } catch (error) {
      return createSnapshotResult(
        STORAGE_STATUSES.READ_BLOCKED,
        null,
        null,
        error,
        mutationSupported,
      );
    }

    if (rawText === null) {
      const workspace = this.createWorkspace();
      this.committed = cloneWorkspace(workspace);
      this.rawText = null;

      return createSnapshotResult(
        STORAGE_STATUSES.MISSING,
        workspace,
        null,
        null,
        mutationSupported,
      );
    }

    try {
      const workspace = parseWorkspaceJson(rawText);
      this.committed = cloneWorkspace(workspace);
      this.rawText = rawText;

      if (!mutationSupported) {
        return createSnapshotResult(
          STORAGE_STATUSES.READ_ONLY_MISSING_LOCK,
          workspace,
          rawText,
          null,
          mutationSupported,
        );
      }

      return createSnapshotResult(
        STORAGE_STATUSES.READY,
        workspace,
        rawText,
        null,
        mutationSupported,
      );
    } catch (error) {
      this.rawText = rawText;

      return createSnapshotResult(
        STORAGE_STATUSES.INVALID,
        null,
        rawText,
        error,
        mutationSupported,
      );
    }
  }

  async mutate(
    command,
    {
      expectedWorkspaceId,
      expectedRawText = null,
      requireRawTextMatch = false,
    } = {},
  ) {
    if (!this.isMutationSupported()) {
      throw new Error('Exclusive Web Locks are unavailable; workspace is read-only.');
    }

    return this.lockManager.request(this.lockName, { mode: 'exclusive' }, async () => {
      const latestRead = this.read();

      if (
        latestRead.status !== STORAGE_STATUSES.MISSING
        && latestRead.status !== STORAGE_STATUSES.READY
        && latestRead.status !== STORAGE_STATUSES.READ_ONLY_MISSING_LOCK
      ) {
        throw new Error('Workspace is not writable until it is readable.');
      }

      const latest = latestRead.workspace;

      if (
        expectedWorkspaceId
        && latest.workspaceId !== expectedWorkspaceId
      ) {
        throw new Error('Workspace was reset or cleared. Reload and review.');
      }

      if (requireRawTextMatch && latestRead.rawText !== expectedRawText) {
        throw new Error('Workspace changed before save. Reload and review.');
      }

      const candidate = validateWorkspaceSnapshot(command(cloneWorkspace(latest)));
      const serialized = serializeWorkspace(candidate);

      try {
        this.storage.setItem(this.storageKey, serialized);
      } catch (error) {
        return {
          status: STORAGE_STATUSES.WRITE_FAILED,
          workspace: this.committed ? cloneWorkspace(this.committed) : null,
          rawText: this.rawText,
          error,
          mutationSupported: true,
        };
      }

      this.committed = cloneWorkspace(candidate);
      this.rawText = serialized;

      return createSnapshotResult(
        STORAGE_STATUSES.READY,
        candidate,
        serialized,
        null,
        true,
      );
    });
  }

  async reset({ expectedRawText }) {
    if (!this.isMutationSupported()) {
      throw new Error('Exclusive Web Locks are unavailable; workspace is read-only.');
    }

    return this.lockManager.request(this.lockName, { mode: 'exclusive' }, async () => {
      let rawText;

      try {
        rawText = this.storage.getItem(this.storageKey);
      } catch (error) {
        return createSnapshotResult(
          STORAGE_STATUSES.READ_BLOCKED,
          null,
          null,
          error,
          true,
        );
      }

      if (rawText !== expectedRawText) {
        throw new Error('Workspace changed before reset. Reload and review.');
      }

      this.storage.removeItem(this.storageKey);
      this.committed = null;
      this.rawText = null;

      return this.read();
    });
  }

  subscribe(onChange, windowObject = globalThis.window) {
    if (!windowObject?.addEventListener) {
      return () => {};
    }

    const handleStorage = (event) => {
      if (event.key === this.storageKey || event.key === null) {
        onChange(this.read());
      }
    };

    windowObject.addEventListener('storage', handleStorage);

    return () => {
      windowObject.removeEventListener('storage', handleStorage);
    };
  }
}

export function createWorkspaceStorage(options) {
  return new WorkspaceStorage(options);
}
