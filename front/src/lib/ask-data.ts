import type { RelationAnswer, RelationPlan, RelationTable } from './ask-relations'

export type Metric = string
export type Dimension = 'category' | 'region' | 'channel'
export type Group = Dimension | 'month' | 'day' | 'total'
export type Dataset = string
export type Catalog = {
  dataset: Dataset
  name: string
  description: string
  start: string
  end: string
  metrics: Record<Metric, [string, string, string]>
  groups: Record<Group, string>
  dimensions: Record<Dimension, string[]>
  aliases: Record<string, string[]>
  simulated: boolean
  allowModel: boolean
  revision: number
}
export type Catalogs = { datasets: Record<Dataset, Catalog>; model: boolean; managed: boolean }

export type Plan = {
  dataset: Dataset
  start: string
  end: string
  metric: Metric
  group: Group
  compare: 'none' | 'previous' | 'yoy'
  sort: 'asc' | 'desc' | 'default' | 'growth'
  limit: number | null
  filters: Partial<Record<Dimension, string[]>>
  explain: boolean
}

type Stats = Record<Metric, number | null>
export type Row = {
  label: string
  dates?: [string, string]
  beforeDates?: [string, string]
  value: number | null
  before: number | null
  change: number | null
  share: number | null
  stats: Stats
}
export type Result = {
  source: 'mysql' | 'sqlite'
  plan: Plan
  rows: Row[]
  total: Stats | null
  previous: Stats | null
  count: number
  change: number | null
  changes?: Stats
  period: [string, string] | null
  trace: { sql: string; params: string[] }[]
  breakdown?: { dimension: Dimension; rows: Row[] }
}
export type Report = {
  study?: Study
  headline: string
  steps: {title: string; text: string; plan?: Exploration; rows?: Pick<Row, 'label' | 'value' | 'before' | 'change'>[]}[]
  notes: string[]
  next: string[]
  checks: number
  checked: boolean
  factors: { label: string; value: number }[]
}
export type Observation = {
  kind: 'trend' | 'segment' | 'detail' | 'contrast'
  title: string; trigger: string; takeaway: string
  name: string; unit: string; highlight: string
  points: {label: string | null; value: number | null; before: number | null}[]
}
export type Study = {
  mode: 'change' | 'growth' | 'decline' | 'mix'
  events: Observation[]; stop: string; next: string[]
  focus: {axis?: string; label?: string; finding?: string}
}
type Cell = {value: number | null; before: number | null; change: number | null; delta: number | null}
export type Matrix = {
  count: number
  group: string
  metrics: (Cell & {key: string; label: string; unit: string; formula: string})[]
  rows: {label: string; cells: Cell[]}[]
  insights: string[]
}
export type Answer = {
  engine: 'local' | 'model' | 'direct'
  fallback: boolean
  result: Result | null
  insights?: string[]
  clarification?: string
  report?: Report
  matrix?: Matrix
  relation?: RelationAnswer
  tables?: RelationTable[]
  routing?: {name: string; signals: string[]; tables: string[]}
}

export const engineNames = { model: '模型规划', local: '本地规则', direct: '直接分析' }
export type RecordScope = Pick<Plan, 'start' | 'end' | 'filters'>
export type Exploration = Pick<Plan, 'dataset' | 'metric' | 'group' | 'compare'> & RecordScope
export type Selection = { group: Group; label: string }

// 图表下钻与源表复算使用相同的切片，避免把不满一月的数据点扩成整月。
export function rowScope(scope: RecordScope, group: Group, row: Row, previous = false): RecordScope | null {
  if (group === 'total') return scope
  if (group === 'month' || group === 'day') {
    const dates = previous ? row.beforeDates : row.dates
    return dates ? { ...scope, start: dates[0], end: dates[1] } : null
  }
  return { ...scope, filters: { ...scope.filters, [group]: [row.label] } }
}

export function drillOptions(plan: Plan, group: Group, row: Row): Exploration[] {
  const { start, end, filters, dataset, metric, compare } = plan
  const scope = rowScope({ start, end, filters }, group, row)
  if (!scope) return []
  const groups: Group[] = (['region', 'channel', 'category'] as const).filter(key => scope.filters[key]?.length !== 1)
  if (scope.start !== scope.end) {
    const days = (Date.parse(scope.end) - Date.parse(scope.start)) / 86400000 + 1
    groups.unshift(days <= 92 ? 'day' : 'month')
  }
  return groups.map(group => ({ ...scope, dataset, metric, compare, group }))
}

export function analysisTitle(catalog: Catalog, plan: Exploration) {
  const month = plan.start.slice(0, 7)
  const year = plan.start.slice(0, 4)
  let period = plan.start === plan.end ? plan.start : plan.start + ' 至 ' + plan.end
  if (plan.start === year + '-01-01' && plan.end === year + '-12-31') period = year + ' 年'
  else if (plan.start === year + '-07-01' && plan.end === year + '-12-31') period = year + ' 年下半年'
  else if (plan.start === month + '-01' && plan.end.startsWith(month) &&
           new Date(Date.parse(plan.end) + 86400000).getUTCDate() === 1) period = year + ' 年 ' + Number(month.slice(5)) + ' 月'
  const dimensions = Object.values(plan.filters).flat().join('、')
  const group = plan.group === 'month' ? '月度趋势' : plan.group === 'day' ? '每日趋势' : '按' + catalog.groups[plan.group] + '拆分'
  const compare = plan.compare === 'none' ? '' : plan.compare === 'yoy' ? '同比' : '环比'
  return [period, dimensions, catalog.metrics[plan.metric][0] + compare, group].filter(Boolean).join(' · ')
}

