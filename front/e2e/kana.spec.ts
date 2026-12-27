import { expect, test, type Page } from '@playwright/test'
import { utilities } from '../src/config/site'
import { extraI } from './kana-samples'
import { kana } from '../src/lib/kana'

const path = '/tools/kana'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('新版音轨包含自然读法、慢读和整词，更新缓存保留讲解，跟读第二遍使用慢读', async ({ page, isMobile }, info) => {
  const requests: string[] = []
  page.on('request', req => {
    const path = new URL(req.url()).pathname
    if (path.endsWith('.mp3') || path.startsWith('/api/')) requests.push(path)
  })
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    const played: number[][] = []
    Object.assign(window, { played })
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      played.push([offset ?? 0, duration ?? 0])
      start.call(this, when, offset, duration)
    }
  })
  await page.goto(path)
  await page.evaluate(async () => {
    const storage = await caches.open('blade-forge-kana')
    for (const key of ['basic-v1.mp3', 'words-v1.mp3', 'basic-v2.mp3', 'words-v2.mp3', 'supplements/v3/a']) {
      await storage.put('/kana/' + key, new Response('previous'))
    }
  })
  await page.reload()
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  const keys = () => page.evaluate(async () =>
    (await (await caches.open('blade-forge-kana')).keys()).map(req => new URL(req.url).pathname).sort())
  await button(page, '播放读音').press('Enter')
  await expect.poll(keys).toEqual(['/kana/basic-v3.mp3', '/kana/supplements/v3/a', '/kana/words-v1.mp3', '/kana/words-v2.mp3'])
  await button(page, '46 个读音已缓存').press('Enter')
  await expect(page.locator('.kana-cache')).toContainText('单音与例词已缓存')
  await expect.poll(keys).toEqual(['/kana/basic-v3.mp3', '/kana/supplements/v3/a', '/kana/words-v3.mp3'])
  const clips = await page.evaluate(async () => {
    const storage = await caches.open('blade-forge-kana')
    const ctx = new OfflineAudioContext(1, 1, 24000)
    async function analyze(name: string, seconds: number) {
      const response = await storage.match('/kana/' + name + '-v3.mp3')
      const buffer = await ctx.decodeAudioData(await response!.arrayBuffer())
      const channel = buffer.getChannelData(0)
      const stride = seconds * buffer.sampleRate
      return Array.from({ length: Math.round(channel.length / stride) }, (_, i) => {
        const data = channel.subarray(i * stride, (i + 1) * stride)
        let start = -1, end = -1, peak = 0
        for (let j = 0; j < data.length; j++) {
          const level = Math.abs(data[j])
          peak = Math.max(peak, level)
          if (level < .006) continue
          if (start === -1) start = j
          end = j
        }
        return { start, end, peak, length: end - start }
      })
    }
    return { single: await analyze('basic', 1), words: await analyze('words', 1.5) }
  })
  expect(clips.single).toHaveLength(92)
  expect(clips.words).toHaveLength(46)
  for (const clip of [...clips.single, ...clips.words]) {
    expect(clip.peak).toBeGreaterThan(.1)
    expect(clip.peak).toBeLessThan(.99)
    expect(clip.start).toBeGreaterThan(0)
    expect(clip.length).toBeGreaterThan(.18 * 24000)
  }
  for (const item of kana) {
    expect(clips.single[item.index].end).toBeLessThan(.85 * 24000)
    expect(clips.single[item.index + 46].length).toBeGreaterThan(clips.single[item.index].length)
  }
  await page.route('**/kana/*.mp3', route => route.abort())
  await page.reload()
  const played = () => page.evaluate(() => (window as Window & { played?: number[][] }).played ?? [])
  await button(page, '慢读 あ').press('Space')
  await expect.poll(played).toEqual([[46, 1]])
  await button(page, '播放读音').press('Enter')
  await expect.poll(played).toEqual([[46, 1], [0, 1]])
  await button(page, '朗读例词 あさ').press('Enter')
  // 首次从缓存解码例词时，如果用户立刻切换到跟读，播放器会取消尚未开始的例词。
  await expect.poll(played).toEqual([[46, 1], [0, 1], [0, 1.5]])
  await page.getByLabel('每音跟读次数').selectOption('3')
  await button(page, '整行跟读').press('Enter')
  await expect.poll(async () => (await played()).slice(3, 7), { timeout: 8000 })
    .toEqual([[0, .85], [46, 1], [0, .85], [1, .85]])
  await button(page, '停止跟读').click()
  await fits(page)
  await page.locator('.kana-card').screenshot({ path: 'output/playwright/kana-voice-' + info.project.name + '.png', scale: 'css' })
  expect(requests.sort()).toEqual(['/kana/basic-v3.mp3', '/kana/words-v3.mp3'])
})

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('.kana-panel,.kana-workspace,.kana-lesson')].every(el => el.scrollWidth <= el.clientWidth)
  )).toBe(true)
}

