export type DiffKind = 'added' | 'removed' | 'modified'

export type JsonDiff = {
  path: string
  kind: DiffKind
  left?: unknown
  right?: unknown
}

export type DiffSummary = Record<DiffKind, number>
export type ParsedJson = { ok: true; value: unknown } | { ok: false; error: string }

export function parseJsonDocument(input: string): ParsedJson {
  try {
    return { ok: true, value: JSON.parse(input) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'JSON 解析失败' }
  }
}

export function compareJsonDocuments(left: unknown, right: unknown): {
  differences: JsonDiff[]
  summary: DiffSummary
} {
  const differences: JsonDiff[] = []

  const visit = (currentLeft: unknown, currentRight: unknown, path: string) => {
    if (Object.is(currentLeft, currentRight)) return

    if (Array.isArray(currentLeft) && Array.isArray(currentRight)) {
      const length = Math.max(currentLeft.length, currentRight.length)
      for (let index = 0; index < length; index += 1) {
        visit(currentLeft[index], currentRight[index], `${path}[${index}]`)
      }
      return
    }

    if (isRecord(currentLeft) && isRecord(currentRight)) {
      const keys = new Set([...Object.keys(currentLeft), ...Object.keys(currentRight)])
      for (const key of keys) {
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

  const summary = differences.reduce<DiffSummary>(
    (total, difference) => ({ ...total, [difference.kind]: total[difference.kind] + 1 }),
    { added: 0, removed: 0, modified: 0 },
  )

  return { differences, summary }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
