import { expect, test } from '@playwright/test'

for (const path of ['/', '/tools/codec', '/tools/json-diff', '/tools/brief']) {
  test(`shows the shared compliance footer on ${path}`, async ({ page }) => {
    await page.goto(path)

    const footer = page.locator('.site-compliance')
    await expect(footer).toBeVisible()
    await expect(footer.locator('.copyright')).toHaveText('© ' + new Date().getFullYear() + ' Blade Forge')
    await expect(footer).toHaveCSS('justify-content', 'center')
    await expect(footer.locator('img')).toBeVisible()
    await expect(footer.getByRole('link')).toHaveAttribute('target', '_blank')
    await expect.poll(() => footer.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    await expect(footer.getByRole('link')).toHaveText('ICP备案：晋ICP备2026012907号')
    await expect(footer.getByRole('link')).toHaveAttribute('href', 'https://beian.miit.gov.cn/')
  })
}
