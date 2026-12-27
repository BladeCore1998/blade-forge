import { fileFixture } from './file-fixture'
import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'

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

test('都市暮轨可操作、换色、重置和导出', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/skyline')
  const canvas = page.locator('.studio canvas')
  const button = (label: string) => page.getByRole('button', { name: label, exact: true })
  await expect(page.getByRole('heading', { name: '都市暮轨' })).toBeVisible()
  await expect.poll(async () => (await sample(canvas)).lit).toBeGreaterThan(800)
  const initial = await sample(canvas)
  await expect(button('播放')).toBeVisible()
  const box = (await canvas.boundingBox())!
  const position = { x: box.width * .68, y: box.height * .34 }
  if (isMobile) await canvas.tap({ position })
  else {
    await page.mouse.move(box.x + position.x, box.y + position.y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * .72, box.y + box.height * .65, { steps: 5 })
    await page.mouse.up()
  }
  await expect.poll(async () => (await sample(canvas)).hash).not.toBe(initial.hash)
  const selected = button('蓝调时刻')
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
  expect((await saved).suggestedFilename()).toBe('blade-forge-skyline.png')
  await button('播放').click()
  await expect.poll(async () => (await sample(canvas)).hash).not.toBe(initial.hash)
  await button('暂停').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('都市暮轨可进入伊蕾娜，返回后再次打开恢复初始配色', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#experiments')
  const cover = page.locator('[data-unit="skyline"] img')
  await cover.click()
  const nav = page.getByRole('navigation', { name: '实验单元导航' })
  await expect(nav.getByRole('link')).toHaveCount(2)
  await nav.getByRole('link', { name: '魔女之旅 · 伊蕾娜' }).click()
  await expect(page.getByRole('heading', { name: '魔女之旅 · 伊蕾娜' })).toBeVisible()
  await page.goBack()
  const palette = page.getByRole('button', { name: '蓝调时刻' })
  await palette.click()
  await expect(palette).toHaveAttribute('aria-pressed', 'true')
  await nav.getByRole('link', { name: '返回实验单元' }).click()
  await expect(cover).toBeInViewport()
  await cover.click()
  await expect(palette).toHaveAttribute('aria-pressed', 'false')
})

test('都市暮轨支持键盘取景、大图唤醒和刷新复位', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/skyline')
  const canvas = page.locator('.studio canvas')
  await expect.poll(async () => (await sample(canvas)).lit).toBeGreaterThan(800)
  const initial = await sample(canvas)
  await canvas.press('ArrowRight')
  await expect.poll(async () => (await sample(canvas)).hash).not.toBe(initial.hash)
  const moved = await sample(canvas)
  await page.getByRole('button', { name: '切换到明亮主题' }).click()
  expect(await sample(canvas)).toEqual(moved)
  await canvas.press('Space')
  await expect.poll(async () => (await sample(canvas)).hash).not.toBe(moved.hash)
  await canvas.press('Space')
  await expect(page.getByRole('button', { name: '播放' })).toBeVisible()
  await page.getByRole('button', { name: '查看大图' }).click()
  const toolbar = page.getByRole('dialog').locator('.toolbar')
  expect(await canvas.evaluate(el => el.clientWidth === innerWidth && el.clientHeight === innerHeight)).toBe(true)
  await expect(toolbar).toHaveCSS('opacity', '0')
  const paused = await sample(canvas)
  if (isMobile) await canvas.tap({ position: { x: 60, y: 250 } })
  else await page.mouse.move(65, 120)
  await expect(toolbar).toHaveCSS('opacity', '1')
  expect(await sample(canvas)).toEqual(paused)
  await canvas.press('Escape')
  await page.reload()
  await expect.poll(() => sample(canvas)).toEqual(initial)
  await page.getByRole('link', { name: '返回实验单元' }).click()
  const cover = page.locator('[data-unit="skyline"] img')
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(800)
  await cover.click()
  await expect(page.getByRole('heading', { name: '都市暮轨' })).toBeVisible()
})

async function adjust(page: Page) {
  await page.getByRole('button', { name: '调整画面' }).click()
}

