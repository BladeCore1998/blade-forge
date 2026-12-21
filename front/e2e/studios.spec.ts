import { expect, test, type Locator } from '@playwright/test'

async function sample(canvas: Locator) {
  return canvas.evaluate((node: HTMLCanvasElement) => {
    const data = node.getContext('2d')!.getImageData(0, 0, node.width, node.height).data
    let lit = 0, hash = 0
    for (let i = 0; i < data.length; i += 16) {
      const energy = data[i] + data[i + 1] + data[i + 2]
      if (energy > 210) lit++
      hash = (Math.imul(hash, 31) + energy) | 0
    }
    return { lit, hash }
  })
}

for (const [id, name, palette] of [
  ['galaxy', '粒子星系', '蓝移'],
  ['aurora', '极光织机', '暮光'],
  ['kaleidoscope', '万花光绘', '霓虹'],
]) {
  test(`${name}可操作、换色、重置和导出`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/tools/' + id)
    const canvas = page.locator('.studio canvas')
    const button = (label: string) => page.getByRole('button', { name: label, exact: true })
    await expect(page.getByRole('heading', { name })).toBeVisible()
    await expect.poll(async () => (await sample(canvas)).lit).toBeGreaterThan(800)
    const initial = await sample(canvas)
    const drawing = id === 'kaleidoscope'
    if (drawing) {
      await button('清空画布').click()
      await expect.poll(async () => (await sample(canvas)).lit).toBeLessThan(800)
    } else {
      await expect(button('播放')).toBeVisible()
    }
    const before = await sample(canvas)
    const box = (await canvas.boundingBox())!
    const position = { x: box.width * .68, y: box.height * .34 }
    if (isMobile) await canvas.tap({ position })
    else {
      await page.mouse.move(box.x + position.x, box.y + position.y)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * .72, box.y + box.height * .65, { steps: 5 })
      await page.mouse.up()
    }
    await expect.poll(async () => (await sample(canvas)).hash).not.toBe(before.hash)
    if (drawing) {
      await button('撤销一笔').click()
      await expect.poll(async () => (await sample(canvas)).hash).toBe(before.hash)
      await button('重置实验').click()
    }
    const selected = button(palette)
    await selected.click()
    await expect(selected).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await sample(canvas)).hash).not.toBe(initial.hash)
    await page.getByRole('slider').first().press('End')
    await button('随机生成').click()
    await button('重置实验').click()
    await expect.poll(async () => (await sample(canvas)).hash).toBe(initial.hash)
    await button('查看大图').click()
    await expect(button('退出大图')).toBeVisible()
    await button('导出 PNG').focus()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true)
    await button('退出大图').press('Escape')
    await expect(button('查看大图')).toBeVisible()
    const saved = page.waitForEvent('download')
    await button('导出 PNG').click()
    expect((await saved).suggestedFilename()).toBe('blade-forge-' + id + '.png')
    if (!drawing) {
      await button('播放').click()
      await expect.poll(async () => (await sample(canvas)).hash).not.toBe(initial.hash)
      await button('暂停').click()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('从首页进入并轮换视觉实验时隔离会话', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#experiments')
  const cover = page.locator('[data-unit="galaxy"] img')
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(800)
  await cover.click()
  await page.getByRole('button', { name: '蓝移' }).click()
  for (const name of ['极光织机', '万花光绘', '粒子星系']) {
    await page.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
    await expect(page.locator('.studio canvas')).toBeInViewport()
  }
  await expect(page.getByRole('button', { name: '熔金' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: '返回实验单元' }).click()
  await expect(cover).toBeInViewport()
})