export type SalesRecord = Record<Dimension, string> & {
  date: string
  orders: number
  units: number
  sales: number
  cost: number
}
export type Records = Pick<Result, 'source' | 'count' | 'total'> & {
  dataset: Dataset
  table: string
  page: number
  pageSize: number
  rows: SalesRecord[]
}

export async function readRecords(dataset: Dataset, scope: RecordScope, page: number, signal: AbortSignal): Promise<Records> {
  const response = await fetch('/api/v1/ask/records', {
    method: 'POST', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataset, start: scope.start, end: scope.end, filters: scope.filters, page }),
  })
  if (response.status === 404) throw new Error('missing')
  if (!response.ok) throw new Error()
  const data = await response.json()
  if (!data?.table || data.dataset !== dataset || !Array.isArray(data.rows) || !data.pageSize || !data.page) throw new Error()
  return data
}

export async function getCatalog(signal: AbortSignal): Promise<Catalogs> {
  const response = await fetch('/api/v1/ask/catalog', { signal, cache: 'no-store' })
  if (!response.ok) throw new Error()
  const data = await response.json()
  if (!data?.datasets?.outdoor?.dimensions?.region) throw new Error()
  return data
}

export type AskOptions = {
  secret?: string; focus?: string; relationContext?: RelationPlan; direct?: RelationPlan; priorMetrics?: string[]; measures?: string[]
}
export async function ask(dataset: Dataset, question: string, context: Plan | null, model: boolean, signal: AbortSignal,
                          deep = false, options: AskOptions = {}): Promise<Answer> {
  const { secret, ...params } = options
  return requestAnswer(deep ? '/api/v1/ask/analyze' : '/api/v1/ask', dataset,
    { dataset, question, context, mode: model ? 'auto' : 'local', automatic: true, ...params }, signal, secret)
}

export async function explore(plan: Exploration, signal: AbortSignal, metrics?: string[]): Promise<Answer> {
  return requestAnswer('/api/v1/ask/explore', plan.dataset, { ...plan, metrics }, signal)
}

async function requestAnswer(url: string, dataset: Dataset, body: object, signal: AbortSignal, secret?: string): Promise<Answer> {
  const response = await fetch(url, {
    method: 'POST', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', ...(secret ? { Authorization: 'Bearer ' + secret } : {}) },
    body: JSON.stringify(body),
  })
  if (response.status === 503) throw new Error('database')
  if (response.status === 401 || response.status === 403) throw new Error('access')
  if (!response.ok) throw new Error()
  const data = await response.json()
  const result = data?.result
  if (data?.relation?.plan?.measure && data.tables?.length) return data
  if (!data?.clarification && (!result?.plan?.metric || (url.endsWith('/explore') && result.plan.dataset !== dataset) || !Array.isArray(result.rows) ||
      !Array.isArray(result.trace) || !Array.isArray(data.insights))) throw new Error()
  return data
}

export function format(value: number | null, unit = '') {
  if (value == null) return '—'
  const digits = unit === '元' || unit === '%' || !Number.isInteger(value) ? 2 : 0
  return value.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + unit
}

export function delta(value: number | null, metric: Metric, unit?: string) {
  if (value == null) return '—'
  return (value > 0 ? '+' : '') + value.toFixed(2) + (metric === 'margin' || unit === '%' ? ' 个百分点' : '%')
}

export function table(catalog: Catalog, group: Group, rows: Row[], plan: Plan) {
  const keys = Object.keys(catalog.metrics) as Metric[]
  const metrics = [plan.metric, ...keys.filter(key => key !== plan.metric)]
  const share = group !== 'total' && rows.some(row => row.share != null)
  const compare = plan.compare !== 'none'
  const change = plan.compare === 'yoy' ? '同比' : '环比'
  const headings = [
    catalog.groups[group],
    ...metrics.map(key => catalog.metrics[key][0] + '（' + catalog.metrics[key][1] + '）'),
    ...(share ? ['占比（%）'] : []),
    ...(compare ? ['对比期' + catalog.metrics[plan.metric][0], change + (catalog.metrics[plan.metric][1] === '%' ? '（百分点）' : '（%）')] : []),
  ]
  const body = rows.map(row => [
    row.label, ...metrics.map(key => row.stats[key]), ...(share ? [row.share] : []),
    ...(compare ? [row.before, row.change] : []),
  ])
  return { headings, body }
}

export function csv(data: ReturnType<typeof table>) {
  return '\uFEFF' + [data.headings, ...data.body].map(row => row.map(value => {
    const text = String(value ?? '')
    const safe = typeof value === 'string' && /^[=+@-]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}
