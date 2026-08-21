import { expect, test } from '@playwright/test'

test('direct history routes render their tools', async ({ page }) => {
  await page.goto('/tools/codec')
  await expect(page.getByRole('heading', { name: '编解码工作台' })).toBeVisible()

  await page.goto('/tools/json-diff')
  await expect(page.getByRole('heading', { name: 'JSON 对比检查器' })).toBeVisible()
})

test('hero action leads to the experiment unit section', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /进入实验单元/ }).click()
  await expect(page.locator('#experiments')).toBeInViewport()
})
