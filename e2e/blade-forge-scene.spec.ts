import { expect, test } from '@playwright/test'

test('Blade Forge scene renders a visible WebGL canvas', async ({ page }) => {
  await page.goto('/')

  const canvas = page.locator('.blade-forge-scene canvas')
  await expect(canvas).toBeVisible()

  const renderedPixels = await canvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement
    const context = canvasElement.getContext('webgl2') ?? canvasElement.getContext('webgl')

    if (!context) return 0

    const pixels = new Uint8Array(canvasElement.width * canvasElement.height * 4)
    context.readPixels(0, 0, canvasElement.width, canvasElement.height, context.RGBA, context.UNSIGNED_BYTE, pixels)

    let visiblePixels = 0
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] > 0) visiblePixels += 1
    }

    return visiblePixels
  })

  expect(renderedPixels).toBeGreaterThan(100)
})

test('Blade Forge scene identifies its load-bearing refractory forge bench', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.blade-forge-scene')).toHaveAttribute('data-forge-bench', 'refractory-workbench')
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
