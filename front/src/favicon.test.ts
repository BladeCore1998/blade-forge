import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('favicon asset', () => {
  it('contains only portable SVG attributes', () => {
    const favicon = readFileSync(resolve(process.cwd(), 'public/favicon.svg'), 'utf8')

    expect(favicon).not.toMatch(/\sdata-[\w-]+=/)
    expect(favicon).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
  })
})
