import { expect, test, type Page } from '@playwright/test'
import { kana } from '../src/lib/kana'
import { loadMaterial } from '../src/lib/materials'
import { checkStroke } from '../src/lib/kana-writing'
import { extraA } from './kana-samples'

const path = '/tools/kana'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('全部字帖的笔画都能正向识别', async ({ page, baseURL }) => {
  const glyphs = await loadMaterial('kana-strokes', baseURL)
  const samples = await page.evaluate(paths => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    return paths.map(d => {
      path.setAttribute('d', d)
      const length = path.getTotalLength()
      function points(steps: number) {
        return Array.from({ length: steps + 1 }, (_, i) => {
          const { x, y } = path.getPointAtLength(length * i / steps)
          return { x, y }
        })
      }
      return { guide: { length, points: points(32) }, ink: points(50) }
    })
  }, Object.values(glyphs.paths).flat())
  for (const { guide, ink } of samples) {
    expect(guide.length).toBeGreaterThan(0)
    expect(checkStroke(ink, guide)).toBe('')
    expect(checkStroke(ink.reverse(), guide)).not.toBe('')
  }
})

async function trace(page: Page, index: number, reverse = false) {
  const pad = page.locator('.kana-pad')
  await pad.evaluate(svg => svg.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const box = (await pad.boundingBox())!
  const points = await pad.locator('.kana-template path').nth(index).evaluate(node => {
    const path = node as SVGPathElement
    return Array.from({ length: 18 }, (_, i) => {
      const p = path.getPointAtLength(path.getTotalLength() * i / 17)
      return [p.x, p.y]
    })
  })
  if (reverse) points.reverse()
  for (const [i, [x, y]] of points.entries()) {
    await page.mouse.move(box.x + box.width * x / 109, box.y + box.height * y / 109)
    if (i === 0) await page.mouse.down()
  }
  await page.mouse.up()
}

test('平片假名笔顺、分步演示、反向描摹、重写和触控', async ({ page, isMobile }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const sent: string[] = []
  page.on('request', req => { if (req.method() !== 'GET' || req.url().includes('/api/')) sent.push(req.url()) })
  await page.goto(path)
  await button(page, '练写 あ').click()
  const feedback = page.locator('.kana-writing-status')
  await expect(feedback).toContainText('第 1 / 3 笔')
  await page.screenshot({ path: 'output/playwright/kana-writing-' + info.project.name + '.png', fullPage: true, scale: 'css' })
  await button(page, '演示笔顺').press('Enter')
  await expect(button(page, '停止演示')).toBeVisible()
  await button(page, '停止演示').press('Space')
  await button(page, '演示第 3 笔').click()
  await expect(feedback).toContainText('第 3 / 3 笔')
  await expect(feedback).toContainText('第 1 / 3 笔')
  if (isMobile) {
    await page.locator('.kana-pad').tap()
    await expect(feedback).toContainText('起笔位置偏了')
    await page.locator('.kana-origin circle').tap()
    await expect(feedback).toContainText('没写完')
  }
  await trace(page, 0, true)
  await expect(feedback).toContainText('方向反了')
  await trace(page, 0)
  await expect(feedback).toContainText('第 2 / 3 笔')
  await trace(page, 0)
  await expect(feedback).toContainText('起笔位置偏了')
  await trace(page, 1)
  await button(page, '隐藏字帖').click()
  await trace(page, 2)
  await expect(feedback).toContainText('笔顺正确')
  await button(page, '撤回一笔').click()
  await expect(feedback).toContainText('第 3 / 3 笔')
  await button(page, '重写').click()
  await expect(feedback).toContainText('第 1 / 3 笔')
  await button(page, 'ア').click()
  await expect(feedback).toContainText('第 1 / 2 笔')
  await page.setViewportSize({ width: isMobile ? 320 : 900, height: 680 })
  await button(page, '切换到明亮主题').click()
  await expect(feedback).toContainText('第 1 / 2 笔')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'output/playwright/kana-pen-light-' + info.project.name + '.png', fullPage: true, scale: 'css' })
  expect(sent).toEqual([])
})

