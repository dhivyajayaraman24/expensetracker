import { useState } from 'react';
import { Download, RotateCcw, ShieldAlert } from 'lucide-react';

import {
  buildRecoveryText,
  createDownloadFilename,
  downloadTextFile,
} from '../workspace/downloads.js';
import { Button, Card, Notice, PendingLabel } from './primitives.jsx';

export function RecoveryNotice({
  commands,
  mutationSupported,
  onNotify,
  rawText,
}) {
  const [rawDownloadRequested, setRawDownloadRequested] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const hasRawText = typeof rawText === 'string';

  if (!hasRawText) {
    return null;
  }

  const downloadRaw = () => {
    try {
      downloadTextFile({
        filename: createDownloadFilename('expenseflow-raw-recovery', 'txt'),
        mimeType: 'text/plain',
        text: buildRecoveryText(rawText),
      });
      setRawDownloadRequested(true);
      onNotify({
        tone: 'success',
        title: 'Recovery download initiated',
        message: 'The browser was asked to save the raw local storage text.',
      });
    } catch (error) {
      onNotify({
        tone: 'error',
        title: 'Recovery download failed',
        message: error.message,
      });
    }
  };

  const resetWorkspace = async () => {
    const confirmed = window.confirm(
      'Reset the unreadable browser-local workspace? This clears the captured local storage value only if it has not changed.',
    );

    if (!confirmed) {
      return;
    }

    setIsResetting(true);

    try {
      await commands.reset({ expectedRawText: rawText });
      onNotify({
        tone: 'success',
        title: 'Workspace reset',
        message: 'Unreadable local storage was cleared after checking it had not changed.',
      });
    } catch (error) {
      onNotify({
        tone: 'error',
        title: 'Workspace not reset',
        message: error.message,
      });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <Card className="mb-6 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-red-strong">
            <ShieldAlert aria-hidden="true" className="h-5 w-5" />
            <h2 className="font-heading text-2xl font-semibold text-text">
              Recovery download
            </h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted">
            This download contains the sensitive raw browser-local value exactly
            as stored. It is for manual recovery review, not an in-app restore
            mechanism.
          </p>
        </div>
        <Button onClick={downloadRaw} variant="primary">
          <Download aria-hidden="true" className="h-4 w-4" />
          Download raw text
        </Button>
      </div>

      {!mutationSupported ? (
        <div className="mt-4">
          <Notice title="Reset unavailable" tone="warning">
            Exclusive Web Locks are unavailable, so this browser cannot mutate
            or reset local storage from the app.
          </Notice>
        </div>
      ) : null}

      {rawDownloadRequested && mutationSupported ? (
        <div className="mt-4 flex flex-col gap-3 rounded-md border border-red-soft bg-red-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-6 text-red-strong">
            After preserving the raw text, you can reset this profile. The app
            checks the captured value again before clearing it.
          </p>
          <Button disabled={isResetting} onClick={resetWorkspace} variant="danger">
            <PendingLabel isPending={isResetting} pendingText="Resetting">
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Reset local data
            </PendingLabel>
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
