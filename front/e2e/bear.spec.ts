import { expect, test, type Page } from '@playwright/test'

const url = '/tools/bear'

// 配置检查不访问真实模型。需要模拟回答的用例会注册更具体的路由。
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/bear/status', route => route.fulfill({ json: { configured: true } }))
  await page.route('**/api/v1/bear/chat', route => route.abort())
})

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(url)
  await expect(page.getByRole('heading', { name: '桌上小熊' })).toBeVisible()
  await expect(page.getByRole('button', { name: '雨夜' })).toBeEnabled()
  await expect(page.getByRole('switch')).toHaveAttribute('aria-busy', 'false')
}

async function sayLocally(page: Page, message: string) {
  const input = page.getByLabel('给麦麦发消息')
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await input.fill(message)
  await input.press('Enter')
}

test('小熊直达、分部位触摸、键盘、主题和本地对话只检查配置', async ({ page, isMobile }) => {
  const api: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) api.push(request.url())
  })
  await open(page)
  const stage = page.locator('.bear canvas')
  const status = page.getByRole('status')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const { width, height } = (await stage.boundingBox())!
  async function touch(x: number, y: number) {
    const position = { x: x * width, y: y * height }
    if (isMobile) await stage.tap({ position })
    else await stage.click({ position })
  }
  await expect(button('播放')).toBeVisible()
  await expect(button('导出 PNG')).toHaveCount(0)
  await touch(.38, .2)
  await expect(status).toContainText('跳摇摆舞')
  await touch(.4, .77)
  await expect(status).toContainText('跳起来')
  await stage.press('Space')
  await expect(status).toContainText('害羞')
  await stage.press('ArrowRight')
  await expect(status).toContainText('跳起来')
  for (let i = 0; i < 5; i++) await stage.press('ArrowLeft')
  await expect(status).toContainText('拥抱')
  await button('查看大图').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(button('导出 PNG')).toHaveCount(0)
  await button('退出大图').press('Tab')
  await expect(stage).toBeFocused()
  await stage.press('Escape')
  await page.getByRole('switch').click()
  const input = page.getByLabel('给麦麦发消息')
  await input.fill('今天有点累')
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('熊抱')
  await button('切换到明亮主题').click()
  await expect(page.getByRole('log')).toContainText('今天有点累')
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await sayLocally(page, '晚安')
  await expect(status).toContainText('打盹')
  await button('重播动作 · 抱一下').click()
  await expect(status).toContainText('拥抱')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.reload()
  await expect(page.getByRole('log')).not.toContainText('今天有点累')
  await expect(page.getByRole('switch')).toHaveAttribute('aria-busy', 'false')
  expect(api.map(url => new URL(url).pathname)).toEqual(['/api/v1/bear/status', '/api/v1/bear/status'])
})

test('默认开启 Agent，点话题只填草稿，发送后按回复表演', async ({ page, isMobile }) => {
  const calls: string[] = []
  await page.route('**/api/v1/bear/**', route => {
    const method = route.request().method()
    calls.push(method)
    return route.fulfill({ json: method === 'GET' ? { configured: true }
      : { reply: '咦？哼！哈哈！', action: 'confused', then: ['angry', 'laugh'] } })
  })
  await open(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const status = page.getByRole('status')
  const stage = page.locator('.bear canvas')
  const { width, height } = (await stage.boundingBox())!
  const position = { x: width * .5, y: height * .603 }
  if (isMobile) await stage.tap({ position })
  else await stage.click({ position })
  await expect(status).toContainText('疑惑')
  const input = page.getByLabel('给麦麦发消息')
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('#bear-privacy')).toContainText('最近 4 轮')
  await expect(page.getByRole('group', { name: '动作互动' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^(生气|委屈|疑惑|惊讶|大笑|抱一下|挥挥手)$/ })).toHaveCount(0)
  await button('换一换').click()
  const topic = button('假如我们开一家饼干店呢？')
  if (isMobile) await topic.tap()
  else await topic.press('Enter')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('假如我们开一家饼干店呢？')
  await expect(status).toContainText('疑惑')
  expect(calls).toEqual(['GET'])
  await input.fill('先疑惑，再生气，最后大笑')
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('咦？哼！哈哈！')
  await expect(page.getByRole('group', { name: '聊天话题' })).toHaveCount(0)
  await expect(status).toContainText('歪着头')
  await button('单独播放 · 生气').click()
  await expect(status).toContainText('跺脚')
  await button('单独播放 · 大笑').click()
  await expect(status).toContainText('大笑')
  await button('重播动作 · 疑惑、生气、大笑').click()
  await expect(button('单独播放 · 疑惑')).toHaveAttribute('aria-current', 'step')
  expect(calls).toEqual(['GET', 'POST'])
})