test('五组旅途预设只动风景，可暂停、导出并收起调整', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  if (isMobile) await page.setViewportSize({ width: 320, height: 710 })
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('.elaina-paper canvas')
  const save = button('导出图片')
  await expect(page.getByText('仅在浏览器本地处理')).toHaveCount(0)
  await expect(page.locator('.elaina button:visible')).toHaveCount(10)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(save.locator('span')).toBeVisible()
  const region = (face: boolean) => canvas.evaluate((node: HTMLCanvasElement, face) => {
    const ctx = node.getContext('2d')!
    const data = face ? ctx.getImageData(1240, 531, 160, 82) : ctx.getImageData(0, 0, 480, 1200)
    return data.data.reduce((h, value) => Math.imul(h ^ value, 16777619), 1)
  }, face)
  for (const name of ['海风启程', '落日来信', '樱花祭', '林间灯语', '初雪之夜']) {
    const choice = button('应用预设「' + name + '」')
    await choice.press('Enter')
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    await expect(button('暂停背景动画')).toBeEnabled()
    const face = await region(true)
    const background = await region(false)
    await expect.poll(() => region(false)).not.toBe(background)
    expect(await region(true)).toBe(face)
  }
  await canvas.press('Space')
  await expect(button('播放背景动画')).toBeVisible()
  const paused = await sample(canvas)
  await button('调整画面').press('Enter')
  await expect(page.getByRole('slider', { name: '播放速度' })).toBeVisible()
  await button('返回场景').press('Enter')
  await expect(button('调整画面')).toBeFocused()
  expect(await sample(canvas)).toEqual(paused)
  const download = page.waitForEvent('download')
  await save.click()
  expect((await download).suggestedFilename()).toBe('blade-forge-elaina.png')
  await button('播放背景动画').click()
  await expect.poll(() => sample(canvas)).not.toEqual(paused)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

// 在半身取景下检查嘴内的粉色区域，避免把静止的闭唇线误判成原画笑容。
async function smilePixels(canvas: Locator, x: number, y: number, width: number) {
  return canvas.evaluate((node: HTMLCanvasElement, box) => {
    const data = node.getContext('2d')!.getImageData(box.x, box.y, box.width, 64).data
    let count = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 132 && data[i] - data[i + 1] > 45 && data[i + 1] < 220) count++
    }
    return count
  }, { x, y, width })
}

test('云上飞行大图适应横竖屏，人物可见，导出和退出仍保留横幅', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('.elaina-paper canvas')
  await expect(button('导出图片')).toBeEnabled()
  const initial = await sample(canvas)
  await button('查看大图').click()
  const coversWindow = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const rect = node.getBoundingClientRect()
    return rect.width === innerWidth && rect.height === innerHeight &&
      Math.abs(node.width / node.height - innerWidth / innerHeight) < .005
  })
  await expect.poll(coversWindow).toBe(true)
  // 竖屏若直接从横幅中心裁切，双眼和嘴会被挤出画面。
  const smile = () => canvas.evaluate((c: HTMLCanvasElement) => {
    const data = c.getContext('2d')!.getImageData(c.width * .41, c.height * .435, c.width * .34, c.height * .12).data
    let count = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 174 && data[i] - data[i + 1] > 45 && data[i + 1] < 220) count++
    }
    return count / (c.width * c.height)
  })
  expect(await smile()).toBeGreaterThan(.0005)
  const download = page.waitForEvent('download')
  await button('导出图片').click()
  const png = readFileSync(await (await download).path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2000, 1200])
  await page.setViewportSize({ width: 844, height: 390 })
  await expect.poll(coversWindow).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(coversWindow).toBe(true)
  await canvas.press('Escape')
  await expect(button('查看大图')).toBeVisible()
  await expect.poll(() => sample(canvas)).toEqual(initial)
  await button('查看大图').click()
  const still = await sample(canvas)
  await canvas.press('ArrowRight')
  expect(await sample(canvas)).not.toEqual(still)
  await canvas.press('Space')
  await expect(button('暂停人物动画')).toBeVisible()
  await button('退出大图').click()
  await expect(canvas).toHaveAttribute('width', '2000')
  await expect(button('暂停人物动画')).toBeVisible()
})

