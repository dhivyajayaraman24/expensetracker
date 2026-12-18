import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Edit2,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';

import { getTransactionLabel } from '../workspace/domain.js';
import { joinClasses } from './classNames.js';
import { Badge, Button, EmptyState, IconButton } from './primitives.jsx';

const mountedRowLimit = 250;
const rowIncrement = 250;

export function TransactionTable({
  categoryLabels,
  emptyActionLabel = 'Add first transaction',
  emptyDescription = 'Start with income or an expense to populate totals, recent activity and category spending.',
  emptyTitle = 'No transactions yet',
  formatSignedMoney,
  onAddFirst,
  onDelete,
  onEdit,
  onNavigate,
  transactions,
}) {
  const [visibleRowCount, setVisibleRowCount] = useState(mountedRowLimit);

  if (transactions.length === 0) {
    return (
      <EmptyState
        action={(
          <Button onClick={onAddFirst} variant="primary">
            <Plus aria-hidden="true" className="h-4 w-4" />
            {emptyActionLabel}
          </Button>
        )}
        title={emptyTitle}
      >
        {emptyDescription}
      </EmptyState>
    );
  }

  const isEditable = Boolean(onEdit || onDelete);
  const visibleTransactions = transactions.slice(0, visibleRowCount);
  const hiddenCount = transactions.length - visibleTransactions.length;

  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div
        aria-label="Transaction records table"
        className="max-h-[34rem] overflow-auto"
        tabIndex="0"
      >
        <table className="min-w-full divide-y divide-line text-left text-sm">
          <thead className="bg-canvas text-xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold" scope="col">Transaction</th>
              <th className="px-4 py-3 font-semibold" scope="col">Category</th>
              <th className="px-4 py-3 font-semibold" scope="col">Date</th>
              <th className="px-4 py-3 text-right font-semibold" scope="col">Amount</th>
              {isEditable ? (
                <th className="px-4 py-3 text-right font-semibold" scope="col">Actions</th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {visibleTransactions.map((transaction) => {
              const isIncome = transaction.type === 'income';
              const Icon = isIncome ? ArrowUpRight : ArrowDownLeft;
              const label = getTransactionLabel(transaction, categoryLabels);

              return (
                <tr
                  className="transition duration-200 ease-out hover:bg-soft"
                  key={transaction.id}
                >
                  <td className="min-w-56 px-4 py-3">
                    <p className="font-semibold text-text">{label}</p>
                    <span
                      className={joinClasses(
                        'mt-1 inline-flex items-center gap-1.5 text-xs font-semibold',
                        isIncome ? 'text-green-strong' : 'text-red-strong',
                      )}
                    >
                      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                      {isIncome ? 'Income' : 'Expense'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={isIncome ? 'green' : 'amber'}>
                      {categoryLabels[transaction.categoryId] ?? 'Uncategorized'}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">
                    {transaction.date}
                  </td>
                  <td
                    className={joinClasses(
                      'money whitespace-nowrap px-4 py-3 text-right font-semibold',
                      isIncome ? 'text-green-strong' : 'text-red-strong',
                    )}
                  >
                    {formatSignedMoney(transaction)}
                  </td>
                  {isEditable ? (
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {onEdit ? (
                          <IconButton
                            label={`Edit ${label}`}
                            onClick={() => onEdit(transaction)}
                          >
                            <Edit2 aria-hidden="true" className="h-4 w-4" />
                          </IconButton>
                        ) : null}
                        {onDelete ? (
                          <IconButton
                            label={`Delete ${label}`}
                            onClick={() => onDelete(transaction)}
                            variant="danger"
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4" />
                          </IconButton>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 border-t border-line bg-canvas px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          {hiddenCount > 0
            ? `${visibleTransactions.length} of ${transactions.length} records shown.`
            : `${transactions.length} record${transactions.length === 1 ? '' : 's'} shown.`}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {hiddenCount > 0 ? (
            <Button
              onClick={() => setVisibleRowCount((current) => current + rowIncrement)}
              variant="secondary"
            >
              Show more
            </Button>
          ) : null}
          {onNavigate ? (
            <Button onClick={() => onNavigate('transactions')} variant="ghost">
              View transactions
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
