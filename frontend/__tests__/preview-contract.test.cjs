const fs = require('node:fs');
const path = require('node:path');

const workspaceRoot = path.resolve(__dirname, '..', '..');

function readJson(relativePath) {
  const filePath = path.join(workspaceRoot, relativePath);

  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

/**
 * run_id: 26661cf0224f4966899df8a44956e9bb
 * task_id: TASK-001
 * acceptance_criterion: AC-001
 * Verifies the manifest process contracts and direct npm dev entry script.
 */
test('declares BuildIQ preview contracts and Vite dev entry', () => {
  const manifest = readJson('buildiq.preview.json');
  const packageJson = readJson('frontend/package.json');

  expect(manifest).toEqual({
    version: 1,
    processes: [
      {
        type: 'fastapi',
        workdir: 'backend',
        entrypoint: 'api.main:app',
        healthPath: '/api/health',
      },
      {
        type: 'react',
        workdir: 'frontend',
      },
    ],
  });
  expect(packageJson.scripts.dev).toBe('vite --host 0.0.0.0');
  expect(packageJson.dependencies.react).toBeDefined();
  expect(packageJson.dependencies.vite).toBeDefined();
});
