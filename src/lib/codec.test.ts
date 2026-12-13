import { describe, expect, it } from 'vitest'
import { convertCodec, reverseSteps, runCodec, type CodecStep } from './codec'

describe('convertCodec', () => {
  it.each(['base64url', 'component', 'unicode', 'html', 'hex', 'binary', 'string'] as const)('round-trips %s', mode => {
    const source = '\uFEFF文本 🌐 <&>"\n\\u0000'
    const result = convertCodec(mode, 'encode', source)
    expect(result.ok).toBe(true)
    if (result.ok) expect(convertCodec(mode, 'decode', result.value)).toEqual({ ok: true, value: source })
  })

  it('distinguishes URL parameters, URL-safe Base64, bytes and numeric entities', () => {
    expect(convertCodec('component', 'encode', 'a=b&x')).toEqual({ ok: true, value: 'a%3Db%26x' })
    expect(convertCodec('base64url', 'encode', '🌐')).toEqual({ ok: true, value: '8J-MkA' })
    expect(convertCodec('hex', 'encode', '好')).toEqual({ ok: true, value: 'e5 a5 bd' })
    expect(convertCodec('binary', 'encode', 'A')).toEqual({ ok: true, value: '01000001' })
    expect(convertCodec('html', 'decode', '&#x4f60;&#22909;')).toEqual({ ok: true, value: '你好' })
    expect(convertCodec('string', 'decode', 'true').ok).toBe(false)
    expect(convertCodec('binary', 'decode', '100').ok).toBe(false)
    expect(convertCodec('hex', 'decode', 'ff').ok).toBe(false)
  })

  it('inverts both stages and reports the failing line and stage', () => {
    const steps: CodecStep[] = [{ mode: 'component', direction: 'encode' }, { mode: 'base64', direction: 'encode' }]
    const text = '你好\n\nA&B\n'
    const result = runCodec(text, steps, true, 2)
    expect(result.ok).toBe(true)
    if (result.ok) expect(runCodec(result.value, reverseSteps(steps), true, 2)).toEqual({ ok: true, value: text })
    expect(runCodec('YQ==\nJQ==', reverseSteps(steps), true, 2)).toMatchObject({ ok: false, error: expect.stringContaining('第 2 行 · 步骤 2') })
  })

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
