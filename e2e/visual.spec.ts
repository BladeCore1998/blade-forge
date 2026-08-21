import { test } from '@playwright/test'

test('capture launch views for visual review', async ({ page }, testInfo) => {
  const suffix = testInfo.project.name
  await page.goto('/')
  await page.screenshot({ path: `output/playwright/home-${suffix}.png`, fullPage: true })

  await page.goto('/tools/codec')
  await page.screenshot({ path: `output/playwright/codec-${suffix}.png`, fullPage: true })

  await page.goto('/tools/json-diff')
  await page.getByLabel('左侧 JSON').fill('{"status":"ready","items":[1,2]}')
  await page.getByLabel('右侧 JSON').fill('{"status":"running","items":[1,3,5]}')
  await page.screenshot({ path: `output/playwright/json-diff-${suffix}.png`, fullPage: true })
})
