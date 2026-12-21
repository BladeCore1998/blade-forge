import { afterEach, expect, it, vi } from 'vitest'
import { fallbackSite, getSite } from './site'

afterEach(() => vi.unstubAllGlobals())

it('uses the public profile from the API', async () => {
  const profile = { ...fallbackSite, tagline: '部署环境的简介' }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(profile)))
  expect(await getSite()).toEqual(profile)
})

it('keeps the homepage usable when the API is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  expect(await getSite()).toEqual(fallbackSite)
})
