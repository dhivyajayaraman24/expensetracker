import { useState } from 'react';
import { BarChart3, CalendarDays, Trophy } from 'lucide-react';

import { ReportChart } from '../ui/ReportChart.jsx';
import { Badge, Card, EmptyState, Field, TextInput } from '../ui/primitives.jsx';
import { isValidMonth } from '../workspace/calendar.js';
import { deriveWorkspace } from '../workspace/domain.js';
import { useWorkspace } from '../workspace/useWorkspace.js';
import { formatCurrency } from './dashboardModel.js';

function formatMonthLabel(month, format = 'short') {
  const date = new Date(`${month}-01T00:00:00Z`);

  return new Intl.DateTimeFormat('en-US', {
    month: format,
    timeZone: 'UTC',
    year: 'numeric',
  }).format(date);
}

function getTotal(rows, key) {
  return rows.reduce((total, row) => total + row[key], 0);
}

function toMonthlyChartRows(series) {
  return series.map((row) => ({
    ...row,
    id: row.month,
    label: formatMonthLabel(row.month),
  }));
}

function toCategoryChartRows(rows) {
  return rows.map((row) => ({
    ...row,
    id: row.categoryId,
  }));
}

function TopCategoryCard({ currency, selectedMonthLabel, topCategories }) {
  if (topCategories.length === 0) {
    return null;
  }

  const topAmount = topCategories[0].amount;
  const hasTie = topCategories.length > 1;
  const tiedNames = topCategories.map((category) => category.label).join(', ');

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">Top category</p>
          <h3 className="mt-2 font-heading text-3xl font-semibold text-text">
            {topCategories[0].label}
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted">
            {hasTie
              ? `Equal leaders for ${selectedMonthLabel}: ${tiedNames}.`
              : `Highest expense category for ${selectedMonthLabel}.`}
          </p>
        </div>
        <span className="rounded-md bg-green-soft p-3 text-green-strong">
          <Trophy aria-hidden="true" className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-5 money text-3xl font-semibold text-green-strong">
        {formatCurrency(topAmount, currency)}
      </p>
    </Card>
  );
}

function MonthReport({
  color,
  currency,
  dataKey,
  description,
  emptyTitle,
  series,
  title,
}) {
  const rows = toMonthlyChartRows(series);
  const hasActivity = getTotal(rows, dataKey) > 0;
  const formatMoney = (value) => formatCurrency(value, currency);

  if (!hasActivity) {
    return (
      <Card className="p-4 sm:p-5">
        <EmptyState title={emptyTitle}>
          The selected six-month span has no committed {description.toLowerCase()}.
        </EmptyState>
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-5">
      <ReportChart
        ariaLabel={`${title} by reporting month`}
        bars={[{ color, key: dataKey, label: title }]}
        categoryKey="label"
        currencyFormatter={formatMoney}
        data={rows}
        description={description}
        tableColumns={[
          {
            key: 'month',
            label: 'Month',
            render: (row) => row.label,
          },
          {
            isMoney: true,
            key: dataKey,
            label: title,
            render: (row) => formatMoney(row[dataKey]),
          },
        ]}
        title={title}
      />
    </Card>
  );
}

export function Analytics() {
  const { currentMonth, workspace } = useWorkspace();
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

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
  const safeSelectedMonth = isValidMonth(selectedMonth) ? selectedMonth : currentMonth;
  const selectedMonthLabel = formatMonthLabel(safeSelectedMonth, 'long');
  const report = deriveWorkspace(workspace, safeSelectedMonth);
  const monthlySeries = report.analytics.monthlySeries;
  const categoryRows = toCategoryChartRows(report.analytics.categoryRows);
  const hasCategorySpending = categoryRows.length > 0;
  const formatMoney = (value) => formatCurrency(value, currency);

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-4 min-[640px]:flex-row min-[640px]:items-end min-[640px]:justify-between">
        <div>
          <Badge tone="blue">Reports</Badge>
          <h2
            className="mt-3 font-heading text-4xl font-semibold text-text sm:text-5xl"
            id="workspace-heading"
            tabIndex="-1"
          >
            Analytics
          </h2>
        </div>
        <div className="w-full min-[640px]:max-w-xs">
          <Field
            hint="Shows six months ending at the selected reporting month."
            id="reporting-month"
            label="Reporting month"
          >
            <div className="relative">
              <CalendarDays
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted"
              />
              <TextInput
                className="w-full pl-10"
                id="reporting-month"
                onChange={(event) => {
                  if (isValidMonth(event.target.value)) {
                    setSelectedMonth(event.target.value);
                  }
                }}
                type="month"
                value={safeSelectedMonth}
              />
            </div>
          </Field>
        </div>
      </div>

      <section
        aria-label="Monthly income and expense analytics"
        className="grid gap-6 min-[640px]:grid-cols-2"
      >
        <MonthReport
          color="var(--app-green-strong)"
          currency={currency}
          dataKey="income"
          description="Committed income"
          emptyTitle="No income in this span"
          series={monthlySeries}
          title="Income"
        />
        <MonthReport
          color="var(--app-blue-strong)"
          currency={currency}
          dataKey="expenses"
          description="Committed expenses"
          emptyTitle="No expenses in this span"
          series={monthlySeries}
          title="Expenses"
        />
      </section>

      <TopCategoryCard
        currency={currency}
        selectedMonthLabel={selectedMonthLabel}
        topCategories={report.analytics.topCategories}
      />

      <Card className="p-4 sm:p-5">
        {hasCategorySpending ? (
          <ReportChart
            ariaLabel={`Spending by category for ${selectedMonthLabel}`}
            bars={[
              {
                color: 'var(--app-blue-strong)',
                key: 'amount',
                label: 'Expenses',
              },
            ]}
            categoryKey="label"
            currencyFormatter={formatMoney}
            data={categoryRows}
            description={selectedMonthLabel}
            layout="vertical"
            tableColumns={[
              {
                key: 'category',
                label: 'Category',
                render: (row) => row.label,
              },
              {
                isMoney: true,
                key: 'amount',
                label: 'Expenses',
                render: (row) => formatMoney(row.amount),
              },
            ]}
            title="Spending by category"
          />
        ) : (
          <EmptyState title="No category spending in this period">
            Add a committed expense in {selectedMonthLabel} to populate selected-month
            category totals.
          </EmptyState>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-blue-soft p-2 text-blue-strong">
            <BarChart3 aria-hidden="true" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-muted">Selected period</p>
            <p className="font-heading text-2xl font-semibold text-text">
              {selectedMonthLabel}
            </p>
          </div>
        </div>
        <dl className="mt-4 grid gap-3 min-[640px]:grid-cols-3">
          <div className="rounded-md border border-line bg-canvas p-3">
            <dt className="text-sm font-semibold text-muted">Income</dt>
            <dd className="money mt-1 text-xl font-semibold text-green-strong">
              {formatMoney(report.monthlyIncome)}
            </dd>
          </div>
          <div className="rounded-md border border-line bg-canvas p-3">
            <dt className="text-sm font-semibold text-muted">Expenses</dt>
            <dd className="money mt-1 text-xl font-semibold text-blue-strong">
              {formatMoney(report.monthlyExpenses)}
            </dd>
          </div>
          <div className="rounded-md border border-line bg-canvas p-3">
            <dt className="text-sm font-semibold text-muted">Categories</dt>
            <dd className="mt-1 text-xl font-semibold text-text">
              {categoryRows.length}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
