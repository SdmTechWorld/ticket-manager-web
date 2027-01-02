import { defineConfig } from '@playwright/test'

const baseURL = 'https://127.0.0.1:4182'

export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  reporter: 'line',
  preserveOutput: 'never',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.E2E_CHROMIUM },
  },
  webServer: {
    command: 'node e2e/preview.mjs',
    url: baseURL,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
  },
})
