import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { joinClasses } from './classNames.js';

function ExactTooltip({ active, currencyFormatter, label, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-text">{label}</p>
      <div className="mt-1 grid gap-1">
        {payload.map((item) => (
          <p className="flex items-center justify-between gap-4" key={item.dataKey}>
            <span className="text-muted">{item.name}</span>
            <span className="money font-semibold text-text">
              {currencyFormatter(item.value)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function CurrencyLabel({ currencyFormatter, value, x, y }) {
  if (value <= 0 || x === undefined || y === undefined) {
    return null;
  }

  return (
    <text
      className="fill-muted text-[11px] font-semibold"
      textAnchor="middle"
      x={x}
      y={y - 6}
    >
      {currencyFormatter(value)}
    </text>
  );
}

function CategoryLabel({ currencyFormatter, value, x, y }) {
  if (value <= 0 || x === undefined || y === undefined) {
    return null;
  }

  return (
    <text
      className="fill-muted text-[11px] font-semibold"
      dominantBaseline="middle"
      x={x + 8}
      y={y}
    >
      {currencyFormatter(value)}
    </text>
  );
}

export function ReportChart({
  ariaLabel,
  bars,
  categoryKey,
  className = '',
  currencyFormatter,
  data,
  description,
  layout = 'horizontal',
  tableColumns,
  title,
}) {
  const isVertical = layout === 'vertical';

  return (
    <div className={joinClasses('grid gap-4', className)}>
      <div>
        <p className="text-sm font-semibold text-muted">{description}</p>
        <h3 className="font-heading text-2xl font-semibold text-text">{title}</h3>
      </div>

      <div
        aria-label={ariaLabel}
        className="h-72 min-w-0 rounded-md border border-line bg-canvas p-2"
        role="img"
      >
        <ResponsiveContainer height="100%" width="100%">
          <BarChart
            data={data}
            layout={layout}
            margin={{ bottom: 8, left: isVertical ? 20 : 0, right: 24, top: 24 }}
          >
            <CartesianGrid stroke="var(--app-line)" strokeDasharray="3 3" />
            {isVertical ? (
              <>
                <XAxis
                  tickFormatter={currencyFormatter}
                  tickLine={false}
                  type="number"
                />
                <YAxis
                  dataKey={categoryKey}
                  tickLine={false}
                  type="category"
                  width={92}
                />
              </>
            ) : (
              <>
                <XAxis dataKey={categoryKey} tickLine={false} />
                <YAxis tickFormatter={currencyFormatter} tickLine={false} />
              </>
            )}
            <Tooltip content={<ExactTooltip currencyFormatter={currencyFormatter} />} />
            {bars.length > 1 ? <Legend /> : null}
            {bars.map((bar) => (
              <Bar
                dataKey={bar.key}
                fill={bar.color}
                isAnimationActive={false}
                key={bar.key}
                name={bar.label}
                radius={isVertical ? [0, 4, 4, 0] : [4, 4, 0, 0]}
              >
                <LabelList
                  content={isVertical
                    ? <CategoryLabel currencyFormatter={currencyFormatter} />
                    : <CurrencyLabel currencyFormatter={currencyFormatter} />}
                  dataKey={bar.key}
                />
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-[420px] border-collapse text-left text-sm">
          <caption className="sr-only">{ariaLabel} exact values</caption>
          <thead className="bg-soft text-muted">
            <tr>
              {tableColumns.map((column) => (
                <th className="px-3 py-2 font-semibold" key={column.key} scope="col">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.map((row) => (
              <tr key={row.id}>
                {tableColumns.map((column) => (
                  <td
                    className={joinClasses(
                      'px-3 py-2 text-text',
                      column.isMoney ? 'money font-semibold' : '',
                    )}
                    key={column.key}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
