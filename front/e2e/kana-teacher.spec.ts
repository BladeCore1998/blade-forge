import { expect, test, type Page } from '@playwright/test'
import { kana } from '../src/lib/kana'
import { lessons } from '../src/lib/kana-lessons'
import { supplementKey } from '../src/lib/kana-teacher'
import { extraA, extraI } from './kana-samples'

const path = '/tools/kana'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const local = (page: Page) => page.locator('.kana-explanation')

async function snapshot(page: Page, label: string) {
  await page.locator('.kana-lesson').evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('.kana-lesson, .kana-explanation, .kana-topics, .kana-check')].every(el =>
      el.scrollWidth <= el.clientWidth))).toBe(true)
  await page.locator('.kana-lesson').screenshot({ path: 'output/playwright/kana-teacher-' + label + '.png', scale: 'css' })
}

test('阻断全部 API 仍可连续学习 46 音、复习形近字和跟读例词', async ({ page, isMobile }, info) => {
  const requests: string[] = []
  await page.route('**/api/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto(path)
  await button(page, 'Agent 讲解').press('Enter')
  const controls = page.locator('.kana-grid button')
  for (const item of kana) {
    if (item.index) await controls.nth(item.index).press('Enter')
    await expect(local(page)).toContainText(lessons[item.hira].drill)
    await expect(local(page).locator('.kana-beats b[data-target="true"]')).toHaveCount(
      [...item.word].filter(c => c === item.hira).length)
  }
  await button(page, '片假名').click()
  await controls.nth(11).click()
  await button(page, '跟读单音 し').click()
  await button(page, '跟读整词 しお').click()
  await snapshot(page, 'sound-' + info.project.name)
  await button(page, '字形辨析').press('Space')
  await expect(local(page)).toContainText('长笔从左下向右上挑')
  await expect(local(page).locator('.kana-traces')).toContainText('ツ')
  await snapshot(page, 'shape-' + info.project.name)
  await button(page, '对照演示').press('Enter')
  await expect(page.locator('.kana-diagram[data-run=true] circle')).toHaveCount(2)
  await button(page, '对照读音 ツ').click()
  await button(page, '切换到明亮主题').click()
  if (isMobile) await page.setViewportSize({ width: 320, height: 682 })
  await controls.nth(44).click()
  await button(page, '发音跟读').click()
  await expect(local(page)).toContainText('5 拍')
  const listen = local(page).locator('.kana-listen')
  await expect(listen).toContainText('同音，听例词')
  await expect(listen.locator('button')).toHaveText(['みずをのむ', 'おと'])
  await snapshot(page, 'light-' + info.project.name)
  await button(page, '收起讲解').press('Enter')
  await expect(local(page)).toHaveCount(0)
  await page.reload()
  await button(page, '分行速记').click()
  await button(page, 'Agent 讲解').click()
  await expect(local(page)).toContainText(lessons['あ'].focus)
  expect(requests).toEqual([])
})

test('两步自检支持答错订正、用例词区分同音和重新练习，不改掌握进度', async ({ page, isMobile }, info) => {
  const network: string[] = []
  await page.route('**/api/**', route => {
    network.push(route.request().url())
    return route.abort()
  })
  await page.goto(path)
  await page.locator('.kana-grid button').nth(44).click()
  await button(page, 'Agent 讲解').click()
  await button(page, '当场检验').click()
  await button(page, 'お').press('Enter')
  await expect(local(page)).toContainText('正确答案是「を」')
  await expect(local(page)).toContainText(lessons['を'].reason)
  await expect(local(page)).not.toContainText(lessons['を'].drill)
  await expect(button(page, '听词辨字')).toBeFocused()
  await page.keyboard.press('Enter')
  const word = local(page).locator('.kana-check-word')
  const answer = (await word.innerText()).includes('みず') ? 'を' : 'お'
  await button(page, answer).press('Space')
  await expect(local(page)).toContainText('答对了')
  await expect(local(page)).toContainText('同音')
  if (isMobile) await page.setViewportSize({ width: 320, height: 660 })
  await snapshot(page, 'check-' + info.project.name)
  await button(page, '再练一次').press('Enter')
  await expect(local(page)).not.toContainText('答对了')
  await expect(page.locator('.kana-progress')).toContainText('0 / 46')
  expect(network).toEqual([])
})

test('答错后就地比较实际选项，订正和检验不发送答案', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto(path)
  await button(page, '本行测验').click()
  const correct = await page.locator('.kana-prompt b').innerText()
  const options = page.locator('.kana-choices button')
  const labels = await options.allTextContents()
  const wrong = kana.find(k => k.hira !== correct && labels.includes(k.romaji))!
  await button(page, wrong.romaji).click()
  await button(page, 'Agent 讲解').click()
  await expect(button(page, '字形辨析')).toHaveAttribute('aria-pressed', 'true')
  await expect(local(page).locator('.kana-traces')).toContainText(wrong.hira)
  await expect(local(page).locator('.kana-traces')).toContainText(correct)
  await button(page, '当场检验').click()
  await button(page, '下一题').click()
  await expect(local(page)).toHaveCount(0)
  expect(requests).toEqual([])
})

