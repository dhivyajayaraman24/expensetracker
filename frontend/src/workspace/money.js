const DECIMAL_TEXT_PATTERN = /^(?:0|[1-9]\d*)(?:\.(\d{1,2}))?$/;

export function assertSafeMoneyAmount(amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Amount must be a positive safe integer in hundredths.');
  }

  return amount;
}

export function addMoney(left, right) {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right)) {
    throw new Error('Money values must be safe integers.');
  }

  const total = left + right;

  if (!Number.isSafeInteger(total)) {
    throw new Error('Money addition would overflow safe integer bounds.');
  }

  return total;
}

export function subtractMoney(left, right) {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right)) {
    throw new Error('Money values must be safe integers.');
  }

  const total = left - right;

  if (!Number.isSafeInteger(total)) {
    throw new Error('Money subtraction would overflow safe integer bounds.');
  }

  return total;
}

export function parseMoneyText(text) {
  if (typeof text !== 'string' || !DECIMAL_TEXT_PATTERN.test(text)) {
    throw new Error('Money text must be a decimal with up to two places.');
  }

  let whole = 0;
  let index = 0;

  while (index < text.length && text[index] !== '.') {
    whole = whole * 10 + Number.parseInt(text[index], 10);

    if (!Number.isSafeInteger(whole)) {
      throw new Error('Money amount exceeds safe integer bounds.');
    }

    index += 1;
  }

  let cents = 0;

  if (text[index] === '.') {
    const first = text[index + 1] ?? '0';
    const second = text[index + 2] ?? '0';
    cents = Number.parseInt(first, 10) * 10 + Number.parseInt(second, 10);
  }

  const amount = whole * 100 + cents;

  if (!Number.isSafeInteger(amount)) {
    throw new Error('Money amount exceeds safe integer bounds.');
  }

  return assertSafeMoneyAmount(amount);
}

export function formatMoney(amount) {
  if (!Number.isSafeInteger(amount)) {
    throw new Error('Money amount must be a safe integer.');
  }

  const sign = amount < 0 ? '-' : '';
  const absolute = Math.abs(amount);
  const units = Math.floor(absolute / 100);
  const cents = String(absolute % 100).padStart(2, '0');

  return `${sign}${units}.${cents}`;
}
