import { WorkspaceProvider } from './workspace/WorkspaceProvider.jsx';
import { WorkspaceShell } from './ui/WorkspaceShell.jsx';

const initialWorkspaceDestination = 'dashboard';

function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell initialDestination={initialWorkspaceDestination} />
    </WorkspaceProvider>
  );
}

export default App;
