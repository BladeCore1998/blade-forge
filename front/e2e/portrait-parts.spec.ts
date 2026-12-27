import { fileFixture } from './file-fixture'
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'

async function openParts(page: Page) {
  await page.goto('/tools/elaina')
  await page.getByRole('button', { name: '调整画面' }).click()
  await page.getByRole('combobox', { name: '动画主角' }).selectOption('voyage')
  const trigger = page.getByRole('button', { name: '分层与微动', exact: true })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: '立绘分层与微动' })
  const button = (name: string) => dialog.getByRole('button', { name, exact: true })
  await expect(button('中央刘海')).toBeVisible()
  return { trigger, dialog, button }
}

test('伊蕾娜默认紫瞳，键盘更换瞳色只改变眼部，重置后恢复', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 700 })
  const { trigger, button, dialog } = await openParts(page)
  const sampleEyes = () => dialog.getByLabel('原画分层预览').evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    const px = ctx.getImageData(0, 0, c.width, c.height).data
    let violet = 0, red = 0, other = 0
    for (let i = 0; i < px.length; i += 4) {
      const x = i / 4 % c.width, y = Math.floor(i / 4 / c.width)
      if (x >= 410 && x < 484 && y >= 215 && y < 248) {
        if (px[i + 2] > Math.max(px[i],px[i+1]) + 23) violet++
        red += px[i]
      } else other += px[i] + px[i + 1] + px[i + 2]
    }
    return { violet, red, other }
  })
  const initial = await sampleEyes()
  expect(initial.violet).toBeGreaterThan(160)
  await button('关闭分层与微动').click()
  const tone = (name: string) => page.getByRole('button', { name, exact: true })
  await tone('藤紫').press('Enter')
  await trigger.click()
  await expect(button('中央刘海')).toBeVisible()
  const lilac = await sampleEyes()
  expect(lilac.red).toBeGreaterThan(initial.red)
  expect(lilac.other).toEqual(initial.other)
  await button('关闭分层与微动').click()
  await tone('冬日可可').click()
  await expect(page.getByText('闭眼造型')).toBeVisible()
  await tone('重置实验').click()
  await expect(tone('紫罗兰')).toHaveAttribute('aria-pressed', 'true')
  expect(await trigger.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('原画可独显、组合、恢复和导出完整分层包', async ({ page }) => {
  test.setTimeout(60000)
  const { dialog, trigger, button } = await openParts(page)
  const preview = dialog.getByLabel('原画分层预览')
  const pixels = () => preview.evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    let count = 0
    for (let i = 3; i < data.length; i += 4) if (data[i]) count++
    return count
  })
  const total = await pixels()
  await button('中央刘海').click()
  await button('查看全幅').click()
  const fringe = await pixels()
  expect(fringe).toBeGreaterThan(0)
  expect(fringe).toBeLessThan(total)
  await expect(button('显示中央刘海')).toBeDisabled()
  await button('显示左侧刘海').click()
  expect(await pixels()).toBeGreaterThan(fringe)
  await button('显示全部').click()
  expect(await pixels()).toBe(total)
  await button('表情').click()
  await button('左眼瞳孔').click()
  const closeup = await pixels()
  await button('原图参照').click()
  expect(await pixels()).toBeGreaterThan(closeup)
  const single = page.waitForEvent('download')
  await button('导出可见层').click()
  const png = readFileSync(await (await single).path())
  await button('服饰').click()
  await expect(button('服装与躯干')).toBeVisible()

  const download = page.waitForEvent('download')
  await button('全部图层 ZIP').click()
  const files = unzipSync(readFileSync(await (await download).path()))
  expect(Object.keys(files)).toHaveLength(50)
  for (const part of ['左鬓细弧', '辫尾细丝', '右后长弧', '领结中心']) {
    expect(Object.keys(files).some(key => key.endsWith(part + '.png'))).toBe(true)
  }
  const pupil = Object.keys(files).find(key => key.endsWith('左眼瞳孔.png'))!
  expect(png.equals(files[pupil])).toBe(true)
  for (const data of Object.values(files)) {
    const png = Buffer.from(data)
    expect(png.toString('ascii', 1, 4)).toBe('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([864, 1152])
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('伊蕾娜录制可以取消，暂停预览时仍能逐帧导出八秒视频', async ({ page }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/elaina')
  await page.getByRole('button', { name: '调整画面' }).click()
  const start = page.getByRole('button', { name: '录制 8 秒' })
  await start.click()
  await page.getByRole('button', { name: '返回场景' }).click()
  await page.getByRole('button', { name: /^取消 \d+%/ }).click()
  await page.getByRole('button', { name: '调整画面' }).click()
  await expect(start).toBeVisible()
  const download = page.waitForEvent('download', { timeout: 80000 })
  await start.click()
  const file = await download
  expect(file.suggestedFilename()).toBe('elaina-flight.webm')
  const path = await file.path()
  await page.route('**/export-test.webm', route => route.fulfill({ path, contentType: 'video/webm' }))
  const metadata = await page.evaluate(async () => {
    const video = document.createElement('video')
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('视频解码失败'))
      video.src = '/export-test.webm'
    })
    return [video.videoWidth, video.videoHeight, video.duration]
  })
  expect(metadata).toEqual([1440, 864, 8])
  await expect(page.getByRole('button', { name: '播放人物动画' })).toBeVisible()
})

test('本地微动只处理导入图，支持键盘标记、检查闭眼、暂停和清空', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 690 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { dialog, button, trigger } = await openParts(page)
  await button('导入微动').click()
  const input = dialog.getByLabel('本地人物图')
  const preview = dialog.locator('.motion-target canvas')
  await expect(preview).toHaveCount(0)
  await input.setInputFiles(await fileFixture(page, '/studios/elaina/forest.webp'))
  await expect(dialog.getByRole('alert')).toContainText('透明背景')
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 600
    c.height = 480
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ffe5cc'
    ctx.fillRect(140, 60, 320, 360)
    ctx.fillStyle = '#413251'
    for (const x of [252, 348]) ctx.fillRect(x - 12, 180, 24, 24)
    return c.toDataURL().split(',')[1]
  })
  await input.setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(preview).toBeVisible()
  for (let i = 0; i < 4; i++) await preview.press('Shift+ArrowLeft')
  await preview.press('Enter')
  await expect(dialog.getByText('再点另一只眼睛的中心。')).toBeVisible()
  for (let i = 0; i < 8; i++) await preview.press('Shift+ArrowRight')
  await preview.press('Enter')
  await expect(button('播放')).toBeEnabled()
  const eye = () => preview.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(252, 192, 1, 1).data[0])
  const open = await eye()
  await button('检查闭眼').click()
  expect(await eye()).toBeGreaterThan(open)
  await button('右眼轻眨').click()
  expect(await eye()).toBe(open)
  await button('左眼轻眨').click()
  expect(await eye()).toBeGreaterThan(open)
  await button('返回预览').click()
  expect(await eye()).toBe(open)
  await preview.press('Space')
  await expect(button('暂停')).toBeVisible()
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await button('原画分层').click()
  await button('导入微动').click()
  await expect(button('播放')).toBeEnabled()
  await button('重新定位').click()
  await expect(button('录制 6 秒')).toBeDisabled()
  await button('关闭分层与微动').click()
  await trigger.click()
  await button('导入微动').click()
  await expect(preview).toHaveCount(0)
})