test('在线补充在切换卡片时合并请求，刷新后只读公共缓存', async ({ page }) => {
  const calls: string[] = []
  let finish!: () => void
  const paused = new Promise<void>(done => { finish = done })
  await page.route('**/api/**', async route => {
    calls.push(new URL(route.request().url()).pathname)
    await paused
    return route.fulfill({ json: extraA })
  })
  await page.goto(path)
  await button(page, 'Agent 讲解').click()
  await button(page, '在线换个讲法').click()
  await expect.poll(() => calls.length).toBe(1)
  await button(page, '下一音').click()
  await expect(local(page)).toContainText(lessons['い'].focus)
  await expect(local(page)).not.toContainText('正在获取')
  await button(page, '上一音').click()
  await expect(local(page)).toContainText('正在获取')
  finish()
  await expect(local(page)).toContainText(extraA.sound)
  await expect(local(page).locator('.kana-extra-word')).toContainText('あ・め')
  await page.reload()
  await button(page, 'Agent 讲解').click()
  await expect(local(page)).toContainText(extraA.memory)
  await expect(local(page)).toContainText('已缓存')
  await button(page, '当场检验').click()
  await expect(local(page)).not.toContainText(extraA.memory)
  await button(page, '发音跟读').click()
  await expect(local(page)).toContainText(extraA.memory)
  expect(calls).toEqual(['/api/v1/kana/lessons/a'])
})

test('损坏的缓存和错误回复不会覆盖内置讲解，禁用缓存仍能在本页复用', async ({ page }) => {
  let count = 0
  await page.route('**/api/**', route => {
    count++
    return route.fulfill({ json: count === 1 ? { ...extraA, sound: extraI.sound } : extraA })
  })
  await page.goto(path)
  await page.evaluate(async ({ key, invalid }) => {
    const cache = await caches.open('blade-forge-kana')
    await cache.put(key, Response.json(invalid))
  }, { key: supplementKey(kana[0]), invalid: extraI })
  await button(page, 'Agent 讲解').click()
  await button(page, '在线换个讲法').click()
  await expect(local(page)).toContainText('未通过核对')
  await expect(local(page)).not.toContainText(extraI.sound)
  await expect(local(page)).toContainText(lessons['あ'].focus)
  await button(page, '重试在线讲解').click()
  await expect(local(page)).toContainText(extraA.memory)
  const saved = await page.evaluate(async key =>
    (await (await caches.open('blade-forge-kana')).match(key))?.json(), supplementKey(kana[0]))
  expect(saved).toEqual(extraA)
  await page.addInitScript(() => Object.defineProperty(window, 'caches', { value: undefined }))
  await page.reload()
  await button(page, 'Agent 讲解').click()
  await button(page, '在线换个讲法').click()
  await expect(local(page)).toContainText(extraA.memory)
  await expect(local(page)).toContainText('仅本页可用')
  await button(page, '下一音').click()
  await button(page, '上一音').click()
  await expect(local(page)).toContainText(extraA.memory)
  expect(count).toBe(3)
})

