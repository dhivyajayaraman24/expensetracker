import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  LayoutDashboard,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Tags,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';

import { Categories } from '../modules/Categories.jsx';
import { Analytics } from '../modules/Analytics.jsx';
import { Budgets } from '../modules/Budgets.jsx';
import { Dashboard } from '../modules/Dashboard.jsx';
import { formatCurrency } from '../modules/dashboardModel.js';
import { Settings as SettingsModule } from '../modules/Settings.jsx';
import { Transactions } from '../modules/Transactions.jsx';
import { STORAGE_STATUSES } from '../workspace/storage.js';
import { useWorkspace } from '../workspace/useWorkspace.js';
import { TransactionEditor } from './TransactionEditor.jsx';
import { Notifications } from './Notifications.jsx';
import { RecoveryNotice } from './RecoveryNotice.jsx';
import { joinClasses } from './classNames.js';
import { Badge, Button, Card, Notice, PendingLabel } from './primitives.jsx';

const destinations = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', Icon: ReceiptText },
  { id: 'categories', label: 'Categories', Icon: Tags },
  { id: 'budgets', label: 'Budgets', Icon: Wallet },
  { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

function getStorageNotice(status, error) {
  if (status === STORAGE_STATUSES.INVALID) {
    return {
      tone: 'error',
      title: 'Workspace recovery needed',
      message:
        'Stored workspace data is unreadable or unsupported. Export recovery data before resetting.',
    };
  }

  if (status === STORAGE_STATUSES.READ_BLOCKED) {
    return {
      tone: 'error',
      title: 'Storage is blocked',
      message: error?.message ?? 'Browser storage could not be read.',
    };
  }

  if (status === STORAGE_STATUSES.READ_ONLY_MISSING_LOCK) {
    return {
      tone: 'warning',
      title: 'Read-only workspace',
      message:
        'Exclusive Web Locks are unavailable, so this browser can view data but cannot save changes.',
    };
  }

  if (status === STORAGE_STATUSES.WRITE_FAILED) {
    return {
      tone: 'warning',
      title: 'Last save failed',
      message: error?.message ?? 'The committed workspace was preserved.',
    };
  }

  return null;
}

function PlaceholderModule({ activeDestination, onNavigateDashboard }) {
  const destination = destinations.find((item) => item.id === activeDestination);
  const Icon = destination?.Icon ?? LayoutDashboard;

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Badge tone="blue">Workspace module</Badge>
          <h2
            className="mt-3 font-heading text-4xl font-semibold text-text"
            id="workspace-heading"
            tabIndex="-1"
          >
            {destination?.label ?? 'Workspace'}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            This destination is wired into the shell and ready for its feature
            task. Dashboard data stays local and is not written to the URL.
          </p>
        </div>
        <Icon aria-hidden="true" className="h-6 w-6 text-action" />
      </div>
      <div className="mt-6">
        <Button onClick={onNavigateDashboard} variant="secondary">
          Back to Dashboard
        </Button>
      </div>
    </Card>
  );
}