test('云上飞行全幅连通两侧，头发和帽檐独立运动，笑容保持固定', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 936, height: 501 })
  await page.goto('/tools/elaina')
  await adjust(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('全幅').press('Enter')
  await expect(button('导出图片')).toBeEnabled()
  await button('查看大图').click()
  const canvas = page.locator('.elaina-paper canvas')
  const areas = () => canvas.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    const scale = c.width / 1672, top = c.height / 2 - 478 * scale
    function box(x: number, y: number, w: number, h: number) {
      const data = ctx.getImageData(x*scale,top+y*scale,w*scale,h*scale).data
      let hash = 1, dark = 0
      for (let i=0; i<data.length; i+=4) {
        hash = Math.imul(hash ^ data[i],16777619)
        if (data[i+1]<156 && data[i+3]===255) dark++
      }
      return { hash, dark }
    }
    // 握点外的木杆止于右侧帽檐下方，旧杆尖的位置只保留云层。
    return { ratio: c.width/c.height, bag: box(297,571,215,133).dark,
      broom: box(1250,760,103,34).dark, beyondTip: box(1390,772,166,32).dark,
      far: box(523,749,86,62).hash, near: box(701,763,94,67).hash,
      straw: box(150,552,163,110).hash, clouds: box(116,823,290,59).hash,
      hat: box(1100,160,88,88).hash, hair: box(1200,399,140,176).hash, smile: box(960,355,30,23).hash }
  })
  await expect.poll(async () => (await areas()).ratio).toBeCloseTo(936/501,2)
  const initial = await areas()
  expect(initial.bag).toBeGreaterThan(500)
  expect(initial.broom).toBeGreaterThan(75)
  expect(initial.beyondTip).toBeLessThan(initial.broom / 5)
  await canvas.press('Space')
  await expect.poll(async () => (await areas()).hat).not.toBe(initial.hat)
  await expect.poll(async () => (await areas()).hair).not.toBe(initial.hair)
  for (const part of ['far','near','straw','clouds'] as const) {
    await expect.poll(async () => (await areas())[part]).not.toBe(initial[part])
  }
  expect((await areas()).smile).toBe(initial.smile)
  await canvas.press('Space')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(async () => (await areas()).ratio).toBeCloseTo(390/844,2)
  const opaque = await canvas.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    return [0,c.width-1].every(x => [0,c.height-1].every(y => ctx.getImageData(x,y,1,1).data[3]===255))
  })
  expect(opaque).toBe(true)
  await canvas.press('Escape')
  await expect(button('全幅')).toHaveAttribute('aria-pressed','true')
  const ride = page.getByRole('slider', {name:'飞行摆幅'})
  await expect(ride).toHaveValue('68')
  await ride.press('Home')
  await expect(ride).toHaveValue('0')
  await button('半身').press('Enter')
  await expect(ride).toHaveCount(0)
  await button('全幅').press('Enter')
  await expect(ride).toHaveValue('0')
})

