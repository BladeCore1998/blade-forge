import { expect, test } from '@playwright/test'

for (const path of ['/tools/codec', '/tools/json-diff']) {
  test('editor resizing keeps each panel fitted to its content on ' + path, async ({ page }) => {
    await page.goto(path)
    const editors = page.locator('.tool-editor')
    for (const index of [0, 1]) {
      const editor = editors.nth(index)
      const textarea = editor.locator('textarea')
      const initial = await textarea.evaluate(element => element.getBoundingClientRect().height)
      for (const height of [initial + 240, initial]) {
        await textarea.evaluate((element, value) => { element.style.height = value + 'px' }, height)
        await expect.poll(async () => {
          const heights = await editors.locator('textarea').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height))
          return Math.abs(heights[0] - heights[1])
        }).toBeLessThan(1)
        for (const panel of await editors.all()) {
          const gap = await panel.evaluate(element => {
            const last = element.lastElementChild!
            return element.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom
          })
          expect(gap).toBeLessThanOrEqual(2)
        }
        await expect(textarea).toHaveCSS('resize', 'vertical')
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      }
    }
  })
}