test('直达、键盘点读、切换主题、刷新复用音频和返回首页', async ({ page }, info) => {
  const requests: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.mp3')) requests.push(url.pathname)
  })
  await page.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await page.goto(path)
  await expect(page.getByRole('heading', { name: '日语五十音' })).toBeVisible()
  const next = utilities[(utilities.findIndex(unit => unit.id === 'kana') + 1) % utilities.length]
  await expect(page.getByRole('link', { name: next.title })).toHaveAttribute('href', next.to)
  const chart = page.locator('.kana-grid button')
  await expect(chart).toHaveCount(46)
  await fits(page)
  await page.screenshot({ path: 'output/playwright/kana-' + info.project.name + '.png', fullPage: true, scale: 'css' })
  await button(page, '片假名').press('Space')
  await chart.first().press('ArrowDown')
  await expect(chart.nth(5)).toBeFocused()
  await expect(page.locator('.kana-pair')).toContainText('カ')
  await expect(page.locator('.kana-cache')).toContainText('46 个读音已缓存')
  await button(page, '标为掌握').press('Enter')
  await button(page, '隐藏罗马字').click()
  await button(page, '切换到明亮主题').click()
  await expect(chart.nth(5)).toHaveText('カ')
  await expect(button(page, '已掌握')).toBeVisible()
  await page.screenshot({ path: 'output/playwright/kana-light-' + info.project.name + '.png', fullPage: true, scale: 'css' })
  await fits(page)
  await page.route('**/kana/*.mp3', route => route.abort())
  await page.reload()
  await expect(page.locator('.kana-progress')).toContainText('0 / 46')
  await button(page, '整行跟读').click()
  await expect(page.locator('.kana-cache')).toContainText('已缓存')
  await expect(page.locator('.kana-pair')).toContainText('い')
  await button(page, '停止跟读').click()
  await button(page, '下一音').click()
  await expect(page.locator('.kana-pair')).toContainText('う')
  expect(requests).toEqual(['/kana/basic-v3.mp3'])
  await page.route('**/api/v1/site', route => route.fulfill({ status: 503 }))
  await page.getByRole('link', { name: '返回实验单元' }).click()
  const cover = page.getByRole('link', { name: /日语五十音/ })
  await expect(cover.locator('.unit-label')).toHaveText('KANA LAB')
  await cover.scrollIntoViewIfNeeded()
  await expect.poll(() => cover.locator('img').evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await cover.screenshot({ path: 'output/playwright/kana-cover-' + info.project.name + '.png', scale: 'css', animations: 'disabled' })
  await cover.click()
  await expect(page).toHaveURL(path)
})

