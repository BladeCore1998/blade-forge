import { expect, test } from '@playwright/test'

test('codec tool converts Base64 locally', async ({ page }) => {
  await page.goto('/tools/codec')
  await page.getByLabel('输入内容').fill('你好')
  await expect(page.getByLabel('转换结果')).toHaveValue('5L2g5aW9')
})

test('JSON inspector retains summary when one side becomes invalid', async ({ page }) => {
  await page.goto('/tools/json-diff')
  await page.getByLabel('左侧 JSON').fill('{"a":1}')
  await page.getByLabel('右侧 JSON').fill('{"a":2,"b":true}')
  await expect(page.getByRole('button', { name: /新增 1/ })).toBeVisible()
  await page.getByLabel('左侧 JSON').fill('{')
  await expect(page.getByText('左侧 JSON：')).toBeVisible()
  await expect(page.getByRole('button', { name: /新增 1/ })).toBeVisible()
})
