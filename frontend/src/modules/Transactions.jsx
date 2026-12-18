import { useRef, useState } from 'react';
import { FilterX, Plus, ReceiptText, Search } from 'lucide-react';

import {
  filterTransactions,
  getTransactionLabel,
} from '../workspace/domain.js';
import { useWorkspace } from '../workspace/useWorkspace.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  SelectField,
  TextInput,
} from '../ui/primitives.jsx';
import { TransactionTable } from '../ui/TransactionTable.jsx';
import { formatCurrency } from './dashboardModel.js';

const blankFilters = {
  query: '',
  type: '',
  categoryId: '',
  from: '',
  to: '',
};

function hasActiveFilters(filters) {
  return Object.values(filters).some((value) => value !== '');
}

function sortCategories(categories) {
  return [...categories].sort((left, right) => {
    const typeOrder = left.type.localeCompare(right.type);

    if (typeOrder !== 0) {
      return typeOrder;
    }

    return left.name.localeCompare(right.name);
  });
}

export function Transactions({
  onAddTransaction,
  onDeleteTransaction,
  onEditTransaction,
}) {
  const { selectors, workspace } = useWorkspace();
  const searchRef = useRef(null);
  const [filters, setFilters] = useState(blankFilters);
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

  const categories = sortCategories(workspace.categories);
  const selectedFilterCategory = categories.find((category) => (
    category.id === filters.categoryId
  ));
  const selectedCategoryWasDeleted = (
    filters.categoryId !== '' && !selectedFilterCategory
  );
  const filterResult = filterTransactions(
    selectors.transactions,
    selectors.categoryLabels,
    filters,
  );
  const hasRecords = selectors.transactions.length > 0;
  const activeFilters = hasActiveFilters(filters);
  const formatSignedMoney = (transaction) => (
    formatCurrency(
      transaction.type === 'income' ? transaction.amount : -transaction.amount,
      currency,
      'always',
    )
  );

  const updateFilter = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
  };

  const clearFilters = () => {
    setFilters(blankFilters);
    window.requestAnimationFrame(() => {
      searchRef.current?.focus();
    });
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="green">Records</Badge>
          <h2
            className="mt-3 font-heading text-4xl font-semibold text-text sm:text-5xl"
            id="workspace-heading"
            tabIndex="-1"
          >
            Transactions
          </h2>
        </div>
        <Button onClick={onAddTransaction} variant="primary">
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add transaction
        </Button>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-muted">Transaction records</p>
            <h3 className="font-heading text-2xl font-semibold text-text">
              Records
            </h3>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-muted">
            <ReceiptText aria-hidden="true" className="h-4 w-4 text-action" />
            {filterResult.error
              ? 'Fix date range'
              : `${filterResult.transactions.length} of ${selectors.transactions.length} shown`}
          </div>
        </div>

        <div className="grid gap-4 border-b border-line pb-4">
          <div className="grid gap-4 lg:grid-cols-[1.3fr_0.8fr_1fr_0.8fr_0.8fr_auto]">
            <Field id="transaction-search" label="Search">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted"
                />
                <TextInput
                  className="w-full pl-9"
                  id="transaction-search"
                  onChange={(event) => updateFilter('query', event.target.value)}
                  placeholder="Description or category"
                  ref={searchRef}
                  value={filters.query}
                />
              </div>
            </Field>

            <Field id="transaction-filter-type" label="Type">
              <SelectField
                id="transaction-filter-type"
                onChange={(event) => updateFilter('type', event.target.value)}
                value={filters.type}
              >
                <option value="">All types</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </SelectField>
            </Field>

            <Field id="transaction-filter-category" label="Category">
              <SelectField
                id="transaction-filter-category"
                onChange={(event) => updateFilter('categoryId', event.target.value)}
                value={filters.categoryId}
              >
                <option value="">All categories</option>
                {selectedCategoryWasDeleted ? (
                  <option value={filters.categoryId}>Deleted category</option>
                ) : null}
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field error={filterResult.error} id="transaction-filter-from" label="From">
              <TextInput
                error={filterResult.error}
                id="transaction-filter-from"
                onChange={(event) => updateFilter('from', event.target.value)}
                type="date"
                value={filters.from}
              />
            </Field>

            <Field error={filterResult.error} id="transaction-filter-to" label="To">
              <TextInput
                error={filterResult.error}
                id="transaction-filter-to"
                onChange={(event) => updateFilter('to', event.target.value)}
                type="date"
                value={filters.to}
              />
            </Field>

            <div className="flex items-end">
              <Button onClick={clearFilters} variant="secondary">
                <FilterX aria-hidden="true" className="h-4 w-4" />
                Clear search and filters
              </Button>
            </div>
          </div>

          {filterResult.error ? (
            <p className="rounded-md border border-red-soft bg-red-soft px-3 py-2 text-sm text-red-strong">
              {filterResult.error}
            </p>
          ) : null}

          {selectedCategoryWasDeleted ? (
            <p className="rounded-md border border-amber-soft bg-amber-soft px-3 py-2 text-sm text-amber-strong">
              The selected filter category was deleted. Clear filters or choose
              another category.
            </p>
          ) : null}
        </div>

        <div className="mt-4">
          {!hasRecords ? (
            <EmptyState
              action={(
                <Button onClick={onAddTransaction} variant="primary">
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Add first transaction
                </Button>
              )}
              title="No transaction records"
            >
              Add income or expenses to build your dashboard totals.
            </EmptyState>
          ) : null}

          {hasRecords && filterResult.error ? (
            <EmptyState title="Date range needs attention">
              From date must be on or before To date before records can be shown.
            </EmptyState>
          ) : null}

          {hasRecords && !filterResult.error && filterResult.transactions.length === 0 ? (
            <EmptyState
              action={activeFilters ? (
                <Button onClick={clearFilters} variant="secondary">
                  <FilterX aria-hidden="true" className="h-4 w-4" />
                  Clear search and filters
                </Button>
              ) : null}
              title="No matching transactions"
            >
              Adjust the composed filters to widen the result set.
            </EmptyState>
          ) : null}

          {filterResult.transactions.length > 0 && !filterResult.error ? (
            <TransactionTable
              categoryLabels={selectors.categoryLabels}
              formatSignedMoney={formatSignedMoney}
              onAddFirst={onAddTransaction}
              onDelete={(transaction) => onDeleteTransaction(
                transaction,
                getTransactionLabel(transaction, selectors.categoryLabels),
              )}
              onEdit={onEditTransaction}
              transactions={filterResult.transactions}
            />
          ) : null}
        </div>
      </Card>
    </div>
  );
}
