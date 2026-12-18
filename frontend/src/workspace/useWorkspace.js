import { useContext } from 'react';

import { WorkspaceContext } from './workspace-context.js';

export function useWorkspace() {
  const context = useContext(WorkspaceContext);

  if (context === null) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  }

  return context;
}