test('伊蕾娜默认播放云上飞行，保留原画笑容，眼睑与发辫分别运动', async ({ page, isMobile }) => {
  test.setTimeout(55000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  if (isMobile) await page.setViewportSize({width:320,height:720})
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', {name,exact:true})
  const canvas = page.locator('.elaina-paper canvas')
  await expect(button('暂停人物动画')).toBeEnabled()
  await expect(canvas).toHaveAccessibleName(/伊蕾娜微动，云上飞行/)
  await expect.poll(() => smilePixels(canvas, 1365, 677, 96)).toBeGreaterThan(2400)
  const area = (x: number,y: number,w: number,h: number) => canvas.evaluate((c: HTMLCanvasElement,box) => {
    const bytes = c.getContext('2d')!.getImageData(box.x,box.y,box.w,box.h).data
    return bytes.reduce((hash,v) => Math.imul(hash^v,16777619),1)
  },{x,y,w,h})
  const mouth = () => area(1365,677,96,64)
  const eyes = () => area(1466,477,151,110)
  const hair = () => area(707,720,148,111)
  const clouds = () => area(35,388,392,417)
  // 右侧四列是掠过手指的鬓发，手部采样只取不被发丝遮住的区域。
  const hand = () => area(957,604,26,43)
  const brim = () => area(334,115,362,167)
  const temple = () => area(1002,623,44,54)
  const hat = page.getByRole('slider',{name:'帽檐摆幅'})
  const sky = page.getByRole('slider',{name:'云海动效'})
  const initial = await mouth(), eye = await eyes(), braid = await hair(), grip = await hand(), skyFrame = await clouds()
  const edge = await brim(), lock = await temple()
  await expect.poll(brim).not.toEqual(edge)
  await expect.poll(temple).not.toEqual(lock)
  await expect.poll(clouds).not.toEqual(skyFrame)
  await expect.poll(hair).not.toEqual(braid)
  await expect.poll(eyes,{timeout:12000,intervals:[60]}).not.toEqual(eye)
  await button('暂停人物动画').click()
  expect(await mouth()).toBe(initial)
  expect(await hand()).toBe(grip)
  await adjust(page)
  const strand = await hair()
  await hat.press('Home')
  await sky.press('Home')
  const fixedHat = await brim()
  const staticSky = await clouds()
  expect(await hair()).toBe(strand)
  await button('播放人物动画').click()
  await expect.poll(hair).not.toEqual(strand)
  await button('暂停人物动画').click()
  expect(await clouds()).toBe(staticSky)
  expect(await brim()).toBe(fixedHat)
  await page.getByRole('slider',{name:'发丝摆幅'}).press('Home')
  const fixedLock = await temple()
  await hat.press('End')
  await sky.press('End')
  const still = await hair(), dynamicSky = await clouds(), raised = await brim()
  await button('播放人物动画').click()
  await expect.poll(brim).not.toEqual(raised)
  await expect.poll(clouds).not.toEqual(dynamicSky)
  await button('暂停人物动画').click()
  expect(await hair()).toBe(still)
  expect(await temple()).toBe(fixedLock)
  await button('单眼轻眨').press('Enter')
  expect(await mouth()).toBe(initial)
  const old = await sample(canvas)
  await page.getByRole('slider',{name:'人物光彩'}).press('End')
  expect(await sample(canvas)).not.toEqual(old)
  await button('分层与微动').click()
  await expect(page.getByText('云上飞行 · 52 层')).toBeVisible()
  await page.keyboard.press('Escape')
  await button('重置实验').click()
  await expect(button('暂停人物动画')).toBeEnabled()
  await expect(sky).toHaveValue('76')
  await expect(hat).toHaveValue('62')
  expect(await mouth()).toBe(initial)
  expect(await page.evaluate(()=> document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('海风启程恢复灰之魔女静态立绘，持杖微动只从动画菜单选择', async ({ page, isMobile }) => {
  test.setTimeout(60000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  if (isMobile) await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('.elaina-paper canvas')
  const expectHarbor = async () => {
    await expect(button('导出图片')).toBeEnabled()
    await expect(canvas).toHaveAccessibleName(/伊蕾娜微动，晴日海港/)
    await button('返回场景').click()
    await expect(button('应用预设「海风启程」')).toHaveAttribute('aria-pressed', 'false')
    await adjust(page)
    await expect(button('紫罗兰')).toHaveAttribute('aria-pressed', 'true')
    await expect(button('淡然')).toHaveAttribute('aria-pressed', 'true')
    await expect(button('暂停人物动画')).toBeEnabled()
    await expect(page.getByRole('combobox', { name: '动画主角' })).toHaveValue('voyage')
  }
  const harbor = button('应用预设「海风启程」')
  await harbor.press('Enter')
  await expect(button('导出图片')).toBeEnabled()
  await expect(harbor).toHaveAttribute('aria-pressed', 'true')
  await expect(harbor.locator('img').last()).toHaveAttribute('src', /thumbs\/witch.webp$/)
  await expect(canvas).toHaveAccessibleName(/伊蕾娜，灰之魔女，晴日海港/)
  await button('暂停背景动画').click()
  await adjust(page)
  await expect(button('灰之魔女')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('录制 8 秒')).toHaveCount(0)
  const stillHarbor = await sample(canvas)
  await button('人物微动').click()
  await expect(button('播放人物动画')).toBeEnabled()
  await button('返回场景').click()
  await harbor.click()
  await expect.poll(() => sample(canvas)).toEqual(stillHarbor)
  await button('播放背景动画').click()
  await adjust(page)
  await button('人物微动').click()
  await page.getByRole('combobox', { name: '动画主角' }).selectOption('voyage')
  await expectHarbor()
  await button('暂停人物动画').click()
  await button('面部').click()
  await page.getByRole('checkbox', { name: '透明背景' }).check()
  const face = await sample(canvas)
  await button('全身').click()
  expect(await sample(canvas)).not.toEqual(face)
  await button('半身').click()
  // 在透明底上分别抽取帽檐、原画笑容、扶帽的手、魔杖和衣袖，禁止整张人物抖动。
  const anchors = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const ctx = node.getContext('2d')!
    return [[1094, 259], [1140, 627], [706, 590], [1678, 715], [1556, 1010]].map(([x,y]) =>
      ctx.getImageData(x-23, y-10, 46, 20).data.reduce((hash, v) => Math.imul(hash ^ v, 16777619), 1))
  })
  const before = await anchors()
  expect(await smilePixels(canvas, 1098, 600, 78)).toBeGreaterThan(1200)
  await button('浅笑').press('Enter')
  expect(await anchors()).toEqual(before)
  await button('淡然').click()
  const irisPixels = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const data = node.getContext('2d')!.getImageData(990, 460, 248, 151).data
    let total = 0
    for (let i = 0; i < data.length; i += 4) if (data[i+2] > Math.max(data[i],data[i+1]) + 34) total++
    return total
  })
  await button('播放人物动画').click()
  await expect.poll(irisPixels, { timeout: 12000, intervals: [50, 80] }).toBeGreaterThan(450)
  await expect.poll(irisPixels, { timeout: 12000, intervals: [50, 80] }).toBeLessThan(450)
  await button('暂停人物动画').click()
  const hair = page.getByRole('slider', { name: '发丝摆幅' })
  await hair.fill('0')
  const still = await sample(canvas)
  await hair.fill('100')
  expect(await sample(canvas)).not.toEqual(still)
  expect(await anchors()).toEqual(before)
  await page.getByRole('checkbox', { name: '透明背景' }).uncheck()
  await button('播放人物动画').click()
  const mode = page.getByRole('combobox', { name: '动画主角' })
  await mode.selectOption('traveler')
  await expect(button('暂停人物动画')).toBeEnabled()
  await expect(canvas).toHaveAccessibleName(/原创人物晴汐，晴日海港/)
  // 只读人物眼部，防止背景在播放而人物静止也通过。
  const eyes = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const data = node.getContext('2d')!.getImageData(960, 420, 340, 160).data
    let count = 0
    for (let i = 0; i < data.length; i += 4) if (data[i + 2] > data[i] + 25) count++
    return count
  })
  const initial = await eyes()
  await expect.poll(eyes).not.toEqual(initial)
  await button('暂停人物动画').click()
  await button('轻眨').click()
  await page.getByRole('slider', { name: '发丝摆幅' }).fill('0')
  await page.getByRole('slider', { name: '呼吸幅度' }).fill('0')
  const calm = await sample(canvas)
  await button('微笑').press('Enter')
  expect(await sample(canvas)).not.toEqual(calm)
  const paused = await sample(canvas)
  const speed = page.getByRole('slider', { name: '播放速度' })
  await speed.fill('160')
  await button('切换到明亮主题').click()
  expect(await sample(canvas)).toEqual(paused)
  const download = page.waitForEvent('download')
  await button('导出图片').click()
  expect((await download).suggestedFilename()).toBe('blade-forge-qingxi.png')
  await canvas.press('Space')
  await expect.poll(() => sample(canvas)).not.toEqual(paused)
  await button('角色立绘').click()
  await expect(canvas).toHaveAccessibleName(/伊蕾娜，灰之魔女/)
  await expect(button('导出图片')).toBeEnabled()
  await button('暂停背景动画').click()
  const portrait = await sample(canvas)
  await button('查看大图').click()
  await canvas.press('Escape')
  expect(await sample(canvas)).toEqual(portrait)
  await button('播放背景动画').click()
  await button('人物微动').click()
  await mode.selectOption('traveler')
  await expect(button('微笑')).toHaveAttribute('aria-pressed', 'true')
  await expect(speed).toHaveValue('160')
  await button('暂停人物动画').click()
  await page.reload()
  await adjust(page)
  await expect(mode).toHaveValue('flight')
  await mode.selectOption('traveler')
  await expect(button('暂停人物动画')).toBeEnabled()
  await expect(button('俏皮眨眼')).toHaveAttribute('aria-pressed', 'true')
  await expect(speed).toHaveValue('100')
  await button('重置实验').click()
  await expect(mode).toHaveValue('flight')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('动态风景尊重减少动态效果设置，仍可手动播放和切换风景', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('.elaina-paper canvas')
  await expect(button('播放人物动画')).toBeEnabled()
  await adjust(page)
  await page.getByRole('combobox', { name: '动画主角' }).selectOption('landscape')
  await expect(button('播放风景')).toBeEnabled()
  await button('月夜水城').click()
  await expect(button('播放风景')).toBeEnabled()
  await expect(canvas).toHaveAccessibleName(/动态风景，月夜水城/)
  const paused = await sample(canvas)
  await button('播放风景').click()
  await expect.poll(() => sample(canvas)).not.toEqual(paused)
  await button('春日来信').click()
  await expect(canvas).toHaveAccessibleName(/伊蕾娜，春日来信，月夜水城/)
  await expect(button('暂停背景动画')).toBeEnabled()
})

test('伊蕾娜可独立换装、换景和取景，明暗主题不改变插画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const requests: string[] = []
  page.on('request', request => {
    if (request.method() !== 'GET' || new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.url())
  })
  await page.goto('/tools/elaina')
  await adjust(page)
  const canvas = page.locator('.studio canvas')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('角色立绘').click()
  await expect(button('导出图片')).toBeEnabled()
  const initial = await sample(canvas)
  await button('春日来信').press('Enter')
  await expect(button('春日来信')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await sample(canvas)).hash).not.toBe(initial.hash)
  const spring = await sample(canvas)
  await button('暮色花田').click()
  await expect(canvas).toHaveAccessibleName(/春日来信，暮色花田/)
  await expect.poll(async () => (await sample(canvas)).hash).not.toBe(spring.hash)
  const meadow = await sample(canvas)
  await canvas.press('ArrowLeft')
  expect(await sample(canvas)).not.toEqual(meadow)
  const moved = await sample(canvas)
  await button('切换到明亮主题').click()
  expect(await sample(canvas)).toEqual(moved)
  await page.getByRole('slider', { name: '人物大小' }).press('End')
  await button('水平翻转人物').click()
  await expect(button('水平翻转人物')).toHaveAttribute('aria-pressed', 'true')
  await button('查看大图').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const enlarged = await sample(canvas)
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .4, box.y + box.height * .45)
  await page.mouse.up()
  expect(await sample(canvas)).not.toEqual(enlarged)
  await canvas.press('Escape')
  await button('重置实验').click()
  await button('角色立绘').click()
  await expect.poll(() => sample(canvas)).toEqual(initial)
  await button('随机生成').click()
  await expect(button('灰之魔女')).toHaveAttribute('aria-pressed', 'false')
  await page.reload()
  await adjust(page)
  await button('角色立绘').click()
  await expect.poll(() => sample(canvas)).toEqual(initial)
  expect(requests).toEqual([])
  await page.getByRole('link', { name: '返回实验单元' }).click()
  const cover = page.locator('[data-unit="elaina"] img')
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(800)
  await cover.click()
  await expect(page.getByRole('heading', { name: '魔女之旅 · 伊蕾娜' })).toBeVisible()
})

