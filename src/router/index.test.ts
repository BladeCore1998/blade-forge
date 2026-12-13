import { describe, expect, it } from 'vitest'
import router from './index'

describe('Blade Forge routes', () => {
  it.each(['/', '/tools/codec', '/tools/json-diff', '/tools/galaxy', '/tools/aurora', '/tools/kaleidoscope'])('resolves %s', (path) => {
    expect(router.resolve(path).matched).not.toHaveLength(0)
  })
})
