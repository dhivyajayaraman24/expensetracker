import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PiggyBank, Save, X } from 'lucide-react';
import { motion } from 'motion/react';

import { BudgetCard } from '../ui/BudgetCard.jsx';
import { MonthPicker } from '../ui/MonthPicker.jsx';
import { formatReviewMonth, getReviewMonths } from '../ui/monthReview.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  PendingLabel,
  TextInput,
} from '../ui/primitives.jsx';
import { isValidMonth } from '../workspace/calendar.js';
import { deriveWorkspace } from '../workspace/domain.js';
import { formatMoney, parseMoneyText } from '../workspace/money.js';
import { STORAGE_STATUSES } from '../workspace/storage.js';
import { useWorkspace } from '../workspace/useWorkspace.js';

function sortByName(categories) {
  return [...categories].sort((left, right) => left.name.localeCompare(right.name));
}

function getEarliestReviewMonth(workspace, currentMonth) {
  const months = [
    currentMonth,
    ...workspace.transactions.map((transaction) => transaction.date.slice(0, 7)),
    ...workspace.budgets.flatMap((budget) => (
      budget.changes.map((change) => change.month)
    )),
  ].filter(isValidMonth);

  return months.sort()[0] ?? currentMonth;
}

function getBudgetTimeline(workspace, categoryId) {
  return workspace.budgets.find((budget) => budget.categoryId === categoryId) ?? null;
}

