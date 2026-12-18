import {
  CircleStop,
  History,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

import { formatCurrency } from '../modules/dashboardModel.js';
import { getBudgetStatusLabel } from '../workspace/domain.js';
import { Badge, Button, IconButton } from './primitives.jsx';

function getBudgetStatus(spent, limit) {
  const label = getBudgetStatusLabel(spent, limit);

  if (limit === null) {
    return {
      label,
      tone: 'neutral',
    };
  }

  if (label === 'Below limit') {
    return {
      label,
      tone: 'green',
    };
  }

  if (label === 'Limit reached') {
    return {
      label,
      tone: 'amber',
    };
  }

  return {
    label,
    tone: 'red',
  };
}

export function BudgetCard({
  budget,
  category,
  currency,
  isEditable,
  isHistorical,
  onDeleteHistory,
  onEdit,
  onSet,
  onStop,
  selectedMonth,
  spent,
}) {
  const prefersReducedMotion = useReducedMotion();
  const limit = budget?.limit ?? null;
  const status = getBudgetStatus(spent, limit);
  const percentage = limit ? Math.floor((spent / limit) * 100) : 0;
  const clampedPercentage = Math.min(percentage, 100);
  const delta = limit === null ? 0 : Math.abs(limit - spent);
  const deltaLabel = limit === null
    ? 'No active limit for this month'
    : spent <= limit
      ? `${formatCurrency(delta, currency)} remaining`
      : `${formatCurrency(delta, currency)} over`;
  const accessibleText = limit === null
    ? `${category.name} has no active budget limit in ${selectedMonth}. Spending is ${formatCurrency(spent, currency)}.`
    : `${category.name} spent ${formatCurrency(spent, currency)} of ${formatCurrency(limit, currency)} in ${selectedMonth}. ${status.label}. ${deltaLabel}.`;

  return (
    <article
      aria-label={accessibleText}
      className="grid min-h-[19rem] gap-4 rounded-md border border-line bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <Badge tone={status.tone}>{status.label}</Badge>
            {isHistorical ? <Badge tone="blue">Historical</Badge> : null}
            {budget?.effectiveMonth ? (
              <Badge tone="neutral">Since {budget.effectiveMonth}</Badge>
            ) : null}
          </div>
          <h3 className="mt-3 break-words font-heading text-2xl font-semibold text-text">
            {category.name}
          </h3>
        </div>
        <span className="rounded-md bg-soft p-2 text-action">
          <PiggyBank aria-hidden="true" className="h-5 w-5" />
        </span>
      </div>

      <div className="grid gap-2">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-muted">Spend of limit</p>
            <p className="money mt-1 text-2xl font-semibold text-text">
              {formatCurrency(spent, currency)}
            </p>
          </div>
          <p className="money text-sm font-semibold text-muted">
            {limit === null ? 'No limit' : `of ${formatCurrency(limit, currency)}`}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="h-3 overflow-hidden rounded-full bg-soft"
        >
          <motion.div
            animate={{ width: `${clampedPercentage}%` }}
            className="h-full rounded-full bg-action"
            initial={{ width: prefersReducedMotion ? `${clampedPercentage}%` : '0%' }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
          />
        </div>
        <p className="text-sm leading-6 text-muted">
          {limit === null ? 'History is retained for review.' : deltaLabel}
          {limit !== null ? ` Actual progress is ${percentage}%.` : ''}
        </p>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-muted">
          <History aria-hidden="true" className="h-4 w-4" />
          <span>{budget?.hasTimeline ? 'History managed' : 'No history yet'}</span>
        </div>
        {isEditable ? (
          <div className="flex flex-wrap justify-end gap-2">
            {limit === null ? (
              <Button onClick={() => onSet(category)} variant="primary">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Set budget
              </Button>
            ) : (
              <>
                <IconButton label={`Edit ${category.name} budget`} onClick={() => onEdit(category)}>
                  <Pencil aria-hidden="true" className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={`Stop ${category.name} budget`}
                  onClick={() => onStop(category)}
                  variant="danger"
                >
                  <CircleStop aria-hidden="true" className="h-4 w-4" />
                </IconButton>
              </>
            )}
            {budget?.hasTimeline ? (
              <IconButton
                label={`Delete all ${category.name} budget history`}
                onClick={() => onDeleteHistory(category)}
                variant="danger"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </IconButton>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
