import { defineConfig, devices } from "@playwright/test";

const runningServer = process.env.CPNS_E2E_BASE_URL;
const baseURL = runningServer || "http://localhost:3105";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: runningServer ? undefined : {
    command: "npx next dev --port 3105",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
