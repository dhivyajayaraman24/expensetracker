const CSV_HEADERS = [
  'Date',
  'Type',
  'Category',
  'Amount',
  'Description',
  'Currency',
];

function quoteCsvField(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function isFormulaTrigger(character) {
  return character === '='
    || character === '+'
    || character === '-'
    || character === '@';
}

function startsWithSpreadsheetFormula(text) {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);

    if (code <= 32 || (code >= 127 && code <= 159)) {
      continue;
    }

    return isFormulaTrigger(text[index]);
  }

  return false;
}

export function neutralizeSpreadsheetFormula(value) {
  const text = String(value);

  if (!startsWithSpreadsheetFormula(text)) {
    return text;
  }

  return `'${text}`;
}

export function buildTransactionsCsv(records, { safe = true } = {}) {
  const rows = [
    CSV_HEADERS,
    ...records.map((record) => {
      const category = safe
        ? neutralizeSpreadsheetFormula(record.category)
        : record.category;
      const description = safe
        ? neutralizeSpreadsheetFormula(record.description)
        : record.description;

      return [
        record.date,
        record.type,
        category,
        record.amount,
        description,
        record.currency,
      ];
    }),
  ];

  return `${rows.map((row) => row.map(quoteCsvField).join(',')).join('\r\n')}\r\n`;
}

export function buildRecoveryText(rawText) {
  return String(rawText);
}

function getObjectUrlApi() {
  return globalThis.URL ?? globalThis.webkitURL;
}

export function downloadTextFile({ filename, mimeType, text }) {
  const BlobConstructor = globalThis.Blob;
  const documentObject = globalThis.document;
  const urlApi = getObjectUrlApi();

  if (!BlobConstructor || !documentObject?.createElement || !urlApi?.createObjectURL) {
    throw new Error('Browser downloads are unavailable in this environment.');
  }

  const blob = new BlobConstructor([text], { type: `${mimeType};charset=utf-8` });
  const url = urlApi.createObjectURL(blob);
  const link = documentObject.createElement('a');

  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  documentObject.body.append(link);

  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => {
      urlApi.revokeObjectURL(url);
    }, 0);
  }
}

export function createDownloadFilename(prefix, extension, date = new Date()) {
  const stamp = date.toISOString().slice(0, 10);

  return `${prefix}-${stamp}.${extension}`;
}
