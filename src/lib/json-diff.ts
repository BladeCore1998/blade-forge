export type DiffKind = 'added' | 'removed' | 'modified'

export type JsonDiff = {
  path: string
  kind: DiffKind
  left?: unknown
  right?: unknown
}

export type DiffSummary = Record<DiffKind, number>
export type DiffOptions = {
  arrayKey?: string
  ignoreKeys?: string[]
  trimStrings?: boolean
  ignoreCase?: boolean
  tolerance?: number
}

export class DiffOptionError extends Error {}

export function summarize(differences: JsonDiff[]): DiffSummary {
  const summary = { added: 0, removed: 0, modified: 0 }
  for (const item of differences) summary[item.kind]++
  return summary
}

function keyedItems(items: unknown[], key: string, path: string, side: string) {
  const map = new Map<string | number, unknown>()
  items.forEach((item, index) => {
    const id = isRecord(item) && Object.prototype.hasOwnProperty.call(item, key) ? item[key] : undefined
    const position = side + (path || '$') + '[' + index + ']'
    if (typeof id !== 'string' && typeof id !== 'number') {
      throw new DiffOptionError(position + ' 缺少字符串或数字标识 ' + key)
    }
    if (map.has(id)) throw new DiffOptionError(position + ' 的 ' + key + ' 重复：' + JSON.stringify(id))
    map.set(id, item)
  })
  return map
}
export type ParsedJson = { ok: true; value: unknown } | { ok: false; error: string }

export function parseJsonDocument(input: string): ParsedJson {
  try {
    return { ok: true, value: JSON.parse(input) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'JSON 解析失败' }
  }
}

export function compareJsonDocuments(left: unknown, right: unknown, options: DiffOptions = {}): {
  differences: JsonDiff[]
  summary: DiffSummary
} {
  const differences: JsonDiff[] = []
  const excluded = new Set(options.ignoreKeys)
  const key = options.arrayKey?.trim()
  const normalize = (text: string) => {
    const value = options.trimStrings ? text.trim() : text
    return options.ignoreCase ? value.toLowerCase() : value
  }

  const visit = (currentLeft: unknown, currentRight: unknown, path: string) => {
    if (Object.is(currentLeft, currentRight)) return
    if (typeof currentLeft === 'string' && typeof currentRight === 'string' && normalize(currentLeft) === normalize(currentRight)) return
    if (typeof currentLeft === 'number' && typeof currentRight === 'number' && options.tolerance && Math.abs(currentLeft - currentRight) <= options.tolerance) return

    if (Array.isArray(currentLeft) && Array.isArray(currentRight)) {
      // 普通值数组仍按位置比较，只有对象数组才需要唯一标识。
      if (key && (currentLeft.some(isRecord) || currentRight.some(isRecord))) {
        const before = keyedItems(currentLeft, key, path, '左侧 ')
        const after = keyedItems(currentRight, key, path, '右侧 ')
        const label = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
        for (const id of new Set([...before.keys(), ...after.keys()])) {
          visit(before.get(id), after.get(id), path + '[' + label + '=' + JSON.stringify(id) + ']')
        }
        return
      }
      const length = Math.max(currentLeft.length, currentRight.length)
      for (let index = 0; index < length; index += 1) {
        visit(currentLeft[index], currentRight[index], `${path}[${index}]`)
      }
      return
    }

    if (isRecord(currentLeft) && isRecord(currentRight)) {
      const keys = new Set([...Object.keys(currentLeft), ...Object.keys(currentRight)])
      for (const key of keys) {
        if (excluded.has(key)) continue
        const segment = /^[A-Za-z_$][\w$]*$/.test(key)
          ? (path ? path + '.' + key : key)
          : path + '[' + JSON.stringify(key) + ']'
        visit(
          Object.prototype.hasOwnProperty.call(currentLeft, key) ? currentLeft[key] : undefined,
          Object.prototype.hasOwnProperty.call(currentRight, key) ? currentRight[key] : undefined,
          segment,
        )
      }
      return
    }

    differences.push({
      path,
      kind: currentLeft === undefined ? 'added' : currentRight === undefined ? 'removed' : 'modified',
      left: currentLeft,
      right: currentRight,
    })
  }

  visit(left, right, '')

  return { differences, summary: summarize(differences) }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
