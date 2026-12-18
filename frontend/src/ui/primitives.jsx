import { AlertCircle, Info, LoaderCircle } from 'lucide-react';
import { motion } from 'motion/react';

import { joinClasses } from './classNames.js';

const buttonVariants = {
  primary:
    'border-action bg-action text-action-contrast shadow-sm hover:bg-action-hover',
  secondary:
    'border-line bg-surface text-text hover:border-action/40 hover:text-action',
  ghost:
    'border-transparent bg-transparent text-muted hover:bg-soft hover:text-text',
  danger:
    'border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200',
};

export function Button({
  children,
  className = '',
  disabled = false,
  type = 'button',
  variant = 'secondary',
  ...props
}) {
  return (
    <button
      className={joinClasses(
        'inline-flex h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-semibold transition duration-200 ease-out',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action',
        'disabled:cursor-not-allowed disabled:opacity-55',
        buttonVariants[variant],
        className,
      )}
      disabled={disabled}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  children,
  className = '',
  disabled = false,
  label,
  type = 'button',
  variant = 'ghost',
  ...props
}) {
  return (
    <button
      aria-label={label}
      className={joinClasses(
        'inline-flex h-11 w-11 items-center justify-center rounded-md border text-sm transition duration-200 ease-out',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action',
        'disabled:cursor-not-allowed disabled:opacity-55',
        buttonVariants[variant],
        className,
      )}
      disabled={disabled}
      title={label}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '', ...props }) {
  return (
    <section
      className={joinClasses(
        'rounded-md border border-line bg-surface shadow-[0_1px_2px_rgba(20,39,32,0.05)]',
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function Badge({ children, className = '', tone = 'neutral' }) {
  const tones = {
    neutral: 'border-line bg-soft text-muted',
    green: 'border-green-soft bg-green-soft text-green-strong',
    blue: 'border-blue-soft bg-blue-soft text-blue-strong',
    amber: 'border-amber-soft bg-amber-soft text-amber-strong',
    red: 'border-red-soft bg-red-soft text-red-strong',
  };

  return (
    <span
      className={joinClasses(
        'inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Field({ children, error, hint, id, label }) {
  return (
    <div className="grid gap-2">
      <label className="text-sm font-semibold text-text" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs leading-5 text-muted">{hint}</p> : null}
      {error ? (
        <p className="flex items-start gap-2 text-sm leading-5 text-red-strong" id={`${id}-error`}>
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ className = '', error, id, ...props }) {
  return (
    <input
      aria-describedby={error ? `${id}-error` : undefined}
      aria-invalid={error ? 'true' : undefined}
      className={joinClasses(
        'h-11 rounded-md border bg-surface px-3 text-sm text-text transition duration-200 ease-out',
        'placeholder:text-muted focus:border-action focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-action/30',
        error ? 'border-red-strong' : 'border-line',
        className,
      )}
      id={id}
      {...props}
    />
  );
}

export function SelectField({ children, className = '', error, id, ...props }) {
  return (
    <select
      aria-describedby={error ? `${id}-error` : undefined}
      aria-invalid={error ? 'true' : undefined}
      className={joinClasses(
        'h-11 rounded-md border bg-surface px-3 text-sm text-text transition duration-200 ease-out',
        'focus:border-action focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-action/30',
        error ? 'border-red-strong' : 'border-line',
        className,
      )}
      id={id}
      {...props}
    >
      {children}
    </select>
  );
}

export function EmptyState({ action, children, title }) {
  return (
    <div className="rounded-md border border-dashed border-line bg-canvas px-4 py-6 text-center">
      <h3 className="font-heading text-xl font-semibold text-text">{title}</h3>
      {children ? <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{children}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Notice({ children, title, tone = 'neutral' }) {
  const tones = {
    neutral: 'border-line bg-surface text-text',
    info: 'border-blue-soft bg-blue-soft text-blue-strong',
    warning: 'border-amber-soft bg-amber-soft text-amber-strong',
    error: 'border-red-soft bg-red-soft text-red-strong',
  };

  return (
    <div className={joinClasses('rounded-md border px-4 py-3 text-sm leading-6', tones[tone])}>
      <div className="flex gap-3">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">{title}</p>
          <p>{children}</p>
        </div>
      </div>
    </div>
  );
}

export function MetricCard({ detail, icon: Icon, label, tone = 'green', value }) {
  return (
    <motion.article
      className="min-w-0 rounded-md border border-line bg-surface p-4 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-action/35 hover:shadow-md"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <span className={joinClasses('rounded-md p-2', `metric-${tone}`)}>
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 money text-2xl font-semibold text-text sm:text-3xl">{value}</p>
      <p className="mt-1 text-sm text-muted">{detail}</p>
    </motion.article>
  );
}

export function PendingLabel({ children, pendingText, isPending }) {
  return (
    <>
      {isPending ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" /> : null}
      <span>{isPending ? pendingText : children}</span>
    </>
  );
}
