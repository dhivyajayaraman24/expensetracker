import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, Tags, X } from 'lucide-react';
import { motion } from 'motion/react';

import { isValidDate } from '../workspace/calendar.js';
import { formatMoney, parseMoneyText } from '../workspace/money.js';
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

function createDraft(transaction, today) {
  if (!transaction) {
    return { ...emptyDraft, date: today ?? '' };
  }

  return {
    type: transaction.type,
    amount: formatMoney(transaction.amount),
    date: transaction.date,
    categoryId: transaction.categoryId,
    description: transaction.description ?? '',
  };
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

  if (draft.date.trim() === '') {
    errors.date = 'Enter a date.';
  } else if (!isValidDate(draft.date)) {
    errors.date = 'Use a valid YYYY-MM-DD date.';
  }

  if (matchingCategories.length === 0) {
    errors.categoryId = `Create a ${draft.type} category before saving.`;
  } else if (!matchingCategories.some((category) => category.id === draft.categoryId)) {
    errors.categoryId = 'Choose a matching category.';
  }

  return errors;
}

function TransactionEditorDialog({
  categories = [],
  currency,
  onClose,
  onNavigateCategories,
  onSubmit,
  today,
  transaction = null,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const fieldRefs = useRef({});
  const [draft, setDraft] = useState(() => createDraft(transaction, today));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isPending, setIsPending] = useState(false);
  const isEditing = Boolean(transaction);
  const matchingCategories = categories.filter((category) => category.type === draft.type);
  const selectedCategory = categories.find((category) => category.id === draft.categoryId);
  const hasCompatibleCategories = matchingCategories.length > 0;

  useEffect(() => {
    openerRef.current = document.activeElement;

    const focusTimer = window.setTimeout(() => {
      const focusable = getFocusableElements(dialogRef.current);
      focusable[0]?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      openerRef.current?.focus?.();
    };
  }, []);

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

  const handleTypeChange = (event) => {
    const nextType = event.target.value;

    setDraft((current) => {
      const isCurrentCategoryCompatible = categories.some((category) => (
        category.id === current.categoryId && category.type === nextType
      ));

      return {
        ...current,
        type: nextType,
        categoryId: isCurrentCategoryCompatible ? current.categoryId : '',
      };
    });
    setErrors((current) => ({
      ...current,
      type: undefined,
      categoryId: undefined,
    }));
    setFormError('');
  };

  const handleCategoryNavigation = () => {
    closeDialog();
    onNavigateCategories?.();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isPending) {
      return;
    }

    const nextErrors = validateDraft(draft, categories);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstField = Object.keys(nextErrors)[0];
      fieldRefs.current[firstField]?.focus();
      return;
    }

    const lockedErrors = validateDraft(draft, categories);

    if (Object.keys(lockedErrors).length > 0) {
      setErrors(lockedErrors);
      return;
    }

    const category = categories.find((item) => item.id === draft.categoryId);
    const values = {
      type: draft.type,
      amount: parseMoneyText(draft.amount.trim()),
      date: draft.date,
      categoryId: draft.categoryId,
      description: draft.description.trim(),
    };
    const payload = {
      id: transaction?.id ?? createTransactionId(),
      expectedRevision: transaction?.revision ?? null,
      values,
    };

    setIsPending(true);
    setFormError('');

    try {
      const result = await onSubmit(payload, {
        expectedCategoryRevision: category.revision,
      });

      if (result.status === 'ready') {
        setDraft(createDraft(null, today));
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
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      aria-modal="true"
      className="fixed inset-0 z-40 grid place-items-center bg-black/35 p-4"
      onKeyDown={handleKeyDown}
      role="dialog"
    >
      <motion.div
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="max-h-[calc(100vh-2rem)] w-full max-w-xl overflow-y-auto rounded-md border border-line bg-surface p-5 shadow-2xl"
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
              {isEditing ? 'Edit transaction' : 'Add transaction'}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted" id={descriptionId}>
              {isEditing
                ? 'Correct the committed transaction while preserving its identity.'
                : 'Save a browser-local transaction to this workspace.'}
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
              onChange={handleTypeChange}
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
            <Field
              error={errors.amount}
              hint={`Amount is saved in ${currency} with two decimal places.`}
              id="transaction-amount"
              label="Amount"
            >
              <TextInput
                error={errors.amount}
                id="transaction-amount"
                inputMode="decimal"
                onChange={(event) => updateDraft('amount', event.target.value)}
                placeholder="0.00"
                ref={(node) => {
                  fieldRefs.current.amount = node;
                }}
                value={draft.amount}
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
                value={draft.date}
              />
            </Field>
          </div>

          <Field
            error={errors.categoryId}
            hint={
              hasCompatibleCategories
                ? 'Only categories compatible with the selected type are shown.'
                : ''
            }
            id="transaction-category"
            label="Category"
          >
            <SelectField
              error={errors.categoryId}
              id="transaction-category"
              onChange={(event) => updateDraft('categoryId', event.target.value)}
              ref={(node) => {
                fieldRefs.current.categoryId = node;
              }}
              value={draft.categoryId}
            >
              <option value="">Choose category</option>
              {matchingCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
              {selectedCategory && selectedCategory.type !== draft.type ? (
                <option value={selectedCategory.id}>
                  {selectedCategory.name} (incompatible)
                </option>
              ) : null}
            </SelectField>
          </Field>

          {!hasCompatibleCategories ? (
            <div className="rounded-md border border-amber-soft bg-amber-soft px-3 py-3 text-sm text-amber-strong">
              <p className="font-semibold">No compatible category exists.</p>
              <p className="mt-1 leading-6">
                Add a {draft.type} category before saving this transaction.
              </p>
              <Button className="mt-3" onClick={handleCategoryNavigation} variant="secondary">
                <Tags aria-hidden="true" className="h-4 w-4" />
                Categories
              </Button>
            </div>
          ) : null}

          <Field id="transaction-description" label="Description">
            <textarea
              className="min-h-24 rounded-md border border-line bg-surface px-3 py-2 text-sm text-text transition duration-200 ease-out placeholder:text-muted focus:border-action focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-action/30"
              id="transaction-description"
              onChange={(event) => updateDraft('description', event.target.value)}
              placeholder="Optional note"
              value={draft.description}
            />
          </Field>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Button onClick={closeDialog} variant="secondary">
              Cancel
            </Button>
            <Button disabled={isPending} type="submit" variant="primary">
              <PendingLabel isPending={isPending} pendingText="Saving">
                {isEditing ? (
                  <Check aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Plus aria-hidden="true" className="h-4 w-4" />
                )}
                {isEditing ? 'Save changes' : 'Add transaction'}
              </PendingLabel>
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );

  return createPortal(dialog, document.body);
}

export function TransactionEditor({
  categories = [],
  currency,
  isOpen,
  onClose,
  onNavigateCategories,
  onSubmit,
  today,
  transaction = null,
}) {
  if (!isOpen) {
    return null;
  }

  const sessionKey = transaction
    ? `edit:${transaction.id}:${transaction.revision}`
    : 'new';

  return (
    <TransactionEditorDialog
      categories={categories}
      currency={currency}
      key={sessionKey}
      onClose={onClose}
      onNavigateCategories={onNavigateCategories}
      onSubmit={onSubmit}
      today={today}
      transaction={transaction}
    />
  );
}
