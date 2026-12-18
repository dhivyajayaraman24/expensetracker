import { WorkspaceProvider } from './workspace/WorkspaceProvider.jsx';
import { WorkspaceShell } from './ui/WorkspaceShell.jsx';

const defaultWorkspaceDestination = 'dashboard';

function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell initialDestination={defaultWorkspaceDestination} />
    </WorkspaceProvider>
  );
}

export default App;
