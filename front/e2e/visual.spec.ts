import { expect, test } from '@playwright/test'
import { siteConfig } from '../src/config/site'

test('capture launch views for visual review', async ({ page }, testInfo) => {
  const suffix = testInfo.project.name
  await page.goto('/')
  await expect(page.getByRole('button', { name: '唤醒铸剑台' })).toBeVisible({ timeout: 25000 })
  await expect(page.getByRole('button', { name: '导航菜单' })).toBeVisible({ visible: suffix === 'mobile' })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `output/playwright/home-${suffix}.png`, fullPage: true })

  await page.getByRole('button', { name: '切换到明亮主题' }).click()
  const experiments = page.locator('#experiments')
  await expect(experiments.locator('.experiment-card')).toHaveCount(siteConfig.units.length)
  await experiments.screenshot({ path: `output/playwright/experiments-light-${suffix}.png` })
})
