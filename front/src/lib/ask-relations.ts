export type FieldInfo = {
  id: string; name: string; label: string; aliases: string[]; kind: string
  role: 'measure' | 'dimension' | 'date' | 'key'; primary: boolean; unit: string; values: string[]
}
export type RelationTable = { name: string; label: string; columns: FieldInfo[] }
export type Relation = {
  child: string; parent: string; pairs: [string, string][]
  source: 'foreign' | 'inferred'; matched: number | null
}
export type Schema = {
  private: boolean; modelTables: string[]; tables: RelationTable[]; edges: Relation[]; warnings: string[]
}
export const operations = { sum: '求和', avg: '平均值', count: '记录数', distinct: '去重数', min: '最小值', max: '最大值' }
export type RelationPlan = {
  measure: string; aggregation: keyof typeof operations | 'ticket' | 'margin'; groups: string[]; filters: Record<string, string>
  dateField: string | null; grain: 'month' | 'year' | 'day'; period: string
  compare: 'yoy' | 'previous' | 'none'; order: 'asc' | 'desc'; limit: number
}
export type RelationRow = {
  labels: (string | null)[]; value: number | null; before: number | null; delta: number | null; change: number | null
}
export type RelationAnswer = {
  study?: import('./ask-data').Study
  engine: 'model' | 'direct' | 'local'; fallback: boolean; plan: RelationPlan
  window: string[] | null; baseline: string[] | null; headline: string; count: number
  name: string; unit: string; total: number; delta: number | null; change: number | null; previous: number | null
  rows: RelationRow[]; steps: { title: string; text: string; rows: RelationRow[]; plan: RelationPlan }[]
  checks: number; notes: string[]; trace: {title: string; sql: string; params: string[]; count: number}[]
  links: Relation[]
}
export async function relational<T>(key: string, signal: AbortSignal, payload?: object): Promise<T> {
  const response = await fetch('/api/v1/ask/relations/' + (payload ? 'query' : 'schema'), {
    method: payload ? 'POST' : 'GET', signal, cache: 'no-store',
    headers: { ...(key ? { Authorization: 'Bearer ' + key } : {}), ...(payload ? { 'Content-Type': 'application/json' } : {}) },
    body: payload ? JSON.stringify(payload) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(typeof data?.detail === 'string' ? data.detail : '请检查查询条件和问数服务。')
  return data
}

export function connected(schema: Schema, focus: string) {
  if (!focus) return schema.tables
  const names = new Set([focus])
  for (let i = 0; i < schema.tables.length; i++) {
    const before = names.size
    for (const edge of schema.edges) {
      if (names.has(edge.child) || names.has(edge.parent)) {
        names.add(edge.child)
        names.add(edge.parent)
      }
    }
    if (before === names.size) break
  }
  return schema.tables.filter(t => names.has(t.name))
}

export function columnIndex(tables: RelationTable[]) {
  return new Map(tables.flatMap(t => t.columns.map(c => [c.id, c] as const)))
}

export function initialPlan(tables: RelationTable[]): RelationPlan {
  const cols = tables.flatMap(t => t.columns)
  const field = cols.find(c => c.label === '销售额') ?? cols.find(c => c.role === 'measure') ?? cols[0]
  const time = cols.find(c => c.role === 'date')
  return { measure: field.id, aggregation: field.role === 'measure' ? 'sum' : 'count', groups: [], filters: {},
    dateField: time?.id ?? null, period: time ? '今年' : '', grain: 'month', compare: 'none', order: 'desc', limit: 12 }
}
export function display(value: number | null, unit = '') {
  return value == null ? '—' : value.toLocaleString('zh-CN', { maximumFractionDigits: 4 }) + unit
}