test('伊蕾娜加载失败可重试，透明头像保留 Alpha 并按所选画幅导出', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/elaina/flight.png', route => route.abort())
  await page.goto('/tools/elaina')
  const save = page.getByRole('button', { name: '导出图片' })
  await expect(page.getByRole('alert')).toContainText('插画加载失败')
  await expect(save).toBeDisabled()
  await page.unroute('**/elaina/flight.png')
  await page.getByRole('button', { name: '重新加载' }).click()
  await expect(save).toBeEnabled()
  await adjust(page)
  await page.getByRole('button', { name: '冬日可可' }).click()
  await page.getByRole('button', { name: '月夜水城' }).click()
  await page.getByRole('button', { name: '壁纸' }).click()
  const canvas = page.locator('.studio canvas')
  await expect(canvas).toHaveAttribute('width', '1080')
  await expect(canvas).toHaveAttribute('height', '1920')
  const view = (await canvas.boundingBox())!
  const toolbar = (await page.locator('.studio .toolbar').boundingBox())!
  expect(view.y + view.height).toBeLessThanOrEqual(toolbar.y + 1)
  expect(view.width / view.height).toBeCloseTo(9 / 16)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: '头像' }).click()
  await page.getByRole('checkbox', { name: '透明背景' }).check()
  await expect(page.getByRole('slider', { name: '背景虚化' })).toBeDisabled()
  await page.getByRole('slider', { name: '画面色温' }).press('Home')
  const file = page.waitForEvent('download')
  await save.click()
  const download = await file
  expect(download.suggestedFilename()).toBe('blade-forge-elaina.png')
  const path = info.outputPath('elaina.png')
  await download.saveAs(path)
  await page.route('**/export.png', route => route.fulfill({ path }))
  const result = await page.evaluate(async () => {
    const img = new Image()
    img.src = '/export.png'
    await img.decode()
    const target = document.createElement('canvas')
    target.width = target.height = 1440
    const ctx = target.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const pixels = ctx.getImageData(0, 0, 1440, 1440).data
    return {
      size: [img.naturalWidth, img.naturalHeight],
      transparent: pixels.some((value, i) => i % 4 === 3 && value === 0),
      face: ctx.getImageData(720, 720, 1, 1).data[3],
    }
  })
  expect(result.size).toEqual([1440, 1440])
  expect(result.transparent).toBe(true)
  expect(result.face).toBeGreaterThan(240)
  await page.getByRole('button', { name: '晴日海港' }).click()
  await expect(page.getByRole('checkbox', { name: '透明背景' })).not.toBeChecked()
})