function getFocusableElements(container) {
  if (!container) {
    return [];
  }

  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

function BudgetDialog({
  category,
  currency,
  initialLimit,
  isOpen,
  onClose,
  onSubmit,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const amountRef = useRef(null);
  const [amount, setAmount] = useState(() => (
    initialLimit ? formatMoney(initialLimit) : ''
  ));
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    openerRef.current = document.activeElement;
    const focusTimer = window.setTimeout(() => {
      amountRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      openerRef.current?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen || !category) {
    return null;
  }

  const closeDialog = () => {
    if (!isPending) {
      onClose();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = getFocusableElements(dialogRef.current);

    if (focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isPending) {
      return;
    }

    let limit;

    try {
      limit = parseMoneyText(amount.trim());
    } catch (parseError) {
      setError(parseError.message);
      amountRef.current?.focus();
      return;
    }

    setIsPending(true);
    setError('');
    setFormError('');

    try {
      await onSubmit(category, limit);
      onClose();
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setIsPending(false);
    }
  };

  const dialog = (
    <div
      aria-labelledby={titleId}
      aria-modal="true"
      className="fixed inset-0 z-40 grid place-items-center bg-black/35 p-4"
      onKeyDown={handleKeyDown}
      role="dialog"
    >
      <motion.div
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-lg rounded-md border border-line bg-surface p-5 shadow-2xl"
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        ref={dialogRef}
        transition={{ duration: 0.22 }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-action">
              {currency}
            </p>
            <h2 className="font-heading text-2xl font-semibold text-text" id={titleId}>
              {initialLimit ? 'Edit monthly limit' : 'Set monthly limit'}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              {category.name} must remain an expense category before saving.
            </p>
          </div>
          <IconButton label="Close budget editor" onClick={closeDialog}>
            <X aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        </div>

        <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
          {formError ? (
            <p className="rounded-md border border-red-soft bg-red-soft px-3 py-2 text-sm text-red-strong">
              {formError}
            </p>
          ) : null}

          <Field
            error={error}
            hint={`Enter a positive monthly limit in ${currency} with up to two decimal places.`}
            id="budget-limit"
            label="Monthly limit"
          >
            <TextInput
              error={error}
              id="budget-limit"
              inputMode="decimal"
              onChange={(event) => {
                setAmount(event.target.value);
                setError('');
                setFormError('');
              }}
              placeholder="250.00"
              ref={amountRef}
              value={amount}
            />
          </Field>

          <div className="flex flex-wrap justify-end gap-2">
            <Button disabled={isPending} onClick={closeDialog} variant="secondary">
              Cancel
            </Button>
            <Button disabled={isPending} type="submit" variant="primary">
              <PendingLabel isPending={isPending} pendingText="Saving">
                <Save aria-hidden="true" className="h-4 w-4" />
                Save limit
              </PendingLabel>
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );

  return createPortal(dialog, document.body);
}

export function Budgets({ onNotify }) {
  const { commands, currentMonth, workspace } = useWorkspace();
  const [selectedMonthOverride, setSelectedMonthOverride] = useState('');
  const [dialogCategoryId, setDialogCategoryId] = useState('');
  const [isPendingCategoryId, setIsPendingCategoryId] = useState('');

  if (!workspace) {
    return (
      <Card className="p-6">
        <EmptyState title="Workspace unavailable">
          Use the recovery notice to restore or reset the local workspace.
        </EmptyState>
      </Card>
    );
  }

  const currency = workspace.preferences.currency;
  const selectedMonth = selectedMonthOverride || currentMonth;
  const isHistorical = selectedMonth !== currentMonth;
  const earliestMonth = getEarliestReviewMonth(workspace, currentMonth);
  const reviewMonths = getReviewMonths(currentMonth, earliestMonth);
  const selectors = deriveWorkspace(workspace, selectedMonth);
  const expenseCategories = sortByName(
    workspace.categories.filter((category) => category.type === 'expense'),
  );
  const dialogCategory = expenseCategories.find((category) => (
    category.id === dialogCategoryId
  )) ?? null;
  const dialogTimeline = dialogCategory
    ? getBudgetTimeline(workspace, dialogCategory.id)
    : null;
  const dialogMatch = dialogCategory
    ? selectors.budgetMatches[dialogCategory.id]
    : null;
  const dialogInitialLimit = dialogMatch?.limit ?? dialogTimeline?.changes.at(-1)?.limit ?? null;

  const selectMonth = (month) => {
    if (!isValidMonth(month) || month > currentMonth) {
      return;
    }

    setSelectedMonthOverride(month === currentMonth ? '' : month);
  };

  const closeDialog = () => setDialogCategoryId('');

  const saveBudget = async (category, limit) => {
    if (category.type !== 'expense') {
      throw new Error('Budget must target an expense category.');
    }

    const timeline = getBudgetTimeline(workspace, category.id);
    const options = {
      expectedMonth: currentMonth,
      expectedWorkspaceId: workspace.workspaceId,
    };
    const result = timeline
      ? await commands.updateBudget(
        category.id,
        timeline.revision,
        { month: currentMonth, limit },
        options,
      )
      : await commands.createBudget(
        { categoryId: category.id, month: currentMonth, limit },
        {
          ...options,
          expectedCategoryRevision: category.revision,
        },
      );

    if (result.status !== STORAGE_STATUSES.READY) {
      throw new Error('The budget could not be saved. Try again after recovery.');
    }

    onNotify?.({
      tone: 'success',
      title: 'Budget saved',
      message: `${category.name} carries forward from ${formatReviewMonth(currentMonth)}.`,
    });
  };

  const stopBudget = async (category) => {
    const timeline = getBudgetTimeline(workspace, category.id);

    if (!timeline) {
      return;
    }

    const confirmed = window.confirm(
      `Stop ${category.name} budget from ${formatReviewMonth(currentMonth)} onward? Earlier month limits stay available for review.`,
    );

    if (!confirmed) {
      return;
    }

    setIsPendingCategoryId(category.id);

    try {
      const result = await commands.stopBudget(
        category.id,
        timeline.revision,
        currentMonth,
        {
          expectedMonth: currentMonth,
          expectedWorkspaceId: workspace.workspaceId,
        },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        onNotify?.({
          tone: 'success',
          title: 'Budget stopped',
          message: 'Current and later limits were removed; earlier history was retained if present.',
        });
      } else {
        onNotify?.({
          tone: 'warning',
          title: 'Budget not stopped',
          message: 'The committed budget was preserved. Try again after recovery.',
        });
      }
    } catch (error) {
      onNotify?.({
        tone: 'error',
        title: 'Budget not stopped',
        message: error.message,
      });
    } finally {
      setIsPendingCategoryId('');
    }
  };

  const deleteBudgetHistory = async (category) => {
    const timeline = getBudgetTimeline(workspace, category.id);

    if (!timeline) {
      return;
    }

    const confirmed = window.confirm(
      `Delete all budget history for ${category.name}? This removes budget limits only. Transactions stay unchanged.`,
    );

    if (!confirmed) {
      return;
    }

    setIsPendingCategoryId(category.id);

    try {
      const result = await commands.deleteBudgetHistory(
        category.id,
        timeline.revision,
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        onNotify?.({
          tone: 'success',
          title: 'Budget history deleted',
          message: `${category.name} limits were removed. Transactions were not changed.`,
        });
      } else {
        onNotify?.({
          tone: 'warning',
          title: 'Budget history not deleted',
          message: 'The committed budget history was preserved. Try again after recovery.',
        });
      }
    } catch (error) {
      onNotify?.({
        tone: 'error',
        title: 'Budget history not deleted',
        message: error.message,
      });
    } finally {
      setIsPendingCategoryId('');
    }
  };

  const cards = expenseCategories.map((category) => {
    const timeline = getBudgetTimeline(workspace, category.id);
    const match = selectors.budgetMatches[category.id];

    return {
      budget: {
        effectiveMonth: match?.effectiveMonth ?? null,
        hasTimeline: Boolean(timeline),
        limit: match?.limit ?? null,
        revision: timeline?.revision ?? null,
      },
      category,
      spent: selectors.spendingByCategory[category.id] ?? 0,
    };
  });

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone={isHistorical ? 'blue' : 'green'}>
            {isHistorical ? 'Historical period' : 'Current period'}
          </Badge>
          <h2
            className="mt-3 font-heading text-4xl font-semibold text-text sm:text-5xl"
            id="workspace-heading"
            tabIndex="-1"
          >
            Spending limits
          </h2>
        </div>
        <div className="w-full sm:max-w-sm">
          <MonthPicker
            currentMonth={currentMonth}
            months={reviewMonths}
            onChange={selectMonth}
            selectedMonth={selectedMonth}
          />
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-muted">Review month</p>
            <h3 className="font-heading text-2xl font-semibold text-text">
              {formatReviewMonth(selectedMonth)}
            </h3>
          </div>
          <Badge tone={isHistorical ? 'blue' : 'green'}>
            {isHistorical ? 'Read-only historical review' : 'Editable current month'}
          </Badge>
        </div>
      </Card>

      {expenseCategories.length === 0 ? (
        <EmptyState title="No expense categories">
          Add an expense category before setting monthly spending limits.
        </EmptyState>
      ) : (
        <section
          aria-label="Budget cards"
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {cards.map(({ budget, category, spent }) => (
            <BudgetCard
              budget={budget}
              category={category}
              currency={currency}
              isEditable={!isHistorical && isPendingCategoryId === ''}
              isHistorical={isHistorical}
              key={category.id}
              onDeleteHistory={deleteBudgetHistory}
              onEdit={(item) => setDialogCategoryId(item.id)}
              onSet={(item) => setDialogCategoryId(item.id)}
              onStop={stopBudget}
              selectedMonth={selectedMonth}
              spent={spent}
            />
          ))}
        </section>
      )}

      <div className="rounded-md border border-blue-soft bg-blue-soft px-4 py-3 text-sm leading-6 text-blue-strong">
        <div className="flex gap-2">
          <PiggyBank aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
          <p>
            Expense changes recalculate actual spend for their transaction month.
            Budget changes affect the current month forward without rewriting prior months.
          </p>
        </div>
      </div>

      <BudgetDialog
        category={dialogCategory}
        currency={currency}
        initialLimit={dialogInitialLimit}
        isOpen={Boolean(dialogCategory)}
        key={`${dialogCategoryId}:${dialogInitialLimit ?? 'none'}`}
        onClose={closeDialog}
        onSubmit={saveBudget}
      />
    </div>
  );
}
