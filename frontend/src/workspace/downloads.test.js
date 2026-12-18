import {
  addCategory,
  addTransaction,
  createDefaultWorkspace,
  getExportTransactions,
} from './domain.js';
import {
  buildRecoveryText,
  buildTransactionsCsv,
} from './downloads.js';

function parseQuotedCsv(csv) {
  return csv.trimEnd().split('\r\n').map((line) => {
    const fields = [];
    let current = '';
    let index = 0;

    while (index < line.length) {
      if (line[index] !== '"') {
        throw new Error('Expected quoted CSV field.');
      }

      index += 1;

      while (index < line.length) {
        const character = line[index];

        if (character === '"' && line[index + 1] === '"') {
          current += '"';
          index += 2;
        } else if (character === '"') {
          index += 1;
          break;
        } else {
          current += character;
          index += 1;
        }
      }

      fields.push(current);
      current = '';

      if (line[index] === ',') {
        index += 1;
      } else if (index !== line.length) {
        throw new Error('Expected CSV delimiter.');
      }
    }

    return fields;
  });
}

describe('TASK-008 workspace download contracts', () => {
  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies safe CSV escaping, default formula neutralization, all-record
   * newest-first export order and exact round-trip parsing.
   */
  test('exports newest-first safe CSV with escaped exact values', () => {
    const withCategory = addCategory(createDefaultWorkspace('task-008-csv'), {
      id: 'category-formula',
      name: '=Formula, "quoted"',
      type: 'expense',
    });
    const withOlder = addTransaction(withCategory, {
      id: 'b-older',
      amount: 1234,
      categoryId: 'category-formula',
      date: '2026-12-17',
      description: '\t-Sheet risk',
      type: 'expense',
    });
    const withNewer = addTransaction(withOlder, {
      id: 'a-newer',
      amount: 999,
      categoryId: 'salary',
      date: '2026-12-18',
      description: 'Pay, exact "gross"',
      type: 'income',
    });
    const csv = buildTransactionsCsv(getExportTransactions(withNewer));
    const parsed = parseQuotedCsv(csv);

    expect(csv.endsWith('\r\n')).toBe(true);
    expect(parsed).toEqual([
      ['Date', 'Type', 'Category', 'Amount', 'Description', 'Currency'],
      [
        '2026-12-18',
        'income',
        'Salary',
        '9.99',
        'Pay, exact "gross"',
        'USD',
      ],
      [
        '2026-12-17',
        'expense',
        '\'=Formula, "quoted"',
        '12.34',
        "'\t-Sheet risk",
        'USD',
      ],
    ]);
  });

  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies warned exact CSV and raw recovery downloads preserve text
   * verbatim when the caller opts out of safe spreadsheet neutralization.
   */
  test('preserves exact CSV and raw recovery text when requested', () => {
    const records = [
      {
        amount: '10.00',
        category: '+Exact category',
        currency: 'GBP',
        date: '2026-12-18',
        description: '@exact, "quoted"',
        type: 'expense',
      },
    ];
    const csv = buildTransactionsCsv(records, { safe: false });

    expect(parseQuotedCsv(csv)[1]).toEqual([
      '2026-12-18',
      'expense',
      '+Exact category',
      '10.00',
      '@exact, "quoted"',
      'GBP',
    ]);
    expect(buildRecoveryText('{"raw":true}\n')).toBe('{"raw":true}\n');
  });
});