export function WorkspaceShell({ initialDestination = 'dashboard' }) {
  const {
    commands,
    error,
    mutationSupported,
    rawText,
    status,
    today,
    workspace,
  } = useWorkspace();
  const [activeDestination, setActiveDestination] = useState(initialDestination);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [isThemePending, setIsThemePending] = useState(false);
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState([]);
  const [toasts, setToasts] = useState([]);
  const mainRef = useRef(null);
  const theme = workspace?.preferences.theme ?? 'light';
  const currency = workspace?.preferences.currency ?? 'USD';
  const storageNotice = status === STORAGE_STATUSES.INVALID
    ? null
    : getStorageNotice(status, error);
  const notices = [
    ...(storageNotice && !dismissedNoticeIds.includes(`storage-${status}`)
      ? [{ id: `storage-${status}`, ...storageNotice }]
      : []),
    ...toasts,
  ];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  const showToast = (toast) => {
    const id = `${toast.title}-${Date.now()}`;
    setToasts((current) => [...current, { id, ...toast }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 4200);
  };

  const focusMainHeading = () => {
    window.requestAnimationFrame(() => {
      mainRef.current?.scrollIntoView({ block: 'start' });
      document.getElementById('workspace-heading')?.focus();
    });
  };

  const navigate = (destinationId) => {
    setActiveDestination(destinationId);
    focusMainHeading();
  };

  const toggleTheme = async () => {
    if (!workspace || !mutationSupported || isThemePending) {
      return;
    }

    setIsThemePending(true);

    try {
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      const result = await commands.updatePreferences(
        workspace.preferences.revision,
        { theme: nextTheme },
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        showToast({
          tone: 'success',
          title: 'Theme saved',
          message: `${nextTheme === 'dark' ? 'Moon' : 'Sun'} theme is now active.`,
        });
      } else {
        showToast({
          tone: 'warning',
          title: 'Theme not saved',
          message: 'The committed preference did not change. Try again after recovery.',
        });
      }
    } catch (saveError) {
      showToast({
        tone: 'error',
        title: 'Theme not saved',
        message: saveError.message,
      });
    } finally {
      setIsThemePending(false);
    }
  };

  const openTransactionEditor = (transaction = null) => {
    setEditingTransaction(transaction);
    setIsEditorOpen(true);
  };

  const closeTransactionEditor = () => {
    setIsEditorOpen(false);
    setEditingTransaction(null);
  };

  const saveTransaction = async (payload, options) => {
    if (!workspace) {
      throw new Error('Workspace is unavailable.');
    }

    const result = payload.expectedRevision
      ? await commands.updateTransaction(
        payload.id,
        payload.expectedRevision,
        payload.values,
        {
          ...options,
          expectedWorkspaceId: workspace.workspaceId,
        },
      )
      : await commands.addTransaction(
        {
          id: payload.id,
          ...payload.values,
        },
        {
          ...options,
          expectedWorkspaceId: workspace.workspaceId,
        },
      );

    if (result.status === STORAGE_STATUSES.READY) {
      showToast({
        tone: 'success',
        title: payload.expectedRevision ? 'Transaction updated' : 'Transaction saved',
        message: 'Dashboard totals were updated from committed data.',
      });
    }

    return result;
  };

  const deleteTransaction = async (transaction, label) => {
    if (!workspace) {
      showToast({
        tone: 'error',
        title: 'Delete unavailable',
        message: 'Workspace is unavailable.',
      });
      return;
    }

    const signedAmount = formatCurrency(
      transaction.type === 'income' ? transaction.amount : -transaction.amount,
      currency,
      'always',
    );
    const confirmed = window.confirm(
      `Delete ${label} from ${transaction.date} for ${signedAmount}?`,
    );

    if (!confirmed) {
      return;
    }

    try {
      const result = await commands.deleteTransaction(
        transaction.id,
        transaction.revision,
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        showToast({
          tone: 'success',
          title: 'Transaction deleted',
          message: 'Dashboard totals were updated from committed data.',
        });
      } else {
        showToast({
          tone: 'warning',
          title: 'Transaction not deleted',
          message: 'The committed record was preserved. Try again after recovery.',
        });
      }
    } catch (deleteError) {
      showToast({
        tone: 'error',
        title: 'Transaction not deleted',
        message: deleteError.message,
      });
    }
  };

  const handleDismiss = (noticeId) => {
    if (noticeId.startsWith('storage-')) {
      setDismissedNoticeIds((current) => [...current, noticeId]);
    } else {
      setToasts((current) => current.filter((toast) => toast.id !== noticeId));
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-text transition-colors duration-200">
      <a className="skip-link" href="#workspace-main">
        Skip to main
      </a>
      <div className="mx-auto grid min-h-screen w-full max-w-[1200px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[236px_1fr] lg:px-8">
        <aside className="lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
          <div className="grid gap-4 rounded-md border border-line bg-surface p-4">
            <div>
              <p className="font-heading text-2xl font-semibold text-text">ExpenseFlow</p>
              <p className="mt-1 text-sm font-semibold text-action">Workspace</p>
            </div>
            <nav aria-label="Workspace destinations">
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
                {destinations.map(({ Icon, id, label }) => {
                  const isActive = activeDestination === id;

                  return (
                    <li key={id}>
                      <button
                        aria-current={isActive ? 'page' : undefined}
                        className={joinClasses(
                          'relative flex h-11 w-full items-center gap-3 rounded-md border px-3 text-left text-sm font-semibold transition duration-200 ease-out',
                          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action',
                          isActive
                            ? 'border-action bg-green-soft text-action'
                            : 'border-transparent text-muted hover:bg-soft hover:text-text',
                        )}
                        onClick={() => navigate(id)}
                        type="button"
                      >
                        {isActive ? (
                          <span className="absolute left-0 top-2 h-7 w-1 rounded-r-full bg-action" />
                        ) : null}
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="rounded-md border border-line bg-canvas p-3 text-xs leading-5 text-muted">
              <p className="font-semibold text-text">Browser-local workspace</p>
              <p className="mt-1 break-all">
                {rawText ? 'Saved in this browser' : 'Created on first save'}
              </p>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="mb-6 flex flex-col gap-3 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-muted">Workspace / {activeDestination}</p>
              <p className="mt-1 text-sm text-muted">No account, telemetry or URL data.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="green">{currency}</Badge>
              <Button
                disabled={isThemePending || !workspace || !mutationSupported}
                onClick={toggleTheme}
                variant="secondary"
              >
                {theme === 'dark' ? (
                  <Moon aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Sun aria-hidden="true" className="h-4 w-4" />
                )}
                <PendingLabel isPending={isThemePending} pendingText="Saving">
                  {theme === 'dark' ? 'Moon' : 'Sun'} theme
                </PendingLabel>
              </Button>
            </div>
          </header>

          {storageNotice ? (
            <div className="mb-6">
              <Notice title={storageNotice.title} tone={storageNotice.tone}>
                {storageNotice.message}
              </Notice>
            </div>
          ) : null}

          {status === STORAGE_STATUSES.INVALID ? (
            <RecoveryNotice
              commands={commands}
              mutationSupported={mutationSupported}
              onNotify={showToast}
              rawText={rawText}
            />
          ) : null}

          <motion.main
            animate={{ opacity: 1, y: 0 }}
            className="pb-10"
            id="workspace-main"
            initial={{ opacity: 0, y: 8 }}
            key={activeDestination}
            ref={mainRef}
            transition={{ duration: 0.22 }}
          >
            {activeDestination === 'dashboard' ? (
              <Dashboard
                onAddTransaction={() => openTransactionEditor()}
                onNavigate={navigate}
              />
            ) : activeDestination === 'transactions' ? (
              <Transactions
                onAddTransaction={() => openTransactionEditor()}
                onDeleteTransaction={deleteTransaction}
                onEditTransaction={openTransactionEditor}
              />
            ) : activeDestination === 'categories' ? (
              <Categories onNotify={showToast} />
            ) : activeDestination === 'budgets' ? (
              <Budgets onNotify={showToast} />
            ) : activeDestination === 'analytics' ? (
              <Analytics />
            ) : activeDestination === 'settings' ? (
              <SettingsModule onNotify={showToast} />
            ) : (
              <PlaceholderModule
                activeDestination={activeDestination}
                onNavigateDashboard={() => navigate('dashboard')}
              />
            )}
          </motion.main>
        </div>
      </div>

      <TransactionEditor
        categories={workspace?.categories ?? []}
        currency={currency}
        isOpen={isEditorOpen}
        onClose={closeTransactionEditor}
        onNavigateCategories={() => navigate('categories')}
        onSubmit={saveTransaction}
        today={today}
        transaction={editingTransaction}
      />
      <Notifications notices={notices} onDismiss={handleDismiss} />
    </div>
  );
}
