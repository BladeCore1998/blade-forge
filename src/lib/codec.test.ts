import { describe, expect, it } from 'vitest'
import { convertCodec } from './codec'

describe('convertCodec', () => {
  it('encodes and decodes UTF-8 Base64', () => {
    expect(convertCodec('base64', 'encode', '你好')).toEqual({ ok: true, value: '5L2g5aW9' })
    expect(convertCodec('base64', 'decode', '5L2g5aW9')).toEqual({ ok: true, value: '你好' })
  })

  it('reports invalid Base64', () => {
    expect(convertCodec('base64', 'decode', '%%%').ok).toBe(false)
  })

  it('converts URL components and rejects malformed escapes', () => {
    expect(convertCodec('url', 'encode', 'a b')).toEqual({ ok: true, value: 'a%20b' })
    expect(convertCodec('url', 'encode', 'https://blade.example/tools?q=hello world')).toEqual({
      ok: true,
      value: 'https://blade.example/tools?q=hello%20world',
    })
    expect(convertCodec('url', 'decode', '%E0%A4%A').ok).toBe(false)
  })

  it('converts Unicode escape sequences', () => {
    expect(convertCodec('unicode', 'encode', '你好')).toEqual({ ok: true, value: '\\u4f60\\u597d' })
    expect(convertCodec('unicode', 'decode', '\\u4f60\\u597d')).toEqual({ ok: true, value: '你好' })
  })

  it('formats and minifies JSON', () => {
    expect(convertCodec('json', 'format', '{"a":1}')).toEqual({ ok: true, value: '{\n  "a": 1\n}' })
    expect(convertCodec('json', 'minify', '{\n "a": 1\n}')).toEqual({ ok: true, value: '{"a":1}' })
  })
})
