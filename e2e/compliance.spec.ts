import { expect, test } from '@playwright/test'

for (const path of ['/tools/codec', '/tools/json-diff']) {
  test(`shows the shared compliance footer on ${path}`, async ({ page }) => {
    await page.goto(path)

    const footer = page.locator('.site-compliance')
    await expect(footer).toBeVisible()
    await expect(footer.getByRole('link')).toHaveText('鲁ICP备XXXXXXXX号-X（备案办理中）')
    await expect(footer.getByRole('link')).toHaveAttribute('href', 'https://beian.miit.gov.cn/')
  })
}
