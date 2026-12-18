import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    trace: "on",
    screenshot: "on",
    video: "on"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: [
    {
      command:
        "python -m pip install -r requirements.txt && cd ../frontend && npm install && npm run build && cd ../backend && python -m uvicorn api.main:app --host 127.0.0.1 --port 4173",
      cwd: "../backend",
      url: "http://127.0.0.1:4173/api/health",
      reuseExistingServer: false,
      timeout: 180000
    }
  ]
});
