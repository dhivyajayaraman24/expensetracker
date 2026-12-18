const recentLimit = 8;

export function formatCurrency(amount, currency, signDisplay = 'auto') {
  return new Intl.NumberFormat('en-US', {
    currency,
    signDisplay,
    style: 'currency',
  }).format(amount / 100);
}

function formatMonth(month) {
  const date = new Date(`${month}-01T00:00:00Z`);

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(date);
}

function getSpendingRows(spendingByCategory, categoryLabels) {
  return Object.entries(spendingByCategory)
    .map(([categoryId, amount]) => ({
      amount,
      categoryId,
      label: categoryLabels[categoryId] ?? 'Uncategorized',
    }))
    .sort((left, right) => {
      if (right.amount !== left.amount) {
        return right.amount - left.amount;
      }

      return left.label.localeCompare(right.label);
    });
}

export function buildDashboardModel({ currency, currentMonth, selectors }) {
  const savings = selectors.monthlyIncome - selectors.monthlyExpenses;
  const spendingRows = getSpendingRows(
    selectors.spendingByCategory,
    selectors.categoryLabels,
  );

  return {
    currency,
    monthLabel: formatMonth(currentMonth),
    recentTransactions: selectors.transactions.slice(0, recentLimit),
    spendingRows,
    topSpending: spendingRows[0] ?? null,
    totals: {
      balance: selectors.balance,
      income: selectors.monthlyIncome,
      expenses: selectors.monthlyExpenses,
      savings,
    },
  };
}
