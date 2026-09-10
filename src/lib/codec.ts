export type CodecMode = 'base64' | 'url' | 'unicode' | 'json'
export type CodecDirection = 'encode' | 'decode' | 'format' | 'minify'
export type CodecResult = { ok: true; value: string } | { ok: false; error: string }

const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value)
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
  }
  return btoa(chunks.join(''))
}

function fromBase64(value: string): string {
  if (!base64Pattern.test(value) || value.length % 4 !== 0) {
    throw new Error('Base64 格式无效')
  }

  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(value), (character) => character.charCodeAt(0)),
  )
}

function escapeUnicode(value: string): string {
  return value.replace(/[^\x20-\x7e]/g, (character) => {
    return Array.from(character)
      .map((unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`)
      .join('')
  })
}

function unescapeUnicode(value: string): string {
  return value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => {
    return String.fromCharCode(Number.parseInt(hex, 16))
  })
}

export function convertCodec(mode: CodecMode, direction: CodecDirection, value: string): CodecResult {
  try {
    if (mode === 'base64') {
      return { ok: true, value: direction === 'encode' ? toBase64(value) : fromBase64(value) }
    }

    if (mode === 'url') {
      return { ok: true, value: direction === 'encode' ? encodeURI(value) : decodeURIComponent(value) }
    }

    if (mode === 'unicode') {
      return { ok: true, value: direction === 'encode' ? escapeUnicode(value) : unescapeUnicode(value) }
    }

    const parsed = JSON.parse(value)
    return { ok: true, value: JSON.stringify(parsed, null, direction === 'format' ? 2 : undefined) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '转换失败' }
  }
}
