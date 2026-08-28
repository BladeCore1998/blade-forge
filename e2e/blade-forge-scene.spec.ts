import { expect, test } from '@playwright/test'

test('Blade Forge scene initializes a WebGL drawing surface', async ({ page }) => {
  await page.goto('/')

  const canvas = page.locator('.blade-forge-scene canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.forge-fallback')).toBeHidden()

  await expect.poll(async () => canvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement
    const context = canvasElement.getContext('webgl2') ?? canvasElement.getContext('webgl')

    return Boolean(context && canvasElement.width > 0 && canvasElement.height > 0)
  }), { timeout: 3000 }).toBe(true)
})

test('Blade Forge scene identifies its load-bearing refractory forge bench', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-forge-bench', 'refractory-workbench')
})

test('Blade Forge scene keeps the bench outline local without a floating arena frame', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-forge-outline', 'bench-only')
  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-bench-surface', 'layered-industrial')
})

test('Blade Forge scene removes the stray front guide line from the bench', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-bench-guide', 'removed')
})

test('Blade Forge scene initializes a concentrated laser finishing contact', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-laser-finish', 'plasma-strike')
})

test('Blade Forge scene initializes a concentrated blade energy envelope', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-blade-edge', 'energy-envelope')
})

test('Blade Forge scene uses a softened volumetric energy field', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-energy-field', 'soft-volumetric')
})

test('Blade Forge scene tapers the blade from the emitter instead of using a square root', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-blade-root', 'tapered-emitter')
})

test('Blade Forge scene uses reinforced physical cradle supports', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-blade-cradle', 'reinforced-industrial')
  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-cradle-contact', 'dark-pad')
  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-cradle-accent', 'removed')
})

test('mouse movement steers the laser polishing focus across the blade', async ({ page }) => {
  await page.goto('/')

  const scene = page.locator('.blade-forge-scene')
  const bounds = await scene.boundingBox()
  if (!bounds) throw new Error('Blade Forge scene bounds are unavailable')

  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Viewport size is unavailable')

  const visibleLeft = Math.max(bounds.x, 1)
  const visibleRight = Math.min(bounds.x + bounds.width, viewport.width - 1)
  const firstX = visibleLeft + (visibleRight - visibleLeft) * 0.3
  const secondX = visibleLeft + (visibleRight - visibleLeft) * 0.7
  const y = Math.max(bounds.y + 1, Math.min(bounds.y + bounds.height - 1, viewport.height * 0.52))
  const expectedControl = (x: number) => String(Math.round(((x - bounds.x) / bounds.width) * 100))

  await page.mouse.move(firstX, y)
  await expect(scene).toHaveAttribute('data-laser-control', expectedControl(firstX))

  await page.mouse.move(secondX, y)
  await expect(scene).toHaveAttribute('data-laser-control', expectedControl(secondX))
})
