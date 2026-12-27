import type { Page } from '@playwright/test'

// 用公开素材模拟本地选择文件，测试过程中仅使用内存。
export async function fileFixture(page: Page, path: string) {
  const response = await page.request.get(path)
  if (!response.ok()) throw new Error('测试素材不可用 ' + path)
  return { name: path.split('/').at(-1)!, mimeType: response.headers()['content-type'], buffer: await response.body() }
}