test('首页封面、视觉实验循环、正常播放及背景重试', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }))
  await page.route('**/studios/bear/desk.webp', route => route.abort(), { times: 1 })
  await page.goto('/#experiments')
  const cover = page.getByRole('link', { name: /桌上小熊/ })
  await expect.poll(() => cover.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(800)
  await cover.click()
  await expect(page.getByRole('alert')).toContainText('桌面背景加载失败')
  await page.getByRole('button', { name: '重试' }).click()
  await expect(page.getByRole('button', { name: '雨夜' })).toBeEnabled()
  const canvas = page.locator('.bear canvas')
  const frame = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const data = el.getContext('2d')!.getImageData(el.width * .44, el.height * .36, 100, 80).data
    let sum = 0
    for (let i = 0; i < data.length; i += 64) sum += data[i]
    return sum
  })
  const initial = await frame()
  await canvas.click()
  await expect.poll(frame).not.toBe(initial)
  await page.getByRole('button', { name: '暂停' }).click()
  const nav = page.getByRole('navigation', { name: '实验单元导航' })
  await nav.getByRole('link', { name: '都市暮轨' }).click()
  await nav.getByRole('link', { name: '魔女之旅 · 伊蕾娜' }).click()
  await nav.getByRole('link', { name: '桌上小熊' }).click()
  await nav.getByRole('link', { name: '返回实验单元' }).click()
  await expect(cover).toBeVisible()
})

test('主动开启后只发送最近四轮 Agent 对话，模型动作可以重播，失败回到本地', async ({ page }) => {
  const requests: { message: string; history: { message: string }[] }[] = []
  await page.route('**/api/v1/bear/chat', route => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({ json: requests.length === 7
      ? { reply: '不应展示', action: 'constructor' }
      : { reply: '把耳朵借给你。', action: 'dance' } })
  })
  await open(page)
  const input = page.getByLabel('给麦麦发消息')
  const toggle = page.getByRole('switch')
  await toggle.click()
  await input.fill('本地的秘密')
  await input.press('Enter')
  expect(requests).toHaveLength(0)
  await toggle.press('Space')
  await expect(page.locator('#bear-privacy')).toContainText('最近 4 轮')
  await expect(page.getByRole('log')).not.toContainText('本地的秘密')
  await expect(page.getByRole('log')).toContainText('给你留了块饼干')
  await expect(page.getByRole('status')).toContainText('挥手')
  await page.getByRole('button', { name: '你为什么叫麦麦？' }).click()
  await expect(input).toHaveValue('你为什么叫麦麦？')
  await page.locator('.bear canvas').press('Space')
  expect(requests).toHaveLength(0)
  for (let i = 0; i < 6; i++) {
    await input.fill('第' + i + '轮')
    await input.press('Enter')
    await expect(page.getByRole('button', { name: '重播动作 · 跳支舞' })).toHaveCount(i + 1)
    await expect(page.getByRole('status')).toContainText('跳摇摆舞')
  }
  expect(requests[0]).toEqual({ message: '第0轮', history: [] })
  expect(requests[5].history.map(turn => turn.message)).toEqual(['第1轮', '第2轮', '第3轮', '第4轮'])
  await input.fill('晚安')
  await input.press('Enter')
  await expect(page.getByRole('alert')).toContainText('本地')
  await expect(page.getByRole('log')).not.toContainText('不应展示')
  await expect(page.getByRole('status')).toContainText('打盹')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('log')).not.toContainText('把耳朵借给你')
})

test('未配置时回到本地聊天，重新连接不带上本地内容', async ({ page }) => {
  let configured = false
  const messages: unknown[] = []
  await page.route('**/api/v1/bear/status', route => route.fulfill({ json: { configured } }))
  await page.route('**/api/v1/bear/chat', route => {
    messages.push(route.request().postDataJSON())
    return route.fulfill({ json: { reply: '我在听。', action: 'nod' } })
  })
  await open(page)
  await expect(page.getByRole('alert')).toContainText('本地聊天')
  await sayLocally(page, '我好累')
  await expect(page.getByRole('log')).toContainText('熊抱')
  expect(messages).toEqual([])
  configured = true
  await page.getByRole('switch').click()
  await expect(page.getByRole('log')).not.toContainText('我好累')
  await page.getByRole('button', { name: '你为什么叫麦麦？' }).click()
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('log')).toContainText('我在听')
  expect(messages).toEqual([{ message: '你为什么叫麦麦？', history: [] }])
})

