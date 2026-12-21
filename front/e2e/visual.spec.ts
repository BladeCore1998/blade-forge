import { expect, test } from '@playwright/test'

test('capture launch views for visual review', async ({ page }, testInfo) => {
  const suffix = testInfo.project.name
  await page.goto('/')
  await expect(page.getByRole('button', { name: '唤醒铸剑台' })).toBeVisible({ timeout: 25000 })
  await expect(page.getByRole('button', { name: '导航菜单' })).toBeVisible({ visible: suffix === 'mobile' })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `output/playwright/home-${suffix}.png`, fullPage: true })

  await page.goto('/tools/codec')
  await page.screenshot({ path: `output/playwright/codec-${suffix}.png`, fullPage: true })

  await page.goto('/tools/json-diff')
  await page.getByLabel('左侧 JSON').fill('{"status":"ready","items":[1,2]}')
  await page.getByLabel('右侧 JSON').fill('{"status":"running","items":[1,3,5]}')
  await page.screenshot({ path: `output/playwright/json-diff-${suffix}.png`, fullPage: true })
})