test('缓存单音和例词，刷新后断开音频请求，易混音可对比，讲解按字复用', async ({ page }) => {
  let count = 0
  const requests: string[] = []
  page.on('request', req => { if (req.url().endsWith('.mp3')) requests.push(req.url()) })
  await page.route('**/api/v1/kana/lessons/a', route => {
    count++
    return route.fulfill({ json: extraA })
  })
  await page.goto(path)
  await button(page, '缓存全部读音').click()
  await expect(page.locator('.kana-cache')).toContainText('单音与例词已缓存')
  await page.route('**/kana/*.mp3', route => route.abort())
  await page.reload()
  await expect(page.locator('.kana-cache')).toContainText('单音与例词已缓存')
  await button(page, '朗读例词 あさ').click()
  await expect(page.locator('.kana-cache')).toContainText('例词已缓存')
  await page.locator('.kana-confusion summary').click()
  await expect(page.locator('.kana-contrast')).toContainText('右上角')
  await page.locator('.kana-contrast button').last().click()
  await expect(page.locator('.kana-cache')).toContainText('单音与例词已缓存')
  await button(page, 'Agent 讲解').click()
  await expect(page.locator('.kana-explanation')).toContainText('46 音讲解已内置')
  expect(count).toBe(0)
  await button(page, '在线换个讲法').click()
  await expect(page.locator('.kana-explanation')).toContainText('圆环')
  await button(page, '下一音').click()
  await button(page, '上一音').click()
  await expect(page.locator('.kana-explanation')).toContainText('圆环')
  expect(count).toBe(1)
  expect(requests).toHaveLength(2)
})

test('默写、快捷键、连续答对掌握、跳过和错音比较', async ({ page }, info) => {
  await page.goto(path)
  await button(page, '随堂测验').click()
  await page.getByRole('button', { name: /默写读音/ }).click()
  await page.getByLabel('出题范围').selectOption('row')
  await button(page, '开始测验').click()
  const prompt = page.locator('.kana-prompt b')
  const input = page.getByRole('textbox', { name: '罗马字答案' })
  for (let i = 0; i < 5; i++) {
    const char = await prompt.innerText()
    await expect(input).toBeFocused()
    await input.fill(kana.find(k => k.hira === char)!.romaji.toUpperCase())
    await input.press('Enter')
    await expect(page.locator('.kana-answer')).toContainText('答对了')
    await page.keyboard.press('Enter')
  }
  await expect(page.locator('.kana-score')).toContainText('100%')
  await button(page, '重新选题').click()
  await page.getByRole('button', { name: /看字选音/ }).click()
  await button(page, '开始测验').click()
  const char = await prompt.innerText()
  const options = page.locator('.kana-choices button')
  const correct = kana.find(k => k.hira === char)!.romaji
  await page.keyboard.press(String((await options.allTextContents()).indexOf(correct) + 1))
  await expect(page.locator('.kana-progress')).toContainText('1 / 46')
  await page.keyboard.press('Enter')
  await button(page, '不记得，查看答案').click()
  await expect(page.locator('.kana-answer')).toContainText('已加入错题')
  await button(page, '下一题').click()
  const other = await prompt.innerText()
  const target = kana.find(k => k.hira === other)!.romaji
  await options.nth((await options.allTextContents()).findIndex(text => text !== target)).click()
  await expect(page.locator('.kana-compare button')).toHaveCount(2)
  await page.screenshot({ path: 'output/playwright/kana-compare-' + info.project.name + '.png', fullPage: true, scale: 'css' })
  await button(page, '假名学习').click()
  await button(page, '错题 2').click()
  await expect(page.getByLabel('出题范围')).toHaveValue('mistakes')
})

test('易混专项用两种字形出题，答对也能查看差异', async ({ page }) => {
  await page.goto(path)
  await button(page, '随堂测验').click()
  await page.getByRole('button', { name: /平片配对/ }).click()
  await page.getByLabel('出题范围').selectOption('contrast')
  await button(page, '开始测验').click()
  const char = await page.locator('.kana-prompt b').innerText()
  await button(page, kana.find(k => k.hira === char)!.kata).click()
  await expect(page.locator('.kana-answer')).toContainText('答对了')
  await expect(page.locator('.kana-compare p')).toBeVisible()
  await button(page, '重新选题').click()
  await page.getByRole('button', { name: /默写读音/ }).click()
  await expect(page.getByLabel('出题范围')).toHaveValue('ten')
})
