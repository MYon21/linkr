import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./qa",
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: "http://localhost:8080",
    trace: "off",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:8080",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } },
    },
    {
      name: "laptop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "tablet",
      use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } },
    },
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } },
    },
    { name: "small", use: { ...devices["Desktop Chrome"], viewport: { width: 320, height: 568 } } },
  ],
});
