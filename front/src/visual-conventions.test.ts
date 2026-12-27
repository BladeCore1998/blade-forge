import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('界面源码和静态资源不引入四角闪光星图标或同形字符', () => {
  // 覆盖图标库名称、字符、Unicode 转义和 HTML 实体。图片及手绘路径仍需目视核对。
  const icon = /sparkl(?:e|es)(?:Icon)?\b/i
  const glyph = /[\u2726-\u2728\u27e1]|(?:\\u\{?|\\|&#x)(?:272[678]|27e1)\b|&#(?:1002[234]|10209);/i
  const sources = ['src'].flatMap(root => readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.(?:[jt]sx?|svg|html|css|json)$/i.test(file) && !file.includes('.test.'))
    .map(file => join(root, file)))

  const matches = ['index.html', ...sources].filter(file => {
    const text = readFileSync(file, 'utf8')
    return icon.test(text) || glyph.test(text)
  })
  expect(matches).toEqual([])
})

it.skipIf(!process.env.RESOURCE_ORIGIN)('RustFS 图标和封面不含禁用标识', async () => {
  const paths = ['favicon.svg', ...['ask-data', 'workflow', 'kana', 'vocabulary'].map(id => 'studios/' + id + '.svg')]
  for (const path of paths) {
    const response = await fetch(process.env.RESOURCE_ORIGIN + '/' + path)
    expect(response.ok).toBe(true)
    expect(await response.text()).not.toMatch(/sparkl(?:e|es)(?:Icon)?\b|[\u2726-\u2728\u27e1]/i)
  }
})
