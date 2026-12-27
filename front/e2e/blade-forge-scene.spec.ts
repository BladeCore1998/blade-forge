import { fileFixture } from './file-fixture'
import { expect, test, type Locator } from '@playwright/test'

async function sample(canvas: Locator) {
  return canvas.evaluate((node: HTMLCanvasElement) => {
    const { width, height } = node
    const image = document.createElement('canvas')
    image.width = width
    image.height = height
    const ctx = image.getContext('2d')!
    ctx.drawImage(node, 0, 0)
    const rgba = ctx.getImageData(0, 0, width, height).data
    let pixels = 0,
      brightness = 0,
      margin = Infinity
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 190) continue
      const x = (i / 4) % width,
        y = Math.floor(i / 4 / width)
      pixels++
      brightness += rgba[i] + rgba[i + 1]
      margin = Math.min(margin, x, y, width - x - 1, height - y - 1)
    }
    return { pixels, brightness, margin }
  })
}

test('铸剑台和剑身可独立触发联动，拖动只调整视角', async ({ page, isMobile }) => {
  test.setTimeout(90000)
  await page.goto('/')
  const scene = page.locator('.blade-forge-scene')
  const canvas = scene.locator('canvas')
  await expect(scene.getByRole('button', { name: '唤醒铸剑台' })).toBeVisible({ timeout: 30000 })
  await expect(page.locator('.forge-fallback')).toHaveCount(0)
  await expect.poll(async () => (await sample(canvas)).pixels, { timeout: 15000 }).toBeGreaterThan(1000)
  const start = await sample(canvas)
  expect(start.margin).toBeGreaterThan(1)
  await expect.poll(async () => (await sample(canvas)).brightness).not.toBe(start.brightness)
  const box = (await canvas.boundingBox())!
  const pick = async (x: number, y: number) => {
    const position = { x: box.width * x, y: box.height * y }
    if (isMobile) await canvas.tap({ position })
    else await canvas.click({ position })
  }
  await pick(0.5, 0.7)
  await expect(scene).toHaveAttribute('data-resonance', 'forge')
  await pick(0.48, 0.32)
  await expect(scene).toHaveAttribute('data-resonance', 'blade')
  await expect(scene).toHaveAttribute('data-resonance', 'idle', { timeout: 20000 })
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.7)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.64, box.y + box.height * 0.7, { steps: 4 })
  await page.mouse.up()
  await expect(scene).toHaveAttribute('data-resonance', 'idle')
  expect((await sample(canvas)).margin).toBeGreaterThan(1)
  await scene.getByTitle('视角复位').click()
  await scene.getByTitle('查看大图').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const file = scene.locator('input[type=file]')
  await file.setInputFiles(await fileFixture(page, '/forge.glb'))
  await expect(scene.getByTitle('恢复铸剑台')).toBeVisible()
  await expect(scene.getByRole('button', { name: '唤醒铸剑台' })).toHaveCount(0)
  await scene.getByTitle('恢复铸剑台').click()
  await expect(scene.getByRole('button', { name: '唤醒铸剑台' })).toBeVisible()
  await scene.getByTitle('自动旋转').focus()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('低动态模式保留键盘触发和缩放', async ({ page }) => {
  test.setTimeout(60000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const scene = page.locator('.blade-forge-scene')
  await expect(scene.getByTitle('播放动效')).toBeVisible({ timeout: 30000 })
  const canvas = scene.locator('canvas')
  await expect.poll(async () => (await sample(canvas)).pixels).toBeGreaterThan(1000)
  const idle = await sample(canvas)
  await scene.getByTitle('唤醒铸剑台').press('Enter')
  await expect(scene).toHaveAttribute('data-resonance', 'forge')
  await expect.poll(async () => (await sample(canvas)).brightness).not.toBe(idle.brightness)
  await scene.getByTitle('放大', { exact: true }).click()
  await expect.poll(async () => (await sample(canvas)).pixels).toBeGreaterThan(idle.pixels * 1.1)
})

test('WebGL 不可用时展示静态图，仍可进入实验区', async ({ page }) => {
  const viewerRequests: string[] = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (/\/(forge\.glb|forge-viewer[.-]|three-(core|viewer)-)/.test(path)) viewerRequests.push(path)
  })
  await page.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await page.goto('/')
  await expect(page.locator('.blade-forge-scene canvas')).toHaveCount(0)
  await expect
    .poll(() => page.locator('.forge-fallback').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0)
  await page.locator('.primary').click()
  await expect(page.locator('#experiments')).toBeInViewport()
  expect(viewerRequests).toEqual([])
})
