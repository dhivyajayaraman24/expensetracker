import { WorkspaceProvider } from './workspace/WorkspaceProvider.jsx';
import { WorkspaceShell } from './ui/WorkspaceShell.jsx';

function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell initialDestination="dashboard" />
    </WorkspaceProvider>
  );
}

export default App;