test('默写误填其他音时先对照实际读音，答案留在本页', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', route => {
    calls.push(route.request().url())
    return route.abort()
  })
  await page.goto(path)
  await button(page, '随堂测验').click()
  await page.getByRole('button', { name: /默写读音/ }).click()
  await page.getByLabel('出题范围').selectOption('row')
  await button(page, '开始测验').click()
  const glyph = await page.locator('.kana-prompt b').innerText()
  const target = kana.find(k => k.hira === glyph)!
  const input = page.getByLabel('罗马字答案')
  await input.fill('shi')
  await input.press('Enter')
  await button(page, 'Agent 讲解').click()
  await expect(button(page, '发音跟读')).toHaveAttribute('aria-pressed', 'true')
  await expect(local(page).locator('.kana-listen button')).toHaveText([glyph + ' ' + target.romaji, 'し shi'])
  expect(calls).toEqual([])
})

test('两个标签页同时点击补充讲解只发一次请求，后一个读取已核对的内容', async ({ page, context }, info) => {
  const other = await context.newPage()
  let count = 0
  let release!: () => void
  const blocked = new Promise<void>(resolve => { release = resolve })
  await context.route('**/api/**', async route => {
    count++
    await blocked
    return route.fulfill({ json: extraA })
  })
  try {
    for (const tab of [page, other]) {
      await tab.goto(path)
      await button(tab, 'Agent 讲解').click()
      await button(tab, '在线换个讲法').click()
      await expect(local(tab)).toContainText('正在获取')
    }
    await expect.poll(() => page.evaluate(async () =>
      (await navigator.locks.query()).pending?.some(lock => lock.name?.endsWith('/a')))).toBe(true)
    expect(count).toBe(1)
  } finally {
    release()
  }
  for (const tab of [page, other]) {
    await expect(local(tab)).toContainText(extraA.memory)
    await expect(local(tab)).toContainText('已缓存')
  }
  expect(count).toBe(1)
  await other.close()
  await snapshot(page, 'extra-' + info.project.name)
})

test('不支持锁且缓存空间不足时只手动重试，仍高亮例词中的每个目标音', async ({ page }) => {
  let calls = 0
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { value: undefined })
    Object.defineProperty(window, 'caches', { value: { open: async () => ({
      match: async () => undefined,
      put: async () => { throw new Error('quota') },
    }) } })
  })
  await page.route('**/api/**', route => ++calls === 1 ? route.abort() : route.fulfill({ json: {
    romaji: 'ko', word: 'ここ', meaning: '这里', partner: 'に',
    sound: '双唇略圆读「ここ」，留意每一拍开头都要让舌根挡一下气。',
    memory: 'こ 只有上下两笔，に 的左边多一条竖线。挡住左边再比较。',
  } }))
  await page.goto(path)
  await page.locator('.kana-grid button').nth(9).click()
  await button(page, 'Agent 讲解').click()
  await button(page, '在线换个讲法').click()
  await expect(local(page)).toContainText('在线补充暂时不可用')
  expect(calls).toBe(1)
  await button(page, '重试在线讲解').click()
  await expect(local(page)).toContainText('仅本页可用')
  await expect(local(page).locator('.kana-extra-word em')).toHaveText(['こ', 'こ'])
  await expect(local(page).locator('.kana-extra-word small')).toHaveText('2 拍')
  await button(page, '收起讲解').click()
  await button(page, 'Agent 讲解').click()
  await expect(local(page)).toContainText('仅本页可用')
  expect(calls).toBe(2)
})