test('仅在线补充请求指定假名的公共讲解，未配置时可继续学习', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/v1/kana/lessons/*', route => {
    const req = route.request()
    calls.push(req.method() + ' ' + new URL(req.url()).pathname)
    return calls.length === 1 ? route.fulfill({ status: 503 }) :
      route.fulfill({ json: extraI })
  })
  await page.goto(path)
  await button(page, 'Agent 讲解').click()
  await expect(page.locator('.kana-lesson')).toContainText('开口后保持一个音色')
  expect(calls).toEqual([])
  await button(page, '在线换个讲法').click()
  await expect(page.locator('.kana-lesson')).toContainText('尚未配置')
  await expect(page.locator('.kana-lesson')).toContainText('开口后保持一个音色')
  await button(page, '下一音').click()
  await button(page, '在线换个讲法').click()
  await expect(page.locator('.kana-lesson')).toContainText('并排的两个人')
  await fits(page)
  await button(page, '下一音').click()
  await expect(page.locator('.kana-lesson')).toContainText('别噘嘴')
  await expect(page.locator('.kana-lesson')).not.toContainText('并排的两个人')
  expect(calls).toEqual(['GET /api/v1/kana/lessons/a', 'GET /api/v1/kana/lessons/i'])
})

test('禁用持久缓存且首次加载失败时，重试后本页仍可复用读音', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: isMobile ? 320 : 900, height: 720 })
  await page.addInitScript(() => Object.defineProperty(window, 'caches', { value: undefined }))
  const requests: string[] = []
  page.on('request', req => { if (req.url().endsWith('.mp3')) requests.push(req.url()) })
  await page.route('**/kana/*.mp3', route => route.abort(), { times: 1 })
  await page.goto(path)
  await button(page, '标为掌握').click()
  await fits(page)
  await button(page, '随堂测验').click()
  await page.getByRole('button', { name: /听音辨字/ }).click()
  await expect(page.getByRole('option', { name: /未掌握/ })).toContainText('45 题')
  await button(page, '开始测验').click()
  await expect(page.locator('.kana-cache')).toContainText('加载失败')
  const first = page.locator('.kana-choices button').first()
  await expect(first).toBeDisabled()
  await fits(page)
  await button(page, '重听读音').click()
  await expect(page.locator('.kana-cache')).toContainText('已载入本页')
  await first.click()
  await button(page, '下一题').click()
  await button(page, '重听读音').click()
  await expect(first).toBeEnabled()
  expect(requests).toHaveLength(2)
})

test('本行测验即时判分、错题重练、配对与听辨', async ({ page }, info) => {
  await page.goto(path)
  await button(page, '本行测验').click()
  const prompt = page.locator('.kana-prompt b')
  const options = page.locator('.kana-choices button')
  for (let i = 0; i < 5; i++) {
    const char = await prompt.innerText()
    const correct = kana.find(k => k.hira === char)!.romaji
    const labels = await options.allTextContents()
    await options.nth(i === 0 ? labels.findIndex(l => l !== correct) : labels.indexOf(correct)).press('Enter')
    await expect(page.locator('.kana-answer')).toContainText(i === 0 ? '正确答案' : '答对了')
    await expect(options.first()).toBeDisabled()
    await fits(page)
    await page.keyboard.press('Enter')
  }
  await expect(page.locator('.kana-score')).toContainText('4 / 5')
  await page.getByRole('button', { name: /重练错题/ }).click()
  const char = await prompt.innerText()
  await button(page, kana.find(k => k.hira === char)!.romaji).click()
  await button(page, '查看成绩').click()
  await expect(page.locator('.kana-score')).toContainText('1 / 1')
  await button(page, '重新选题').click()
  await expect(page.getByRole('option', { name: /错题复习 · 0 题/ })).toHaveAttribute('disabled', '')
  await button(page, '片假名').click()
  await page.getByRole('button', { name: /平片配对/ }).click()
  await button(page, '开始测验').click()
  const kata = await prompt.innerText()
  await button(page, kana.find(k => k.kata === kata)!.hira).click()
  await expect(page.locator('.kana-answer')).toContainText('答对了')
  await button(page, '重新选题').click()
  await page.getByRole('button', { name: /听音辨字/ }).click()
  await page.screenshot({ path: 'output/playwright/kana-quiz-' + info.project.name + '.png', fullPage: true, scale: 'css' })
  await button(page, '开始测验').click()
  await expect(page.locator('.kana-cache')).toContainText('已缓存')
  await button(page, '重听读音').click()
  await expect(prompt).toHaveCount(0)
  await expect(options.first()).toHaveText(/[ァ-ン]/)
  await options.first().click()
  await expect(page.locator('.kana-answer')).toBeVisible()
  await fits(page)
})
