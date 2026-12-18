import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, X } from 'lucide-react';
import { motion } from 'motion/react';

import { parseMoneyText } from '../workspace/money.js';
import {
  Button,
  Field,
  IconButton,
  PendingLabel,
  SelectField,
  TextInput,
} from './primitives.jsx';

const emptyDraft = {
  type: 'expense',
  amount: '',
  date: '',
  categoryId: '',
  description: '',
};

function createTransactionId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `tx-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getFocusableElements(container) {
  if (!container) {
    return [];
  }

  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

function validateDraft(draft, categories) {
  const errors = {};
  const matchingCategories = categories.filter((category) => category.type === draft.type);

  if (!['income', 'expense'].includes(draft.type)) {
    errors.type = 'Choose income or expense.';
  }

  if (draft.amount.trim() === '') {
    errors.amount = 'Enter an amount.';
  } else {
    try {
      parseMoneyText(draft.amount.trim());
    } catch (error) {
      errors.amount = error.message;
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
    errors.date = 'Use a YYYY-MM-DD date.';
  }

  if (!matchingCategories.some((category) => category.id === draft.categoryId)) {
    errors.categoryId = 'Choose a matching category.';
  }

  return errors;
}

export function TransactionEditorDialog({
  categories = [],
  currency,
  isOpen,
  onClose,
  onSubmit,
  today,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const fieldRefs = useRef({});
  const [draft, setDraft] = useState(() => ({ ...emptyDraft, date: today ?? '' }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isPending, setIsPending] = useState(false);
  const matchingCategories = useMemo(() => (
    categories.filter((category) => category.type === draft.type)
  ), [categories, draft.type]);
  const resolvedDraft = {
    ...draft,
    date: draft.date || today || '',
    categoryId: matchingCategories.some((category) => category.id === draft.categoryId)
      ? draft.categoryId
      : matchingCategories[0]?.id ?? '',
  };

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    openerRef.current = document.activeElement;

    const focusTimer = window.setTimeout(() => {
      const focusable = getFocusableElements(dialogRef.current);
      focusable[0]?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      openerRef.current?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError('');
  };

  const closeDialog = () => {
    if (!isPending) {
      onClose();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = getFocusableElements(dialogRef.current);

    if (focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isPending) {
      return;
    }

    const nextErrors = validateDraft(resolvedDraft, categories);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstField = Object.keys(nextErrors)[0];
      fieldRefs.current[firstField]?.focus();
      return;
    }

    const category = categories.find((item) => item.id === resolvedDraft.categoryId);
    setIsPending(true);
    setFormError('');

    try {
      const result = await onSubmit({
        id: createTransactionId(),
        type: resolvedDraft.type,
        amount: parseMoneyText(resolvedDraft.amount.trim()),
        date: resolvedDraft.date,
        categoryId: resolvedDraft.categoryId,
        description: resolvedDraft.description.trim(),
      }, {
        expectedCategoryRevision: category.revision,
      });

      if (result.status === 'ready') {
        setDraft({ ...emptyDraft, date: today ?? '' });
        onClose();
      } else {
        setFormError('The transaction could not be saved. Your draft is still here.');
      }
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsPending(false);
    }
  };

  const dialog = (
    <div
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-modal="true"
      className="fixed inset-0 z-40 grid place-items-center bg-black/35 p-4"
      onKeyDown={handleKeyDown}
      role="dialog"
    >
      <motion.div
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-lg rounded-md border border-line bg-surface p-5 shadow-2xl"
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        ref={dialogRef}
        transition={{ duration: 0.22 }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-action">
              {currency}
            </p>
            <h2 className="font-heading text-2xl font-semibold text-text" id={titleId}>
              Add transaction
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted" id={descriptionId}>
              Save a browser-local transaction to this workspace.
            </p>
          </div>
          <IconButton label="Close transaction editor" onClick={closeDialog}>
            <X aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        </div>

        <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
          {formError ? (
            <p className="rounded-md border border-red-soft bg-red-soft px-3 py-2 text-sm text-red-strong">
              {formError}
            </p>
          ) : null}

          <Field error={errors.type} id="transaction-type" label="Type">
            <SelectField
              error={errors.type}
              id="transaction-type"
              onChange={(event) => {
                const nextType = event.target.value;
                const nextCategory = categories.find((category) => (
                  category.type === nextType
                ));

                setDraft((current) => ({
                  ...current,
                  type: nextType,
                  categoryId: nextCategory?.id ?? '',
                }));
                setErrors((current) => ({
                  ...current,
                  type: undefined,
                  categoryId: undefined,
                }));
              }}
              ref={(node) => {
                fieldRefs.current.type = node;
              }}
              value={draft.type}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </SelectField>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field error={errors.amount} id="transaction-amount" label="Amount">
              <TextInput
                error={errors.amount}
                id="transaction-amount"
                inputMode="decimal"
                onChange={(event) => updateDraft('amount', event.target.value)}
                placeholder="0.00"
                ref={(node) => {
                  fieldRefs.current.amount = node;
                }}
                value={resolvedDraft.amount}
              />
            </Field>

            <Field error={errors.date} id="transaction-date" label="Date">
              <TextInput
                error={errors.date}
                id="transaction-date"
                onChange={(event) => updateDraft('date', event.target.value)}
                ref={(node) => {
                  fieldRefs.current.date = node;
                }}
                type="date"
                value={resolvedDraft.date}
              />
            </Field>
          </div>

          <Field error={errors.categoryId} id="transaction-category" label="Category">
            <SelectField
              error={errors.categoryId}
              id="transaction-category"
              onChange={(event) => updateDraft('categoryId', event.target.value)}
              ref={(node) => {
                fieldRefs.current.categoryId = node;
              }}
              value={resolvedDraft.categoryId}
            >
              <option value="">Choose category</option>
              {matchingCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </SelectField>
          </Field>

          <Field id="transaction-description" label="Description">
            <TextInput
              id="transaction-description"
              onChange={(event) => updateDraft('description', event.target.value)}
              placeholder="Optional note"
              value={resolvedDraft.description}
            />
          </Field>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Button onClick={closeDialog} variant="secondary">
              Cancel
            </Button>
            <Button disabled={isPending} type="submit" variant="primary">
              <PendingLabel isPending={isPending} pendingText="Saving">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add transaction
              </PendingLabel>
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );

  return createPortal(dialog, document.body);
}
