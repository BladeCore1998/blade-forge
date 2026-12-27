import { describe, expect, it } from 'vitest'

describe('favicon asset', () => {
  it.skipIf(!process.env.RESOURCE_ORIGIN)('contains only portable SVG attributes', async () => {
    const response = await fetch(process.env.RESOURCE_ORIGIN + '/favicon.svg')
    expect(response.ok).toBe(true)
    const favicon = await response.text()

    expect(favicon).not.toMatch(/\sdata-[\w-]+=/)
    expect(favicon).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
  })
})