test('伊蕾娜分层取景，切换画幅保留位置，只按需请求原图', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const images = new Set<string>()
  page.on('request', request => {
    const match = new URL(request.url()).pathname.match(/^\/studios\/elaina\/(\w+)\.(?:webp|png)$/)
    if (match) images.add(match[1])
  })
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('.elaina canvas')
  await expect(button('导出图片')).toBeEnabled()
  expect([...images].sort()).toEqual(['flight'])
  await button('应用预设「林间灯语」').click()
  await adjust(page)
  await expect(button('导出图片')).toBeEnabled()
  await expect(canvas).toHaveAccessibleName(/提灯夜行，萤火秘境/)
  await expect(page.getByRole('slider', { name: '流萤数量' })).toHaveValue('56')
  const preset = await sample(canvas)
  const box = (await canvas.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (isMobile) {
    const touch = await page.context().newCDPSession(page)
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: x - 50, y, id: 1 }, { x: x + 50, y, id: 2 }],
    })
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: x - 75, y, id: 1 }, { x: x + 75, y, id: 2 }],
    })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await canvas.focus()
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, -100)
  }
  await expect(page.getByRole('slider', { name: '人物大小' })).toHaveValue(isMobile ? '150' : '105')
  await button('恢复取景').click()
  expect(await sample(canvas)).toEqual(preset)
  await button('移动风景').click()
  const zoom = page.getByRole('slider', { name: '风景大小' })
  await zoom.fill('140')
  const enlarged = await sample(canvas)
  expect(enlarged).not.toEqual(preset)
  await canvas.press('Shift+ArrowRight')
  const moved = await sample(canvas)
  expect(moved).not.toEqual(enlarged)
  await button('壁纸').click()
  await expect(zoom).toHaveValue('100')
  await canvas.press('=')
  await expect(zoom).toHaveValue('105')
  await button('横幅').click()
  await expect(zoom).toHaveValue('140')
  expect(await sample(canvas)).toEqual(moved)
  await button('移动人物').click()
  await canvas.press('ArrowUp')
  expect(await sample(canvas)).not.toEqual(moved)
  await button('恢复取景').click()
  expect(await sample(canvas)).toEqual(moved)
  await button('移动风景').click()
  await button('恢复取景').click()
  expect(await sample(canvas)).toEqual(preset)
  expect([...images].sort()).toEqual(['flight', 'forest', 'lamp'])
})

