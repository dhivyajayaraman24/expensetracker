import { useState } from 'react';
import {
  Check,
  CircleDollarSign,
  Pencil,
  Plus,
  Save,
  Tags,
  Trash2,
  X,
} from 'lucide-react';

import { STORAGE_STATUSES } from '../workspace/storage.js';
import { useWorkspace } from '../workspace/useWorkspace.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  PendingLabel,
  SelectField,
  TextInput,
} from '../ui/primitives.jsx';

const blankDraft = {
  name: '',
  type: 'expense',
};

function createCategoryId(type) {
  if (globalThis.crypto?.randomUUID) {
    return `category-${globalThis.crypto.randomUUID()}`;
  }

  return `category-${type}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getBudgetReference(budgets, categoryId) {
  const budget = budgets.find((item) => item.categoryId === categoryId);

  if (!budget) {
    return {
      blocksDeletion: false,
      text: 'No budget references.',
      tone: 'neutral',
    };
  }

  const hasPositiveHistory = budget.changes.some((change) => (
    change.limit !== null && change.limit > 0
  ));

  if (hasPositiveHistory) {
    return {
      blocksDeletion: true,
      text: 'Retained positive budget history blocks deletion.',
      tone: 'amber',
    };
  }

  return {
    blocksDeletion: false,
    text: 'Stopped-only budget metadata will be removed.',
    tone: 'blue',
  };
}

function getCategoryStats(workspace, category) {
  const transactionCount = workspace.transactions.filter((transaction) => (
    transaction.categoryId === category.id
  )).length;
  const budgetReference = getBudgetReference(workspace.budgets, category.id);

  return {
    budgetReference,
    blocksDeletion: transactionCount > 0 || budgetReference.blocksDeletion,
    transactionCount,
  };
}

function sortByName(categories) {
  return [...categories].sort((left, right) => left.name.localeCompare(right.name));
}

function CategoryCard({
  category,
  isPending,
  onDelete,
  onRename,
  stats,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [error, setError] = useState('');
  const TypeIcon = category.type === 'income' ? CircleDollarSign : Tags;

  const reset = () => {
    setName(category.name);
    setError('');
    setIsEditing(false);
  };

  const submitRename = async (event) => {
    event.preventDefault();

    const trimmedName = name.trim();

    if (trimmedName === '') {
      setError('Enter a category name.');
      return;
    }

    try {
      await onRename(category, trimmedName);
      setIsEditing(false);
      setError('');
    } catch (renameError) {
      setError(renameError.message);
    }
  };

  return (
    <article className="grid gap-4 rounded-md border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge tone={category.type === 'income' ? 'green' : 'amber'}>
            {category.type === 'income' ? 'Income' : 'Expense'}
          </Badge>
          {isEditing ? (
            <form className="mt-3 grid gap-3" onSubmit={submitRename}>
              <Field error={error} id={`rename-${category.id}`} label="Category name">
                <TextInput
                  autoFocus
                  error={error}
                  id={`rename-${category.id}`}
                  onChange={(event) => {
                    setName(event.target.value);
                    setError('');
                  }}
                  value={name}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button disabled={isPending} type="submit" variant="primary">
                  <PendingLabel isPending={isPending} pendingText="Saving">
                    <Save aria-hidden="true" className="h-4 w-4" />
                    Save name
                  </PendingLabel>
                </Button>
                <Button onClick={reset} variant="secondary">
                  <X aria-hidden="true" className="h-4 w-4" />
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <h3 className="mt-3 break-words font-heading text-2xl font-semibold text-text">
              {category.name}
            </h3>
          )}
        </div>
        <span className="rounded-md bg-soft p-2 text-action">
          <TypeIcon aria-hidden="true" className="h-5 w-5" />
        </span>
      </div>

      <div className="grid gap-2 text-sm leading-6 text-muted">
        <p>
          <span className="font-semibold text-text">{stats.transactionCount}</span>
          {' '}
          transaction{stats.transactionCount === 1 ? '' : 's'} linked
        </p>
        <p>
          <span className="font-semibold text-text">Budget:</span>
          {' '}
          {stats.budgetReference.text}
        </p>
      </div>

      {!isEditing ? (
        <div className="flex flex-wrap justify-end gap-2">
          <IconButton
            disabled={isPending}
            label={`Rename ${category.name}`}
            onClick={() => setIsEditing(true)}
          >
            <Pencil aria-hidden="true" className="h-4 w-4" />
          </IconButton>
          <IconButton
            disabled={isPending}
            label={`Delete ${category.name}`}
            onClick={() => onDelete(category, stats)}
            variant="danger"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        </div>
      ) : null}
    </article>
  );
}

function CategoryPanel({
  categories,
  isPending,
  onAddFocus,
  onDelete,
  onRename,
  title,
  type,
  workspace,
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted">
            {type === 'income' ? 'Incoming labels' : 'Outgoing labels'}
          </p>
          <h3 className="font-heading text-2xl font-semibold text-text">{title}</h3>
        </div>
        <Badge tone={type === 'income' ? 'green' : 'amber'}>
          {categories.length} categor{categories.length === 1 ? 'y' : 'ies'}
        </Badge>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          action={(
            <Button onClick={() => onAddFocus(type)} variant="primary">
              <Plus aria-hidden="true" className="h-4 w-4" />
              Add {type} category
            </Button>
          )}
          title={`No ${type} categories`}
        >
          Add a label before saving matching transactions.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          {categories.map((category) => (
            <CategoryCard
              category={category}
              isPending={isPending}
              key={category.id}
              onDelete={onDelete}
              onRename={onRename}
              stats={getCategoryStats(workspace, category)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

export function Categories({ onNotify }) {
  const { commands, workspace } = useWorkspace();
  const [draft, setDraft] = useState(blankDraft);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [pendingCategoryId, setPendingCategoryId] = useState('');
  const isPending = pendingCategoryId !== '';

  if (!workspace) {
    return (
      <Card className="p-6">
        <EmptyState title="Workspace unavailable">
          Use the recovery notice to restore or reset the local workspace.
        </EmptyState>
      </Card>
    );
  }

  const expenseCategories = sortByName(
    workspace.categories.filter((category) => category.type === 'expense'),
  );
  const incomeCategories = sortByName(
    workspace.categories.filter((category) => category.type === 'income'),
  );

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError('');
  };

  const focusAddType = (type) => {
    setDraft((current) => ({ ...current, type }));
    window.requestAnimationFrame(() => {
      document.getElementById('category-name')?.focus();
    });
  };

  const handleAddCategory = async (event) => {
    event.preventDefault();

    const trimmedName = draft.name.trim();

    if (trimmedName === '') {
      setErrors({ name: 'Enter a category name.' });
      return;
    }

    setPendingCategoryId('new');
    setFormError('');

    try {
      const result = await commands.addCategory(
        {
          id: createCategoryId(draft.type),
          name: trimmedName,
          type: draft.type,
        },
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        setDraft({ ...blankDraft, type: draft.type });
        onNotify?.({
          tone: 'success',
          title: 'Category added',
          message: `${trimmedName} is available for ${draft.type} records.`,
        });
      } else {
        setFormError('The category could not be saved. Your draft is still here.');
      }
    } catch (error) {
      setFormError(error.message);
    } finally {
      setPendingCategoryId('');
    }
  };

  const handleRename = async (category, nextName) => {
    setPendingCategoryId(category.id);

    try {
      const result = await commands.renameCategory(
        category.id,
        category.revision,
        nextName,
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status !== STORAGE_STATUSES.READY) {
        throw new Error('The category name could not be saved. Try again after recovery.');
      }

      onNotify?.({
        tone: 'success',
        title: 'Category renamed',
        message: 'Linked records now show the new label.',
      });
    } finally {
      setPendingCategoryId('');
    }
  };

  const handleDelete = async (category, stats) => {
    if (stats.blocksDeletion) {
      onNotify?.({
        tone: 'warning',
        title: 'Category not deleted',
        message:
          'Reassign or remove linked transactions, and remove retained positive budget limits first.',
      });
      return;
    }

    const confirmed = window.confirm(
      `Delete ${category.name}? This category is not used by transactions.`,
    );

    if (!confirmed) {
      return;
    }

    setPendingCategoryId(category.id);

    try {
      const result = await commands.deleteCategory(
        category.id,
        category.revision,
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        onNotify?.({
          tone: 'success',
          title: 'Category deleted',
          message: stats.budgetReference.tone === 'blue'
            ? 'Stopped-only budget metadata was removed too.'
            : 'The unused label was removed.',
        });
      } else {
        onNotify?.({
          tone: 'warning',
          title: 'Category not deleted',
          message: 'The committed category was preserved. Try again after recovery.',
        });
      }
    } catch (error) {
      onNotify?.({
        tone: 'error',
        title: 'Category not deleted',
        message: error.message,
      });
    } finally {
      setPendingCategoryId('');
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="green">Organization</Badge>
          <h2
            className="mt-3 font-heading text-4xl font-semibold text-text sm:text-5xl"
            id="workspace-heading"
            tabIndex="-1"
          >
            Categories
          </h2>
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <form className="grid gap-4 lg:grid-cols-[1fr_13rem_auto]" onSubmit={handleAddCategory}>
          <Field error={errors.name} id="category-name" label="Category name">
            <TextInput
              error={errors.name}
              id="category-name"
              onChange={(event) => updateDraft('name', event.target.value)}
              placeholder="Label name"
              value={draft.name}
            />
          </Field>
          <Field id="category-type" label="Type">
            <SelectField
              id="category-type"
              onChange={(event) => updateDraft('type', event.target.value)}
              value={draft.type}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </SelectField>
          </Field>
          <div className="flex items-end">
            <Button disabled={isPending} type="submit" variant="primary">
              <PendingLabel isPending={pendingCategoryId === 'new'} pendingText="Saving">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add category
              </PendingLabel>
            </Button>
          </div>
        </form>
        {formError ? (
          <p className="mt-4 rounded-md border border-red-soft bg-red-soft px-3 py-2 text-sm text-red-strong">
            {formError}
          </p>
        ) : null}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <CategoryPanel
          categories={expenseCategories}
          isPending={isPending}
          onAddFocus={focusAddType}
          onDelete={handleDelete}
          onRename={handleRename}
          title="Expense categories"
          type="expense"
          workspace={workspace}
        />
        <CategoryPanel
          categories={incomeCategories}
          isPending={isPending}
          onAddFocus={focusAddType}
          onDelete={handleDelete}
          onRename={handleRename}
          title="Income categories"
          type="income"
          workspace={workspace}
        />
      </div>

      <div className="rounded-md border border-green-soft bg-green-soft px-4 py-3 text-sm leading-6 text-green-strong">
        <div className="flex gap-2">
          <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
          <p>
            Renames keep the category ID and type, so linked forms, tables, charts,
            budgets and exports use the new label without changing amounts.
          </p>
        </div>
      </div>
    </div>
  );
}
