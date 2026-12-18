import { WorkspaceProvider } from './workspace/WorkspaceProvider.jsx';
import { WorkspaceShell } from './ui/WorkspaceShell.jsx';

function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell />
    </WorkspaceProvider>
  );
}

export default App;
