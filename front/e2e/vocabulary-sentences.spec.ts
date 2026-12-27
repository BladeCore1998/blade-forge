import { expect, type Page } from '@playwright/test'
import { isPicture, test } from './vocabulary-assets'
import { prepareMaterials } from '../src/lib/materials'

let lessons: typeof import('../src/lib/word-sentences').lessons
test.beforeAll(async ({ baseURL }) => {
  await prepareMaterials('vocabulary', baseURL)
  lessons = (await import('../src/lib/word-sentences')).lessons
})

const path = '/tools/vocabulary'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function shot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({
    path: 'output/playwright/words-sentence-' + name + '.png', fullPage: true, scale: 'css',
  })
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('.word-sheet, .word-aside, .sentence-copy, .sentence-terms button')]
      .every(el => el.scrollWidth <= el.clientWidth + 1)
  )).toBe(true)
}

test('长难句支持键盘选词、主干、翻译、分段听读和跨模式复习', async ({ page, isMobile }, info) => {
  const requests: string[] = []
  page.on('request', req => {
    const path = new URL(req.url()).pathname
    if ((path.startsWith('/api/') && !isPicture(req)) || path.endsWith('.mp3')) requests.push(path)
  })
  await page.goto(path)
  await button(page, '长难句精读').press('Enter')
  const copy = page.locator('.sentence-copy')
  await expect(copy.locator('button')).toHaveCount(5)
  await expect(copy).toHaveText(lessons[0].text)
  await shot(page, info.project.name)
  await fits(page)
  await copy.getByRole('button', { name: 'luggage' }).press('Enter')
  await expect(page.locator('.sentence-entry h3')).toContainText('行李')
  await button(page, '加入复习').press('Space')
  await expect(button(page, '已加入复习')).toBeDisabled()
  await button(page, '只看主干').click()
  await expect(copy).toHaveText('Keep the ticket.')
  await button(page, '还原整句').click()
  await button(page, '译文').click()
  await expect(page.locator('.sentence-translation')).toHaveText(lessons[0].translation)
  await button(page, lessons[0].grammar).press('Enter')
  await expect(page.locator('.sentence-grammar')).toBeFocused()
  await page.locator('.sentence-locate').nth(1).click()
  await expect(copy.locator('[data-active=true]')).toHaveText('keep the ticket')
  for (const [label, file] of [['朗读整句', 'sentence'], ['慢读整句', 'slow-sentence'], ['朗读第 2 段', 'clauses']]) {
    const response = page.waitForResponse(res => res.url().endsWith('/' + file + '-v1.mp3'))
    await button(page, label).click()
    expect((await response).ok()).toBe(true)
    await expect(button(page, label)).toHaveAttribute('aria-pressed', 'true')
  }
  await button(page, '切换到明亮主题').press('Enter')
  await shot(page, 'light-' + info.project.name)
  await button(page, '单词速记').press('Enter')
  await expect(page.locator('.word-face h2')).toHaveText('journey')
  await expect(page.locator('.word-weak')).toContainText('1')
  if (isMobile) await page.locator('.word-collapse').click()
  await button(page, '职场沟通').click()
  await button(page, '进阶').click()
  await button(page, '长难句精读').click()
  await expect(page.locator('.sentence-heading h2')).toContainText('把反馈排进日程')
  expect(requests).toEqual(['/vocabulary/sentence-v1.mp3', '/vocabulary/slow-sentence-v1.mp3', '/vocabulary/clauses-v1.mp3'])
})

test('填空错词和语法错句各自复习，可重练、换句和回看', async ({ page }, info) => {
  await page.goto(path)
  await button(page, '长难句精读').click()
  await button(page, '开始练习').click()
  const terms = lessons[0].words.map(word => word.term)
  const choose = (word: string) => button(page, word).press('Enter')
  const grammar = (answer: string) => page.locator('.sentence-choices button').filter({ hasText: answer }).press('Space')
  await choose(terms[2])
  await button(page, '重填').click()
  await shot(page, 'practice-' + info.project.name)
  await fits(page)
  for (const word of terms) await choose(word)
  await grammar('office')
  await button(page, '核对答案').press('Enter')
  const summary = page.locator('.sentence-summary')
  await expect(summary).toContainText('词汇 5 / 5')
  await expect(summary).toContainText('语法 待复习')
  await button(page, '单词速记').click()
  await expect(page.locator('.word-weak')).toContainText('0')
  await button(page, '长难句精读').click()
  await button(page, '下一句').click()
  await button(page, '复习错句 1').click()
  await expect(page.locator('.sentence-heading h2')).toContainText(lessons[0].title)
  await button(page, '复习错句 1').click()
  for (const word of terms) await choose(word)
  await button(page, '第 1 空，arrive').press('Enter')
  await choose(terms[1])
  await grammar('ticket')
  await button(page, '核对答案').click()
  await expect(summary).toContainText('词汇 3 / 5')
  await expect(summary).toContainText('语法 正确')
  await expect(page.locator('.sentence-miss')).toHaveCount(2)
  await shot(page, 'results-' + info.project.name)
  await fits(page)
  await button(page, '再练一次').click()
  for (const word of terms) await choose(word)
  await grammar('ticket')
  await button(page, '核对答案').click()
  await expect(summary).toContainText('本句已通过')
  await button(page, '学习下一句').click()
  await expect(page.locator('.sentence-stats')).toContainText('已通过 1 / 36 句')
  await expect(button(page, '复习错句 0')).toBeDisabled()
  await page.reload()
  await button(page, '长难句精读').click()
  await expect(page.locator('.sentence-stats')).toContainText('已通过 0 / 36 句')
})

test('36 句可直接选择，窄屏无横向溢出', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 720 })
  await page.goto(path)
  await button(page, '长难句精读').click()
  for (const lesson of lessons) {
    await page.getByLabel('选择长难句').selectOption(String(lesson.id))
    await expect(page.locator('.sentence-copy')).toHaveText(lesson.text)
    await fits(page)
  }
  await button(page, '下一句').click()
  await expect(page.locator('.sentence-copy')).toHaveText(lessons[0].text)
  await button(page, '上一句').click()
  await expect(page.locator('.sentence-copy')).toHaveText(lessons.at(-1)!.text)
})
