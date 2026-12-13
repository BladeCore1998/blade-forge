import { expect, test } from '@playwright/test'

test('direct history routes render their tools', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto('/tools/codec')
  await expect(page.getByRole('heading', { name: '编解码工作台' })).toBeVisible()

  await page.goto('/tools/json-diff')
  await expect(page.getByRole('heading', { name: 'JSON 对比检查器' })).toBeVisible()
  expect(requests.some(url => /forge-viewer|forge\.glb/.test(url))).toBe(false)
})

test('hero action leads to the experiment unit section', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /进入实验单元/ }).click()
  await expect(page.locator('#experiments')).toBeInViewport()
})

test('炉印随导航尺寸变化，减少动态时聚焦只点亮台面', async ({ page, isMobile }) => {
  await page.goto('/tools/codec')
  const brand = page.getByRole('link', { name: 'Blade Forge', exact: true })
  const mark = brand.locator('[data-forge-mark]')
  const blade = mark.locator('[data-blade-symbol]')
  const bench = mark.locator('[data-forge-bench]')
  const size = isMobile ? '29px' : '34px'
  await expect(mark).toHaveCSS('width', size)
  await expect(mark).toHaveCSS('height', size)
  await expect(bench).toHaveCSS('filter', 'none')

  await page.keyboard.press('Tab')
  await expect(blade).not.toHaveCSS('transform', 'none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(blade).toHaveCSS('transform', 'none')
  await expect(bench).not.toHaveCSS('filter', 'none')
  await page.keyboard.press('Tab')
  await expect(bench).toHaveCSS('filter', 'none')
})
