import { ArrowDownCircle, ArrowUpCircle, WalletCards } from 'lucide-react';
import { motion } from 'motion/react';

const summaryCards = [
  {
    id: 'balance',
    label: 'Balance',
    value: '$0.00',
    detail: 'All-time income minus expenses',
    Icon: WalletCards,
  },
  {
    id: 'income',
    label: 'Income',
    value: '$0.00',
    detail: 'Current month',
    Icon: ArrowUpCircle,
  },
  {
    id: 'expenses',
    label: 'Expenses',
    value: '$0.00',
    detail: 'Current month',
    Icon: ArrowDownCircle,
  },
];

function App() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-8 sm:px-8 lg:px-10">
        <header className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
              ExpenseFlow
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-white sm:text-5xl">
              Dashboard
            </h1>
          </div>
          <p className="max-w-xl text-sm leading-6 text-slate-300">
            Browser-local workspace scaffold. No sign-in, external assets, or
            sample transactions are loaded.
          </p>
        </header>

        <div className="grid flex-1 gap-6 py-8 lg:grid-cols-[220px_1fr]">
          <nav aria-label="ExpenseFlow modules">
            <ul className="grid gap-2 text-sm text-slate-300 sm:grid-cols-3 lg:grid-cols-1">
              {[
                'Dashboard',
                'Transactions',
                'Categories',
                'Budgets',
                'Analytics',
                'Settings',
              ].map((moduleName) => (
                <li key={moduleName}>
                  <a
                    className={`block rounded-lg px-4 py-3 transition ${
                      moduleName === 'Dashboard'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/5 hover:bg-white/10'
                    }`}
                    href="/"
                    aria-current={moduleName === 'Dashboard' ? 'page' : undefined}
                  >
                    {moduleName}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="grid content-start gap-6">
            <section
              className="grid gap-4 md:grid-cols-3"
              aria-label="Current financial totals"
            >
              {summaryCards.map(({ id, label, value, detail, Icon }, index) => (
                <motion.article
                  key={id}
                  className="rounded-lg border border-white/10 bg-white/[0.06] p-5"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06, duration: 0.24 }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-sm font-medium text-slate-300">{label}</h2>
                    <Icon aria-hidden="true" className="h-5 w-5 text-emerald-300" />
                  </div>
                  <p className="mt-4 text-3xl font-semibold text-white">{value}</p>
                  <p className="mt-2 text-sm text-slate-400">{detail}</p>
                </motion.article>
              ))}
            </section>

            <section className="rounded-lg border border-dashed border-white/20 bg-white/[0.04] p-6">
              <h2 className="text-xl font-semibold text-white">No transactions yet</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                The preview opens directly to a zero-state dashboard. The full
                transaction, category, budget, analytics, and settings workflows
                are intentionally left for the next feature task.
              </p>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
