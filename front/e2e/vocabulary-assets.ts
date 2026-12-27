import { test as base, type Request } from '@playwright/test'

export function isPicture(request: Request) {
  const url = new URL(request.url())
  return request.resourceType() === 'image' && request.method() === 'GET' &&
    !url.search && request.postData() === null &&
    /^\/api\/v1\/vocabulary\/pictures\/((card|thumb)\/scenes\/([0-9]|[12][0-9]|3[01])|((card|thumb)\/)?objects\/[a-f0-9]{2,6}(-[a-f0-9]{2,6}){0,4})\.webp$/.test(url.pathname)
}

// 普通测试不需要连接对象存储。显式启用 RustFS 时，直接验证真实配图。
export const test = base.extend({
  page: async ({ page }, use) => {
    if (process.env.E2E_RUSTFS !== '1') {
      await page.route('**/api/v1/vocabulary/pictures/**', route => {
        if (!isPicture(route.request())) return route.fallback()
        const url = route.request().url()
        const size = url.includes('/thumb/') ? 72 : url.includes('/scenes/') ? 310 : url.includes('/card/') ? 176 : 256
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '"/>',
        })
      })
    }
    await use(page)
  },
})