test('检查配置时不发送消息，关掉 Agent 后迟到的配置不能重新开启', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const messages: string[] = []
  await page.route('**/api/v1/bear/status', async route => {
    await gate
    await route.fulfill({ json: { configured: true } })
  })
  page.on('request', r => { if (r.url().endsWith('/bear/chat')) messages.push(r.url()) })
  await page.goto(url)
  const toggle = page.getByRole('switch')
  await expect(toggle).toHaveAttribute('aria-busy', 'true')
  const input = page.getByLabel('给麦麦发消息')
  await input.fill('先保留在这里')
  await input.press('Enter')
  await expect(input).toHaveValue('先保留在这里')
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeDisabled()
  await toggle.click()
  release()
  await sayLocally(page, '我好累')
  await expect(page.getByRole('log')).toContainText('熊抱')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  expect(messages).toEqual([])
})

test('雨夜切换 Agent 只检查配置，关闭后切回本地聊天', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/v1/bear/**', route => {
    calls.push(route.request().method() + ' ' + new URL(route.request().url()).pathname)
    return route.fulfill({ json: { configured: true } })
  })
  await open(page)
  await page.getByRole('button', { name: '雨夜' }).click()
  await expect(page.getByRole('status')).toContainText('听雨')
  const toggle = page.getByRole('switch', { name: 'Agent 对话' })
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('log')).toContainText('雨点在敲窗')
  await page.getByRole('button', { name: '讲个睡前故事' }).click()
  await toggle.click()
  await expect(page.getByLabel('给麦麦发消息')).toHaveValue('')
  await expect(page.getByRole('log')).toContainText('陪我听雨')
  expect(calls).toEqual(['GET /api/v1/bear/status'])
})

test('新会话中止等待，迟到的消息和动作不能回写', async ({ page }) => {
  let resolve!: () => void
  const gate = new Promise<void>(done => { resolve = done })
  await page.route('**/api/v1/bear/chat', async route => {
    await gate
    await route.fulfill({ json: { reply: '迟到的回复', action: 'jump' } })
  })
  await open(page)
  await expect(page.locator('#bear-privacy')).toContainText('最近 4 轮')
  const input = page.getByLabel('给麦麦发消息')
  await input.fill('要清除的内容')
  await input.press('Enter')
  await expect(page.getByRole('status')).toContainText('在想')
  await page.getByRole('button', { name: '新会话' }).click()
  resolve()
  await expect(input).toBeFocused()
  await expect(page.getByRole('log')).not.toContainText(/要清除的内容|迟到的回复/)
  await expect(page.getByRole('status')).toContainText('晒太阳')
  await input.fill('离开前的草稿')
  await page.getByRole('link', { name: '都市暮轨' }).click()
  await expect(page.getByRole('heading', { name: '都市暮轨' })).toBeVisible()
  await page.goBack()
  await expect(input).toHaveValue('')
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
})

test('晴雨切换、摸头与拖饼干都留在本地，组合动作可接续和重播', async ({ page }) => {
  const api: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) api.push(request.url())
  })
  await page.route('**/studios/bear/rain.webp', route => route.abort(), { times: 1 })
  await open(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('.bear canvas')
  const status = page.getByRole('status')
  const light = () => canvas.evaluate((el: HTMLCanvasElement) =>
    el.getContext('2d')!.getImageData(el.width * .107, el.height * .107, 1, 1).data[0])
  await expect.poll(light).toBeGreaterThan(120)
  const daylight = await light()
  await button('雨夜').click()
  await expect(page.getByRole('alert')).toContainText('雨夜背景加载失败')
  await button('重试').click()
  await expect(status).toContainText('听雨')
  await expect.poll(light).toBeLessThan(daylight - 50)
  const box = (await canvas.boundingBox())!
  const move = (x: number, y: number, steps = 1) =>
    page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps })
  await move(.44, .32)
  await page.mouse.down()
  await move(.57, .32, 5)
  await expect(status).toContainText('蹭蹭')
  await page.mouse.up()
  await move(.225, .73)
  await page.mouse.down()
  await move(.5, .63, 6)
  await page.mouse.up()
  await expect(status).toContainText('拥抱')
  await move(.94, .63)
  await page.mouse.down()
  await move(.5, .48, 6)
  await page.mouse.up()
  await expect(status).toContainText('在吃')
  await button('晴日').click()
  await expect.poll(light).toBe(daylight)
  await page.getByRole('switch').click()
  await sayLocally(page, '先挥手，再抱抱我')
  await expect(status).toContainText('挥手')
  await expect(page.locator('.bear-saying')).toHaveText('先挥挥手')
  await expect(button('单独播放 · 挥挥手')).toHaveAttribute('aria-current', 'step')
  await button('播放').click()
  await expect(status).toContainText('拥抱', { timeout: 8000 })
  await expect(button('单独播放 · 抱一下')).toHaveAttribute('aria-current', 'step')
  await button('重播动作 · 挥挥手、抱一下').click()
  await expect(status).toContainText('挥手')
  expect(api.map(url => new URL(url).pathname)).toEqual(['/api/v1/bear/status'])
})

