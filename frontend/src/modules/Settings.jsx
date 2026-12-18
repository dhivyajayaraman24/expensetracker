import { useState } from 'react';
import {
  Database,
  Download,
  FileWarning,
  MonitorCog,
  Moon,
  Settings as SettingsIcon,
  Sun,
} from 'lucide-react';

import { getExportTransactions } from '../workspace/domain.js';
import {
  buildTransactionsCsv,
  createDownloadFilename,
  downloadTextFile,
} from '../workspace/downloads.js';
import { SUPPORTED_CURRENCIES } from '../workspace/schema.js';
import { STORAGE_STATUSES } from '../workspace/storage.js';
import { useWorkspace } from '../workspace/useWorkspace.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Notice,
  PendingLabel,
  SelectField,
} from '../ui/primitives.jsx';

const themeLabels = {
  dark: 'Moon',
  light: 'Sun',
};

function getDownloadToast(mode) {
  return {
    tone: 'success',
    title: 'Export initiated',
    message: `${mode} CSV generation completed and the browser download was requested.`,
  };
}

export function Settings({ onNotify }) {
  const { commands, mutationSupported, rawText, status, workspace } = useWorkspace();
  const [pendingPreference, setPendingPreference] = useState('');
  const [pendingDownload, setPendingDownload] = useState('');

  if (!workspace) {
    return (
      <Card className="p-6">
        <EmptyState title="Settings unavailable">
          Use the recovery notice to download raw local data or reset the profile.
        </EmptyState>
      </Card>
    );
  }

  const { currency, theme } = workspace.preferences;
  const canMutatePreferences = Boolean(mutationSupported && workspace);
  const recordCount = workspace.transactions.length;

  const savePreference = async (patch, successMessage) => {
    if (!canMutatePreferences || pendingPreference !== '') {
      return;
    }

    setPendingPreference(Object.keys(patch)[0]);

    try {
      const result = await commands.updatePreferences(
        workspace.preferences.revision,
        patch,
        { expectedWorkspaceId: workspace.workspaceId },
      );

      if (result.status === STORAGE_STATUSES.READY) {
        onNotify({
          tone: 'success',
          title: 'Preference saved',
          message: successMessage,
        });
      } else {
        onNotify({
          tone: 'warning',
          title: 'Preference not saved',
          message: 'The committed value did not change. Try again after recovery.',
        });
      }
    } catch (error) {
      onNotify({
        tone: 'error',
        title: 'Preference not saved',
        message: error.message,
      });
    } finally {
      setPendingPreference('');
    }
  };

  const changeCurrency = (nextCurrency) => {
    if (nextCurrency === currency) {
      return;
    }

    savePreference(
      { currency: nextCurrency },
      `Amounts now display as ${nextCurrency}; stored numbers were not converted.`,
    );
  };

  const switchTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';

    savePreference(
      { theme: nextTheme },
      `${themeLabels[nextTheme]} theme is now active.`,
    );
  };

  const downloadCsv = (safe) => {
    const mode = safe ? 'Safe' : 'Exact';

    if (recordCount === 0) {
      onNotify({
        tone: 'warning',
        title: 'No records to export',
        message: 'Add transactions before creating a CSV export.',
      });
      return;
    }

    if (!safe) {
      const confirmed = window.confirm(
        'Exact CSV preserves stored text verbatim, including spreadsheet formula-like text. Import every text column as text.',
      );

      if (!confirmed) {
        return;
      }
    }

    setPendingDownload(safe ? 'safe' : 'exact');

    try {
      const records = getExportTransactions(workspace);
      const csv = buildTransactionsCsv(records, { safe });

      downloadTextFile({
        filename: createDownloadFilename(
          safe ? 'expenseflow-safe-transactions' : 'expenseflow-exact-transactions',
          'csv',
        ),
        mimeType: 'text/csv',
        text: csv,
      });
      onNotify(getDownloadToast(mode));
    } catch (error) {
      onNotify({
        tone: 'error',
        title: 'Export failed',
        message: error.message,
      });
    } finally {
      setPendingDownload('');
    }
  };

  return (
    <div className="grid gap-6">
      <div>
        <Badge tone="blue">Preferences</Badge>
        <h2
          className="mt-3 font-heading text-4xl font-semibold text-text sm:text-5xl"
          id="workspace-heading"
          tabIndex="-1"
        >
          Settings
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-muted">Display currency</p>
              <h3 className="font-heading text-2xl font-semibold text-text">
                Currency
              </h3>
            </div>
            <span className="rounded-md bg-soft p-2 text-action">
              <SettingsIcon aria-hidden="true" className="h-5 w-5" />
            </span>
          </div>
          <Field
            hint="Changing currency updates formatting only. Transaction amounts are not converted."
            id="settings-currency"
            label="Currency"
          >
            <SelectField
              disabled={!canMutatePreferences || pendingPreference !== ''}
              id="settings-currency"
              onChange={(event) => changeCurrency(event.target.value)}
              value={currency}
            >
              {SUPPORTED_CURRENCIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </SelectField>
          </Field>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-muted">Appearance</p>
              <h3 className="font-heading text-2xl font-semibold text-text">
                {themeLabels[theme]} theme
              </h3>
            </div>
            <span className="rounded-md bg-soft p-2 text-action">
              <MonitorCog aria-hidden="true" className="h-5 w-5" />
            </span>
          </div>
          <Button
            disabled={!canMutatePreferences || pendingPreference !== ''}
            onClick={switchTheme}
            variant="secondary"
          >
            <PendingLabel
              isPending={pendingPreference === 'theme'}
              pendingText="Saving"
            >
              {theme === 'dark' ? (
                <Sun aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Moon aria-hidden="true" className="h-4 w-4" />
              )}
              Switch theme
            </PendingLabel>
          </Button>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-muted">Export transactions</p>
            <h3 className="font-heading text-2xl font-semibold text-text">
              CSV downloads
            </h3>
          </div>
          <span className="rounded-md bg-soft p-2 text-action">
            <Download aria-hidden="true" className="h-5 w-5" />
          </span>
        </div>
        <p className="text-sm leading-6 text-muted">
          Exports use all committed transaction records, newest first, regardless
          of filters in other views. The browser is asked to save the file; the
          app cannot verify that the file was saved.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            disabled={pendingDownload !== ''}
            onClick={() => downloadCsv(true)}
            variant="primary"
          >
            <PendingLabel isPending={pendingDownload === 'safe'} pendingText="Exporting">
              <Download aria-hidden="true" className="h-4 w-4" />
              Download safe CSV
            </PendingLabel>
          </Button>
          <Button
            disabled={pendingDownload !== ''}
            onClick={() => downloadCsv(false)}
            variant="secondary"
          >
            <PendingLabel
              isPending={pendingDownload === 'exact'}
              pendingText="Exporting"
            >
              <FileWarning aria-hidden="true" className="h-4 w-4" />
              Download exact CSV
            </PendingLabel>
          </Button>
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-muted">Browser-local storage</p>
            <h3 className="font-heading text-2xl font-semibold text-text">
              Local profile
            </h3>
          </div>
          <span className="rounded-md bg-soft p-2 text-action">
            <Database aria-hidden="true" className="h-5 w-5" />
          </span>
        </div>
        <div className="grid gap-3 text-sm leading-6 text-muted">
          <p>
            Records stay in this browser profile. Other people with access to
            this profile can view them.
          </p>
          <p>
            Clearing browser storage can remove this workspace. Downloaded files
            are local copies and are not in-app restore mechanisms.
          </p>
          <p>
            Status: {status}; stored value {rawText ? 'exists' : 'has not been saved yet'}.
          </p>
        </div>
        {!mutationSupported ? (
          <div className="mt-4">
            <Notice title="Read-only mode" tone="warning">
              Exclusive Web Locks are unavailable, so readable exports are still
              allowed but settings and other mutations are blocked.
            </Notice>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
