import { expect, test } from '@playwright/test'
import { studios, utilities } from '../src/config/site'

test('direct history routes render their tools', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto('/tools/workflow')
  await expect(page.getByRole('heading', { name: '工作流配置' })).toBeVisible()
  await page.goto('/tools/brief')
  await expect(page.getByRole('heading', { name: '通用简报' })).toBeVisible()
  await expect(page.getByRole('link', { name: '智能问数' })).toHaveAttribute('href', '/tools/ask-data')
  await page.goBack()
  await expect(page.getByRole('heading', { name: '工作流配置' })).toBeVisible()
  expect(requests.some(url => /forge-viewer|forge\.glb/.test(url))).toBe(false)
  const calls = requests.map(url => new URL(url).pathname).filter(path => path.startsWith('/api/'))
  expect([...new Set(calls)]).toEqual(['/api/v1/workflow/sessions'])
})

test('资料接口离线时保留默认资料，工具仍可直接使用', async ({ page }) => {
  // 单独验证接口降级，避免软件渲染 3D 场景影响移动端导航。
  await page.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await page.route('**/api/v1/site', route => route.fulfill({ status: 503, json: {} }))
  const response = page.waitForResponse('/api/v1/site')
  await page.goto('/')
  expect((await response).status()).toBe(503)
  await expect(page.locator('#about a')).toContainText('bladecore@foxmail.com')
  await page.getByRole('link', { name: /工作流配置/ }).click()
  await expect(page.getByRole('button', { name: '需求分派与通知' })).toBeVisible()
})

test('hero action leads to the experiment unit section', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /进入实验单元/ }).click()
  await expect(page.locator('#experiments')).toBeInViewport()
})

test('键盘筛选实验单元，切换主题时保留选择和统一的卡片尺寸', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await page.goto('/#experiments')
  const filters = page.getByRole('group', { name: '筛选实验单元' })
  const titles = page.locator('#experiments h3')
  const cards = page.locator('#experiments .experiment-card')
  const visualTitles = studios.map(unit => unit.title)
  const toolTitles = utilities.map(unit => unit.title)
  const allTitles = [...visualTitles, ...toolTitles]
  await expect(titles).toHaveText(allTitles)
  const size = await cards.first().evaluate(card => [card.clientWidth, card.clientHeight])
  async function expectCardSizes(count: number) {
    const sizes = await cards.evaluateAll(cards => cards.map(card => [card.clientWidth, card.clientHeight]))
    expect(sizes).toEqual(Array(count).fill(size))
  }
  await expectCardSizes(allTitles.length)
  const tools = filters.getByRole('button', { name: '实用工具' })
  await tools.press('Enter')
  await expect(tools).toHaveAttribute('aria-pressed', 'true')
  await expect(titles).toHaveText(toolTitles)
  await page.getByRole('button', { name: '切换到明亮主题' }).press('Space')
  await expect(tools).toHaveAttribute('aria-pressed', 'true')
  await expectCardSizes(toolTitles.length)
  await filters.getByRole('button', { name: '视觉实验' }).press('Space')
  await expect(titles).toHaveText(visualTitles)
  await expectCardSizes(visualTitles.length)
  await filters.getByRole('button', { name: '全部' }).press('Enter')
  await expectCardSizes(allTitles.length)
})

test('炉印随导航尺寸变化，减少动态时聚焦只点亮台面', async ({ page, isMobile }) => {
  await page.goto('/tools/brief')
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
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/skyline')
  const palette = page.getByRole('button', { name: '蓝调时刻' })
  await palette.click()
  await expect(palette).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(palette).toHaveAttribute('aria-pressed', 'false')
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
