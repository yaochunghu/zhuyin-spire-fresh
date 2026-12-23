import { spawnSync } from "node:child_process";
import { defineConfig } from "@playwright/test";
const systemChrome = spawnSync("which", ["google-chrome"], {
  encoding: "utf8",
});
const chrome =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
  (systemChrome.status === 0 ? systemChrome.stdout.trim() : undefined);
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 30000,
  workers: 2,
  projects: [
    { name: "chromium", use: { browserName: "chromium", launchOptions: chrome ? { executablePath: chrome } : {} } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  webServer: [{
    command: "npm run dev -- --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  }, {
    command: "npm run preview -- --port 4273 --strictPort",
    url: "http://127.0.0.1:4273",
    reuseExistingServer: !process.env.CI,
  }],
});