test('伊蕾娜明信片的寄语和署名随 PNG 导出，刷新清空', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/elaina')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const message = page.getByRole('textbox', { name: '寄语' })
  const signature = page.getByRole('textbox', { name: '署名' })
  const canvas = page.locator('.elaina canvas')
  await button('应用预设「樱花祭」').click()
  await adjust(page)
  await button('明信片').click()
  await expect(button('导出图片')).toBeEnabled()
  const original = await sample(canvas)
  await message.fill('下一站，在樱花树下见。')
  const written = await sample(canvas)
  expect(written).not.toEqual(original)
  await signature.fill('旅人')
  expect(await sample(canvas)).not.toEqual(written)
  const signed = await sample(canvas)
  await page.getByRole('textbox', { name: '地点' }).fill('樱川')
  expect(await sample(canvas)).not.toEqual(signed)
  const ready = page.waitForEvent('download')
  await button('导出图片').click()
  const path = info.outputPath('card.png')
  await (await ready).saveAs(path)
  await page.route('**/card.png', route => route.fulfill({ path }))
  const exported = await canvas.evaluate(async (node: HTMLCanvasElement) => {
    const img = new Image()
    img.src = '/card.png'
    await img.decode()
    const saved = document.createElement('canvas')
    saved.width = img.naturalWidth
    saved.height = img.naturalHeight
    const ctx = saved.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const strip = (ctx: CanvasRenderingContext2D) => ctx.getImageData(0, 1140, 2000, 260).data
    const expected = strip(node.getContext('2d')!)
    return [saved.width, saved.height, strip(ctx).every((value, i) => value === expected[i])]
  })
  expect(exported).toEqual([2000, 1400, true])
  const transparent = page.getByRole('checkbox', { name: '透明背景' })
  await transparent.check()
  await expect(button('横幅')).toHaveAttribute('aria-pressed', 'true')
  await button('明信片').click()
  await expect(transparent).not.toBeChecked()
  await button('返回场景').click()
  await button('应用预设「林间灯语」').click()
  await adjust(page)
  await expect(message).toHaveValue('下一站，在樱花树下见。')
  await expect(signature).toHaveValue('旅人')
  await page.reload()
  await adjust(page)
  await button('明信片').click()
  await expect(message).toHaveValue('')
  await expect(signature).toHaveValue('')
  await expect(page.getByRole('textbox', { name: '地点' })).toHaveValue('')
})

