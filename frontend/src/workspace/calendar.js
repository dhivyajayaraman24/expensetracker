const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

function parseInteger(value) {
  return Number.parseInt(value, 10);
}

function isLeapYear(year) {
  return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
}

function getDaysInMonth(year, month) {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }

  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidMonth(value) {
  const match = typeof value === 'string' ? value.match(MONTH_PATTERN) : null;

  if (match === null) {
    return false;
  }

  const month = parseInteger(match[2]);

  return month >= 1 && month <= 12;
}

export function isValidDate(value) {
  const match = typeof value === 'string' ? value.match(DATE_PATTERN) : null;

  if (match === null) {
    return false;
  }

  const year = parseInteger(match[1]);
  const month = parseInteger(match[2]);
  const day = parseInteger(match[3]);

  return month >= 1 && month <= 12 && day >= 1 && day <= getDaysInMonth(year, month);
}

export function getDateMonth(date) {
  if (!isValidDate(date)) {
    throw new Error('Date must be a valid Gregorian YYYY-MM-DD value.');
  }

  return date.slice(0, 7);
}

export function compareDateOnly(left, right) {
  if (!isValidDate(left) || !isValidDate(right)) {
    throw new Error('Both dates must be valid Gregorian YYYY-MM-DD values.');
  }

  return left.localeCompare(right);
}

export function compareMonthOnly(left, right) {
  if (!isValidMonth(left) || !isValidMonth(right)) {
    throw new Error('Both months must be valid YYYY-MM values.');
  }

  return left.localeCompare(right);
}

export function getLocalToday(now = new Date()) {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function getLocalMonth(now = new Date()) {
  return getLocalToday(now).slice(0, 7);
}
