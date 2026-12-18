import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import App from './App.jsx';

describe('TASK-008 App integration recovery outcome', () => {
  let originalCrypto;
  let originalLocalStorage;
  let originalNavigator;

  beforeEach(() => {
    originalCrypto = global.crypto;
    originalLocalStorage = global.localStorage;
    originalNavigator = global.navigator;

    Object.defineProperty(global, 'crypto', {
      configurable: true,
      value: { randomUUID: () => 'task-008-app' },
    });
    Object.defineProperty(global, 'localStorage', {
      configurable: true,
      value: {
        getItem() {
          return '{unreadable';
        },
      },
    });
    Object.defineProperty(global, 'navigator', {
      configurable: true,
      value: {
        locks: {
          async request(name, options, callback) {
            return callback({ mode: options.mode, name });
          },
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(global, 'crypto', {
      configurable: true,
      value: originalCrypto,
    });
    Object.defineProperty(global, 'localStorage', {
      configurable: true,
      value: originalLocalStorage,
    });
    Object.defineProperty(global, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  });

  /**
   * feature_id: FEAT-000
   * run_id: 456e78e7ba4a4d0eb591feba554ffc9a
   * task_id: TASK-008
   * acceptance_criterion: AC-012
   * Verifies the real App/provider/shell integration renders a functional
   * recovery outcome instead of silently replacing invalid stored data.
   */
  test('renders recovery controls for invalid stored workspace data', () => {
    const html = renderToStaticMarkup(React.createElement(App));

    expect(html).toContain('Recovery download');
    expect(html).toContain('Download raw text');
    expect(html).toContain('No account, telemetry or URL data.');
  });
});
