import { CalendarDays } from 'lucide-react';

import { Field, SelectField, TextInput } from './primitives.jsx';
import { formatReviewMonth } from './monthReview.js';

export function MonthPicker({
  currentMonth,
  months,
  onChange,
  selectedMonth,
}) {
  const isCurrent = selectedMonth === currentMonth;

  return (
    <div className="grid gap-2">
      <Field
        hint={isCurrent ? 'Showing the live current period.' : 'Historical months are read-only.'}
        id="budget-month"
        label="Budget month"
      >
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <div className="relative">
            <CalendarDays
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted"
            />
            <TextInput
              className="w-full pl-10"
              id="budget-month"
              max={currentMonth}
              onChange={(event) => onChange(event.target.value)}
              type="month"
              value={selectedMonth}
            />
          </div>
          <SelectField
            aria-label="Budget month fallback"
            id="budget-month-fallback"
            onChange={(event) => onChange(event.target.value)}
            value={selectedMonth}
          >
            {months.map((month) => (
              <option key={month} value={month}>
                {formatReviewMonth(month)}
              </option>
            ))}
          </SelectField>
        </div>
      </Field>
    </div>
  );
}
