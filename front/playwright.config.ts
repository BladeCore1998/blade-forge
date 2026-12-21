import { defineConfig, devices } from '@playwright/test'

const integration = process.env.E2E_API === '1'
const mode = process.env.E2E_PRODUCTION === '1' ? 'start' : 'dev'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  webServer: [
    ...(integration ? [{
      command: 'uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000',
      cwd: '../backend',
      url: 'http://127.0.0.1:8000/api/v1/ready',
      env: { SITE_EMAIL: 'smoke@example.org' },
    }] : []),
    {
      command: `pnpm ${mode} --hostname 127.0.0.1 --port 4173`,
      port: 4173,
      reuseExistingServer: !integration && !process.env.CI,
    },
  ],
})
