import { defineConfig, devices } from '@playwright/test'

const integration = process.env.E2E_API === '1'
const gateway = process.env.E2E_GATEWAY
const storage = process.env.E2E_RUSTFS === '1'
const mode = process.env.E2E_PRODUCTION === '1' ? 'start' : 'dev'

export default defineConfig({
  testDir: './e2e',
  // 真实素材联调默认串行，避免多个浏览器同时解码大图和 3D 模型耗尽内存。
  ...(storage ? { workers: 1, timeout: 90000, expect: { timeout: 30000 } } : {}),
  use: {
    baseURL: gateway || 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  webServer: gateway ? undefined : [
    ...(integration ? [{
      command: 'uv run --frozen ' + (storage ? '--env-file .env ' : '') + 'uvicorn app.main:app --host 127.0.0.1 --port 18001',
      cwd: '../backend',
      url: 'http://127.0.0.1:18001/api/v1/ready',
      env: { SITE_EMAIL: 'smoke@example.org', ASK_TEST_FIXTURE: '1', AGENT_API_KEY: '', MYSQL_HOST: '', ASK_REGISTRY: '',
        WORKFLOW_DB_PATH: '../output/workflow-e2e.sqlite3' },
    }] : []),
    {
      command: `pnpm ${mode} --host 127.0.0.1 --port 4173`,
      port: 4173,
      env: integration ? { API_ORIGIN: 'http://127.0.0.1:18001' } : {},
      reuseExistingServer: !integration && !process.env.CI,
    },
  ],
})
