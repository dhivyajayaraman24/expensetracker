function formatMonthLabel(month) {
  const date = new Date(`${month}-01T00:00:00Z`);

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(date);
}

function getPreviousMonth(month) {
  const [yearText, monthText] = month.split('-');
  const year = Number.parseInt(yearText, 10);
  const monthIndex = Number.parseInt(monthText, 10) - 1;
  const date = new Date(Date.UTC(year, monthIndex - 1, 1));
  const nextYear = String(date.getUTCFullYear()).padStart(4, '0');
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, '0');

  return `${nextYear}-${nextMonth}`;
}

export function getReviewMonths(currentMonth, earliestMonth) {
  const months = [];
  let cursor = currentMonth;

  while (cursor >= earliestMonth) {
    months.push(cursor);

    if (cursor === earliestMonth) {
      break;
    }

    cursor = getPreviousMonth(cursor);
  }

  return months.length > 0 ? months : [currentMonth];
}

export function formatReviewMonth(month) {
  return formatMonthLabel(month);
}
