export const codecModes = {
  base64: 'Base64', base64url: 'Base64URL', url: '完整 URL', component: 'URL 参数',
  unicode: 'Unicode 转义', html: 'HTML 转义', hex: '十六进制', binary: '二进制',
  string: 'JSON 字符串', json: 'JSON 格式',
}
export type CodecMode = keyof typeof codecModes
export type CodecDirection = 'encode' | 'decode' | 'format' | 'minify'
export type CodecStep = { mode: CodecMode; direction: CodecDirection }
export type CodecResult = { ok: true; value: string } | { ok: false; error: string }
export type CodecIndent = 2 | 4 | '\t'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

function toBase64(value: string): string {
  const bytes = encoder.encode(value)
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
  }
  return btoa(chunks.join(''))
}

function fromBase64(value: string, urlSafe: boolean): string {
  let data = value.replace(/\s/g, '')
  if (urlSafe) {
    if (!/^[\w-]*={0,2}$/.test(data)) throw new Error('Base64URL 格式无效')
    data = data.replace(/-/g, '+').replace(/_/g, '/')
    if (!data.includes('=')) data += '='.repeat((4 - data.length % 4) % 4)
  }
  if (data.length % 4 || !/^[a-zA-Z0-9+/]*={0,2}$/.test(data)) {
    throw new Error((urlSafe ? 'Base64URL' : 'Base64') + ' 格式无效')
  }
  return decoder.decode(Uint8Array.from(atob(data), char => char.charCodeAt(0)))
}

function byteText(value: string, encode: boolean, hex: boolean) {
  const radix = hex ? 16 : 2
  const width = hex ? 2 : 8
  if (encode) {
    return Array.from(encoder.encode(value), byte => byte.toString(radix).padStart(width, '0')).join(' ')
  }
  const data = value.replace(/\s/g, '')
  if (data.length % width || !(hex ? /^[0-9a-f]*$/i : /^[01]*$/).test(data)) {
    throw new Error(hex ? '每个字节需要两位十六进制数' : '每个字节需要八位二进制数')
  }
  const bytes = new Uint8Array(data.length / width)
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(data.slice(i * width, (i + 1) * width), radix)
  return decoder.decode(bytes)
}

const entities: Record<string, string> = { '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot', "'": 'apos' }
const named = Object.fromEntries(Object.entries(entities).map(([char, name]) => [name, char]))

function convert(step: CodecStep, value: string, indent: CodecIndent) {
  const encode = step.direction === 'encode'
  switch (step.mode) {
    case 'base64': return encode ? toBase64(value) : fromBase64(value, false)
    case 'base64url': return encode
      ? toBase64(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      : fromBase64(value, true)
    case 'url': return encode ? encodeURI(value) : decodeURIComponent(value)
    case 'component': return encode ? encodeURIComponent(value) : decodeURIComponent(value)
    case 'hex': case 'binary': return byteText(value, encode, step.mode === 'hex')
    case 'unicode': return encode
      ? value.replace(/[^\x20-\x7e]|\\/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
      : value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    case 'html': return encode
      ? value.replace(/[&<>"']/g, c => '&' + entities[c] + ';')
      : value.replace(/&(amp|lt|gt|quot|apos|#\d+|#[xX][\da-fA-F]+);/g, (_, code: string) => {
          if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1).replace(/^[xX]/, '0x')))
          return named[code]!
        })
    case 'string': {
      if (encode) return JSON.stringify(value)
      const text = JSON.parse(value)
      if (typeof text !== 'string') throw new Error('请输入带双引号的 JSON 字符串')
      return text
    }
    case 'json': return JSON.stringify(JSON.parse(value), null, step.direction === 'format' ? indent : undefined)
  }
}

export function convertCodec(mode: CodecMode, direction: CodecDirection, value: string, indent: CodecIndent = 2): CodecResult {
  try {
    return { ok: true, value: convert({ mode, direction }, value, indent) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '转换失败' }
  }
}

export function reverseSteps(steps: CodecStep[]): CodecStep[] {
  const inverse = { encode: 'decode', decode: 'encode', format: 'minify', minify: 'format' } as const
  return steps.slice().reverse().map(({ mode, direction }) => ({ mode, direction: inverse[direction] }))
}

export function runCodec(input: string, steps: CodecStep[], byLine: boolean, indent: CodecIndent): CodecResult & { ambiguousLines?: boolean } {
  const lines = byLine ? input.split(/\r\n?|\n/) : [input]
  let ambiguousLines = false
  for (let i = 0; i < lines.length; i++) {
    if (byLine && !lines[i]) continue
    for (const [index, step] of steps.entries()) {
      const result = convertCodec(step.mode, step.direction, lines[i]!, indent)
      if (!result.ok) {
        const position = (byLine ? '第 ' + (i + 1) + ' 行 · ' : '') + (steps.length > 1 ? '步骤 ' + (index + 1) + ' · ' : '')
        return { ok: false, error: position + codecModes[step.mode] + '：' + result.error }
      }
      lines[i] = result.value
    }
    if (byLine && (!lines[i] || /[\r\n]/.test(lines[i]!))) ambiguousLines = true
  }
  return { ok: true, value: lines.join('\n'), ambiguousLines: ambiguousLines || undefined }
}
