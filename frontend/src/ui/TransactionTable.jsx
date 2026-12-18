import { ArrowDownLeft, ArrowUpRight, ExternalLink, Plus } from 'lucide-react';

import { joinClasses } from './classNames.js';
import { Badge, Button, EmptyState } from './primitives.jsx';

function getTransactionLabel(transaction, categoryLabels) {
  const description = transaction.description.trim();

  if (description !== '') {
    return description;
  }

  return categoryLabels[transaction.categoryId] ?? 'Uncategorized';
}

export function TransactionTable({
  categoryLabels,
  formatSignedMoney,
  onAddFirst,
  onNavigate,
  transactions,
}) {
  if (transactions.length === 0) {
    return (
      <EmptyState
        action={(
          <Button onClick={onAddFirst} variant="primary">
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add first transaction
          </Button>
        )}
        title="No transactions yet"
      >
        Start with income or an expense to populate totals, recent activity and
        category spending.
      </EmptyState>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-line text-left text-sm">
          <thead className="bg-canvas text-xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold" scope="col">Description</th>
              <th className="px-4 py-3 font-semibold" scope="col">Type</th>
              <th className="px-4 py-3 font-semibold" scope="col">Category</th>
              <th className="px-4 py-3 font-semibold" scope="col">Date</th>
              <th className="px-4 py-3 text-right font-semibold" scope="col">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {transactions.map((transaction) => {
              const isIncome = transaction.type === 'income';
              const Icon = isIncome ? ArrowUpRight : ArrowDownLeft;

              return (
                <tr
                  className="transition duration-200 ease-out hover:bg-soft"
                  key={transaction.id}
                >
                  <td className="min-w-48 px-4 py-3 font-semibold text-text">
                    {getTransactionLabel(transaction, categoryLabels)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={joinClasses(
                        'inline-flex items-center gap-1.5 text-sm font-semibold',
                        isIncome ? 'text-green-strong' : 'text-red-strong',
                      )}
                    >
                      <Icon aria-hidden="true" className="h-4 w-4" />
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
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end border-t border-line bg-canvas px-4 py-3">
        <Button onClick={() => onNavigate('transactions')} variant="ghost">
          View transactions
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
