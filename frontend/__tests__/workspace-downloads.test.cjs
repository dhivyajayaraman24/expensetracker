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

describe('workspace download utilities', () => {
  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-007
   * acceptance_criterion: AC-011
   * Verifies safe CSV quotes every field, uses CRLF rows, exports parseable
   * values, and neutralizes formula-like category/description text.
   */
  test('builds parseable safe CSV with formula-like text neutralized', () => {
    const {
      addCategory,
      addTransaction,
      createDefaultWorkspace,
      getExportTransactions,
    } = require('../src/workspace/domain.js');
    const { buildTransactionsCsv } = require('../src/workspace/downloads.js');

    const withCategory = addCategory(createDefaultWorkspace('workspace-safe-csv'), {
      id: 'category-formula',
      name: '=SUM(A1:A2)',
      type: 'expense',
    });
    const withTransaction = addTransaction(withCategory, {
      id: 'tx-safe',
      type: 'expense',
      amount: 1234,
      date: '2026-12-18',
      categoryId: 'category-formula',
      description: '\u0009-Launch "sheet"',
    });
    const csv = buildTransactionsCsv(getExportTransactions(withTransaction), {
      safe: true,
    });
    const parsed = parseQuotedCsv(csv);

    expect(csv).toContain('\r\n');
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(parsed[0]).toEqual([
      'Date',
      'Type',
      'Category',
      'Amount',
      'Description',
      'Currency',
    ]);
    expect(parsed[1]).toEqual([
      '2026-12-18',
      'expense',
      "'=SUM(A1:A2)",
      '12.34',
      "'\u0009-Launch \"sheet\"",
      'USD',
    ]);
  });

  /**
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-007
   * acceptance_criterion: AC-011
   * Verifies exact CSV remains parseable while preserving stored user text
   * verbatim instead of applying formula neutralization.
   */
  test('builds warned exact CSV while preserving stored text verbatim', () => {
    const {
      addCategory,
      addTransaction,
      createDefaultWorkspace,
      getExportTransactions,
    } = require('../src/workspace/domain.js');
    const { buildTransactionsCsv } = require('../src/workspace/downloads.js');

    const withCategory = addCategory(createDefaultWorkspace('workspace-exact-csv'), {
      id: 'category-exact',
      name: ' +Budget',
      type: 'expense',
    });
    const withTransaction = addTransaction(withCategory, {
      id: 'tx-exact',
      type: 'expense',
      amount: 987,
      date: '2026-12-17',
      categoryId: 'category-exact',
      description: '@risk, keep',
    });
    const csv = buildTransactionsCsv(getExportTransactions(withTransaction), {
      safe: false,
    });
    const parsed = parseQuotedCsv(csv);

    expect(parsed[1]).toEqual([
      '2026-12-17',
      'expense',
      ' +Budget',
      '9.87',
      '@risk, keep',
      'USD',
    ]);
  });
});