test('伊蕾娜只在本页读取照片，替换失败保留原图，可切回和移除', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const requests: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (request.method() !== 'GET' || url.pathname.startsWith('/api/') || /^\/studios\/elaina\/(thumbs\/)?photo\./.test(url.pathname)) {
      requests.push(request.url())
    }
  })
  await page.goto('/tools/elaina')
  await adjust(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const input = page.getByLabel('本地照片', { exact: true })
  const canvas = page.locator('.elaina canvas')
  await button('角色立绘').click()
  await expect(button('导出图片')).toBeEnabled()
  const initial = await sample(canvas)
  await input.setInputFiles(await fileFixture(page, '/studios/elaina/sakura.webp'))
  await expect(button('我的照片')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('移动风景')).toHaveAttribute('aria-pressed', 'true')
  const imported = await sample(canvas)
  expect(imported).not.toEqual(initial)
  await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('broken') })
  await expect(page.getByRole('alert')).toContainText('无法读取照片')
  expect(await sample(canvas)).toEqual(imported)
  await button('晴日海港').click()
  await expect(button('导出图片')).toBeEnabled()
  expect(await sample(canvas)).toEqual(initial)
  await button('我的照片').click()
  expect(await sample(canvas)).toEqual(imported)
  await page.getByRole('slider', { name: '风景大小' }).fill('151')
  await input.setInputFiles(await fileFixture(page, '/studios/elaina/forest.webp'))
  await expect(page.getByRole('slider', { name: '风景大小' })).toHaveValue('100')
  expect(await sample(canvas)).not.toEqual(imported)
  await button('移除照片').click()
  await expect(button('我的照片')).toHaveCount(0)
  await expect(button('导出图片')).toBeEnabled()
  expect(await sample(canvas)).toEqual(initial)
  await input.setInputFiles(await fileFixture(page, '/studios/elaina/sakura.webp'))
  await expect(button('我的照片')).toBeVisible()
  await page.reload()
  await adjust(page)
  await button('角色立绘').click()
  await expect(button('导入本地照片')).toBeVisible()
  expect(requests).toEqual([])
})

test('伊蕾娜光影可还原，锁屏时间不进画布，圆形头像与白边保留透明度', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tools/elaina')
  await adjust(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const checkbox = (name: string) => page.getByRole('checkbox', { name })
  const canvas = page.locator('.elaina canvas')
  await button('角色立绘').click()
  await expect(button('导出图片')).toBeEnabled()
  const initial = await sample(canvas)
  await button('月光').press('Enter')
  expect(await sample(canvas)).not.toEqual(initial)
  await page.getByRole('slider', { name: '光影强度' }).press('Home')
  expect(await sample(canvas)).toEqual(initial)
  await button('壁纸').click()
  const phone = await sample(canvas)
  await checkbox('锁屏预览').check()
  await expect(page.getByText('09:41')).toBeVisible()
  expect(await sample(canvas)).toEqual(phone)
  await button('头像').click()
  await expect(page.getByText('09:41')).toHaveCount(0)
  const alpha = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const ctx = node.getContext('2d')!
    const pixels = ctx.getImageData(0, 0, node.width, node.height).data
    let visible = 0
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 240) visible++
    return { corner: pixels[3], center: ctx.getImageData(720, 720, 1, 1).data[3], visible }
  })
  expect((await alpha()).corner).toBe(255)
  await checkbox('圆形裁切').check()
  const circle = await alpha()
  expect(circle.corner).toBe(0)
  expect(circle.center).toBe(255)
  expect(circle.visible / (1440 * 1440)).toBeCloseTo(Math.PI / 4, 2)
  await checkbox('透明背景').check()
  const plain = await alpha()
  const border = page.getByRole('slider', { name: '贴纸白边' })
  await border.fill('16')
  const outlined = await alpha()
  expect(outlined.visible).toBeGreaterThan(plain.visible)
  expect(outlined.corner).toBe(0)
  await border.press('Home')
  expect(await alpha()).toEqual(plain)
  await button('完整贴纸').click()
  await expect(button('横幅')).toHaveAttribute('aria-pressed', 'true')
  await expect(border).toHaveValue('12')
  const clearEdges = await canvas.evaluate((node: HTMLCanvasElement) => {
    const { width, height } = node
    const ctx = node.getContext('2d')!
    const clear = (x: number, y: number, w: number, h: number) =>
      ctx.getImageData(x, y, w, h).data.every((value, i) => i % 4 !== 3 || !value)
    return clear(0, 0, width, 10) && clear(0, height - 10, width, 10) &&
      clear(0, 0, 10, height) && clear(width - 10, 0, 10, height)
  })
  expect(clearEdges).toBe(true)
})