test('Agent 可停止等待并恢复草稿，重播连续动作不重复发送', async ({ page }) => {
  let count = 0
  let resume!: () => void
  const gate = new Promise<void>(done => { resume = done })
  await page.route('**/api/v1/bear/chat', async route => {
    count++
    if (count === 1) {
      await gate
      return route.fulfill({ json: { reply: '旧消息', action: 'jump' } })
    }
    return route.fulfill({ json: { reply: '呼，吃饱啦。', action: 'snack', then: ['sleep'] } })
  })
  await open(page)
  await expect(page.locator('#bear-privacy')).toContainText('最近 4 轮')
  const input = page.getByLabel('给麦麦发消息')
  await input.fill('吃块饼干再睡觉')
  await input.press('Enter')
  await expect.poll(() => count).toBe(1)
  await page.getByRole('button', { name: '停止等待' }).click()
  await expect(input).toHaveValue('吃块饼干再睡觉')
  resume()
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('吃饱啦')
  await page.locator('.bear canvas').press('Space')
  await page.getByRole('button', { name: '重播动作 · 喂饼干、打个盹' }).click()
  await expect(page.getByRole('status')).toContainText('在吃')
  await page.getByRole('button', { name: '单独播放 · 打个盹' }).click()
  await expect(page.getByRole('status')).toContainText('打盹')
  await expect(page.locator('.bear-saying')).toHaveText('吃饱啦。')
  await expect(page.getByRole('log')).not.toContainText('旧消息')
  expect(count).toBe(2)
})

test('默认开启声音，首次互动可播放，两路关闭后保持静音', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    // 无头浏览器可能直接允许自动播放，模拟必须先操作页面的环境。
    let interacted = false
    for (const type of ['keydown', 'pointerup']) {
      document.addEventListener(type, () => { interacted = true }, true)
    }
    const audio = window.AudioContext
    window.AudioContext = class extends audio {
      constructor() {
        super()
        void this.suspend()
        const record = () => { document.documentElement.dataset.audio = this.state }
        this.addEventListener('statechange', record)
        record()
      }
      override resume() {
        if (!interacted) return Promise.reject(new DOMException('需要用户互动', 'NotAllowedError'))
        return super.resume()
      }
    }
  })
  await open(page)
  const sound = page.getByRole('button', { name: '互动音效和雨声' })
  const music = page.getByRole('button', { name: /背景音乐/ })
  const canvas = page.locator('.bear canvas')
  const root = page.locator('html')
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await expect(music).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('slider')).toBeEnabled()
  await expect(root).toHaveAttribute('data-audio', 'suspended')
  if (isMobile) await canvas.tap()
  else await canvas.press('Space')
  await expect(root).toHaveAttribute('data-audio', 'running')
  await music.click()
  await expect(root).toHaveAttribute('data-audio', 'suspended')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await expect(root).toHaveAttribute('data-audio', 'running')
  await page.getByRole('button', { name: '暂停' }).click()
  await expect(root).toHaveAttribute('data-audio', 'suspended')
  await sound.click()
  await expect(root).toHaveAttribute('data-audio', 'closed')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await canvas.click()
  await expect(root).toHaveAttribute('data-audio', 'closed')
  await expect(music).toHaveAttribute('aria-pressed', 'false')
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
})

