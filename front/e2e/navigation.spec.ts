import { expect, test } from '@playwright/test'

test('direct history routes render their tools', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto('/tools/codec')
  await expect(page.getByRole('heading', { name: '编解码工作台' })).toBeVisible()

  await page.goto('/tools/json-diff')
  await expect(page.getByRole('heading', { name: 'JSON 对比检查器' })).toBeVisible()
  await page.getByRole('link', { name: '通用简报' }).click()
  await expect(page.getByRole('heading', { name: '通用简报' })).toBeVisible()
  await expect(page.getByRole('link', { name: '编解码工作台' })).toHaveAttribute('href', '/tools/codec')
  expect(requests.some(url => /forge-viewer|forge\.glb/.test(url))).toBe(false)
  expect(requests.filter(url => new URL(url).pathname.startsWith('/api/'))).toEqual([])
})

test('资料接口离线时保留默认资料，工具仍可直接使用', async ({ page }) => {
  // 单独验证接口降级，避免软件渲染 3D 场景影响移动端导航。
  await page.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await page.route('**/api/v1/site', route => route.fulfill({ status: 503, json: {} }))
  const response = page.waitForResponse('/api/v1/site')
  await page.goto('/')
  expect((await response).status()).toBe(503)
  await expect(page.locator('#about a')).toContainText('bladecore@foxmail.com')
  await page.getByRole('link', { name: /编解码工作台/ }).click()
  await page.getByLabel('输入内容').fill('Blade Forge')
  await expect(page.getByLabel('转换结果')).not.toHaveValue('')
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

test('刷新工具页会创建新会话，未知单元返回 404', async ({ page }) => {
  await page.goto('/tools/codec')
  await page.getByLabel('输入内容').fill('Blade Forge')
  await expect(page.getByLabel('转换结果')).not.toHaveValue('')
  await page.reload()
  await expect(page.getByLabel('输入内容')).toHaveValue('')
  await expect(page.getByLabel('转换结果')).toHaveValue('')
  const missing = await page.request.get('/tools/missing')
  expect(missing.status()).toBe(404)
})

if (process.env.E2E_API === '1') {
  test('经同源 API 获取公开配置并在首页展示', async ({ page }) => {
    const site = page.waitForResponse('/api/v1/site')
    await page.goto('/')
    const response = await site
    expect(response.request().method()).toBe('GET')
    expect(response.ok()).toBe(true)
    expect((await response.json()).email).toBe('smoke@example.org')
    await expect(page.locator('#about a')).toHaveAttribute('href', /^mailto:smoke@example\.org\?subject=/)
  })
}
