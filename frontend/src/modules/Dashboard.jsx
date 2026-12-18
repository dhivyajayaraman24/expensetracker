import {
  BarChart3,
  Landmark,
  PiggyBank,
  Plus,
  TrendingDown,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { motion } from 'motion/react';

import { useWorkspace } from '../workspace/useWorkspace.js';
import { Badge, Button, Card, EmptyState, MetricCard } from '../ui/primitives.jsx';
import { TransactionTable } from '../ui/TransactionTable.jsx';
import { buildDashboardModel, formatCurrency } from './dashboardModel.js';

function SpendingPanel({ model, onNavigate }) {
  if (model.spendingRows.length === 0) {
    return (
      <EmptyState
        action={(
          <Button onClick={() => onNavigate('analytics')} variant="secondary">
            <BarChart3 aria-hidden="true" className="h-4 w-4" />
            View analytics
          </Button>
        )}
        title="No spending to show"
      >
        Expense categories appear here once this month has committed spending.
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="rounded-md border border-green-soft bg-green-soft p-4">
        <p className="text-sm font-semibold text-green-strong">Top category</p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="font-heading text-2xl font-semibold text-text">
            {model.topSpending.label}
          </p>
          <p className="money text-lg font-semibold text-green-strong">
            {formatCurrency(model.topSpending.amount, model.currency)}
          </p>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted">
          {formatCurrency(model.topSpending.amount, model.currency)} of{' '}
          {formatCurrency(model.totals.expenses, model.currency)} total spending.
        </p>
      </div>

      <div className="grid gap-2">
        {model.spendingRows.slice(0, 5).map((row) => {
          const percentage = model.totals.expenses > 0
            ? Math.round((row.amount / model.totals.expenses) * 100)
            : 0;

          return (
            <div className="grid gap-2" key={row.categoryId}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-text">{row.label}</span>
                <span className="money text-muted">
                  {formatCurrency(row.amount, model.currency)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-soft">
                <motion.div
                  animate={{ width: `${percentage}%` }}
                  className="h-full rounded-full bg-action"
                  initial={{ width: 0 }}
                  transition={{ duration: 0.22 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <Button className="justify-self-end" onClick={() => onNavigate('analytics')} variant="ghost">
        View analytics
        <BarChart3 aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function Dashboard({ onAddTransaction, onNavigate }) {
  const { currentMonth, selectors, workspace } = useWorkspace();
  const currency = workspace?.preferences.currency ?? 'USD';

  if (!selectors || !workspace) {
    return (
      <Card className="p-6">
        <EmptyState title="Workspace unavailable">
          Use the recovery notice to restore or reset the local workspace.
        </EmptyState>
      </Card>
    );
  }

  const model = buildDashboardModel({ currency, currentMonth, selectors });
  const metricCards = [
    {
      detail: 'All time',
      icon: WalletCards,
      label: 'Balance',
      tone: 'green',
      value: formatCurrency(model.totals.balance, currency),
    },
    {
      detail: 'This month',
      icon: TrendingUp,
      label: 'Income',
      tone: 'blue',
      value: formatCurrency(model.totals.income, currency),
    },
    {
      detail: 'This month',
      icon: TrendingDown,
      label: 'Expenses',
      tone: 'red',
      value: formatCurrency(model.totals.expenses, currency),
    },
    {
      detail: 'This month',
      icon: PiggyBank,
      label: 'Savings',
      tone: model.totals.savings < 0 ? 'amber' : 'green',
      value: formatCurrency(model.totals.savings, currency),
    },
  ];

  const formatSignedMoney = (transaction) => (
    formatCurrency(
      transaction.type === 'income' ? transaction.amount : -transaction.amount,
      currency,
      'always',
    )
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="green">{model.monthLabel}</Badge>
          <h2
            className="mt-3 font-heading text-4xl font-semibold text-text sm:text-5xl"
            id="workspace-heading"
            tabIndex="-1"
          >
            Overview
          </h2>
        </div>
        <Button onClick={onAddTransaction} variant="primary">
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add transaction
        </Button>
      </div>

      <section
        aria-label="Financial overview"
        className="grid grid-cols-2 gap-4 min-[640px]:grid-cols-4"
      >
        {metricCards.map((card) => (
          <MetricCard
            detail={card.detail}
            icon={card.icon}
            key={card.label}
            label={card.label}
            tone={card.tone}
            value={card.value}
          />
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-muted">Recent transactions</p>
              <h3 className="font-heading text-2xl font-semibold text-text">
                Latest activity
              </h3>
            </div>
            <Landmark aria-hidden="true" className="h-5 w-5 text-action" />
          </div>
          <TransactionTable
            categoryLabels={selectors.categoryLabels}
            formatSignedMoney={formatSignedMoney}
            onAddFirst={onAddTransaction}
            onNavigate={onNavigate}
            transactions={model.recentTransactions}
          />
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-4">
            <p className="text-sm font-semibold text-muted">Spending by category</p>
            <h3 className="font-heading text-2xl font-semibold text-text">
              Month mix
            </h3>
          </div>
          <SpendingPanel model={model} onNavigate={onNavigate} />
        </Card>
      </div>
    </div>
  );
}