test('配乐和语气音随页面加载，雨声按需加载，音量可用键盘调整', async ({ page }) => {
  const assets: string[] = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('.mp3')) assets.push(path)
  })
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const root = document.documentElement
      if (this.loop) root.dataset.loop = this.buffer?.duration.toFixed(1)
      else {
        root.dataset.clip = args[1]?.toFixed(1)
        root.dataset.duration = this.buffer?.duration.toFixed(1)
        root.dataset.count = String(Number(root.dataset.count ?? 0) + 1)
      }
      start.apply(this, args)
    }
  })
  await open(page)
  const music = page.getByRole('button', { name: /背景音乐/ })
  const volume = page.getByRole('slider', { name: '背景音乐音量' })
  const effects = page.getByRole('button', { name: '互动音效和雨声' })
  const root = page.locator('html')
  await expect(music).toHaveAttribute('aria-pressed', 'true')
  await expect(effects).toHaveAttribute('aria-pressed', 'true')
  await expect(volume).toBeEnabled()
  await expect(root).toHaveAttribute('data-loop', '72.0')
  await volume.press('ArrowRight')
  await expect(volume).toHaveAttribute('aria-valuetext', '41%')
  expect(assets.slice().sort()).toEqual(['/studios/bear/maimai.mp3', '/studios/bear/windowsill.mp3'])
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await page.getByRole('button', { name: '雨夜' }).click()
  await expect(root).toHaveAttribute('data-loop', '19.0')
  expect(assets.slice(2)).toEqual(['/studios/bear/showers.mp3'])
  await page.getByRole('switch').click()
  await sayLocally(page, '想吃饼干吗？')
  await expect(root).toHaveAttribute('data-clip', '9.6')
  await expect(root).toHaveAttribute('data-duration', '20.4')
  await sayLocally(page, '假装生气')
  await expect(root).toHaveAttribute('data-clip', '1.2')
  await expect(page.getByRole('status')).toContainText('听雨', { timeout: 8000 })
  await expect(root).toHaveAttribute('data-count', '2')
  await page.getByRole('button', { name: '重播动作 · 生气' }).click()
  await expect(root).toHaveAttribute('data-clip', '19.2')
  await music.click()
  await expect(volume).toHaveCount(0)
  await expect(effects).toHaveAttribute('aria-pressed', 'true')
  await effects.click()
  await page.reload()
  await expect(music).toHaveAttribute('aria-pressed', 'true')
  await expect(effects).toHaveAttribute('aria-pressed', 'true')
  await expect(volume).toHaveAttribute('aria-valuetext', '40%')
})

test('语气音加载失败时动作保持安静，重试后可播放，连点打断上一声', async ({ page }) => {
  await page.route('**/studios/bear/maimai.mp3', route => route.abort(), { times: 1 })
  await page.addInitScript(() => {
    const proto = AudioBufferSourceNode.prototype
    const { start, stop } = proto
    proto.start = function (...args) {
      if (!this.loop) document.documentElement.dataset.spoken = String(args[1] ?? 'fallback')
      start.apply(this, args)
    }
    proto.stop = function (when) {
      if (!this.loop) document.documentElement.dataset.fade = (Number(when) - this.context.currentTime).toFixed(2)
      stop.call(this, when)
    }
  })
  await open(page)
  const root = page.locator('html')
  const effects = page.getByRole('button', { name: '互动音效和雨声' })
  await page.getByRole('switch').click()
  await expect(page.getByRole('alert')).toContainText('点击喇叭重试')
  await expect(effects).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await sayLocally(page, '歪歪头')
  await expect(page.getByRole('status')).toContainText('晒太阳', { timeout: 8000 })
  expect(await root.getAttribute('data-spoken')).toBeNull()
  await effects.click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await sayLocally(page, '歪歪头')
  await expect(root).toHaveAttribute('data-spoken', '0')
  await sayLocally(page, '哈哈哈')
  await expect(root).toHaveAttribute('data-fade', '0.05')
  await expect(root).toHaveAttribute('data-spoken', '4.8')
})

test('背景音乐加载失败可重试，加载期间也可以取消', async ({ page }) => {
  const music = page.getByRole('button', { name: /背景音乐/ })
  const path = '**/studios/bear/windowsill.mp3'
  await page.route(path, route => route.abort(), { times: 1 })
  await open(page)
  await expect(page.getByRole('alert')).toContainText('背景音乐加载失败')
  await expect(music).toHaveAttribute('aria-pressed', 'false')
  let release!: () => void
  const loading = new Promise<void>(resolve => { release = resolve })
  const pending = page.waitForRequest(path)
  await page.route(path, async route => {
    await loading
    await route.continue()
  }, { times: 1 })
  await music.click()
  await pending
  await expect(music).toHaveAttribute('aria-busy', 'true')
  await music.click()
  release()
  await expect(music).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await music.click()
  await expect(page.getByRole('slider')).toBeEnabled()
})
