export type Row = Record<string, string | number>
export type Field = { key: string; label: string; role: 'dimension' | 'measure' | 'hidden'; code: string }
export type Dataset = { rows: Row[]; fields: Field[] }
export type Filter = { field: string; values: string[] }
export type Scheme = { name: string; filters: Filter[] }
export const reports = { orders: '订单汇总', categories: '品类销售' }
export type Report = keyof typeof reports
export type SqlResult = { report: Report; sql: string; text: string }

// 只按预设标识获取示例数据，字段配置、筛选参数和用户内容不进入请求。
export async function fetchReport(report: Report): Promise<SqlResult> {
  const response = await fetch('/api/v1/brief/sql/' + report, {
    cache: 'no-store', signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error('SQL 服务不可用')
  const result = await response.json()
  if (result?.report !== report || typeof result.sql !== 'string' || !Array.isArray(result.rows)) {
    throw new Error('SQL 返回格式异常')
  }
  return { report, sql: result.sql, text: JSON.stringify(result.rows) }
}

export const operations = ['合计', '平均值', '最大值', '最小值', '计数'] as const
export type Metric = {
  measure: string
  operation: typeof operations[number]
}
export type Binding = Metric & {
  dimension: string
  breakdown?: string
  // 未指定时沿用摘要自动选取，显式空数组表示只分析主指标。
  comparisons?: Metric[]
  order: '原始顺序' | '从高到低' | '从低到高'
}
export type MetricPlan = { name: string; binding: Binding }
export type Source = {
  id: number
  name: string
  text: string
  example?: boolean
  sql?: Pick<SqlResult, 'report' | 'sql'>
  data: Dataset
  binding: Binding
  filters: Filter[]
  schemes: Scheme[]
  plans: MetricPlan[]
}

export const sourceLabel = (source: Source) => source.sql ? 'SQLite' : source.example ? '示例' : '自定义'

export const dimensions = (data: Dataset) => data.fields.filter(f => f.role === 'dimension')
export const measures = (data: Dataset) => data.fields.filter(f => f.role === 'measure')
export const distinct = (data: Dataset, key: string) => Array.from(new Set(data.rows.map(row => String(row[key]))))

// 处理带双引号的 CSV、制表符分隔的剪贴板内容以及引号内的换行。
function parseGrid(source: string) {
  const separator = source.split('\n', 1)[0].includes('\t') ? '\t' : ','
  const grid: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  let closed = false
  for (let i = 0; i <= source.length; i++) {
    const c = source[i] ?? '\n'
    if (quoted) {
      if (c !== '"') value += c
      else if (source[i + 1] === '"') { value += '"'; i++ }
      else { quoted = false; closed = true }
    } else if (c === separator || c === '\n') {
      row.push(value.trim())
      value = ''
      closed = false
      if (c === '\n') {
        if (row.length > 1 || row[0]) grid.push(row)
        row = []
      }
    } else if (closed && !c.trim()) continue
    else if (closed || (c === '"' && value)) throw new Error('请检查表格第 ' + (grid.length + 1) + ' 行的引号。')
    else if (c === '"') quoted = true
    else value += c
  }
  if (quoted) throw new Error('表格存在未闭合的双引号。')
  const [header, ...rows] = grid
  if (!header || !rows.length) throw new Error('请粘贴含表头和数据行的 CSV、表格，或 JSON 对象数组。')
  if (new Set(header).size !== header.length) throw new Error('表头中有重复字段。')
  rows.forEach((r, i) => {
    if (r.length !== header.length) throw new Error('表格第 ' + (i + 2) + ' 行的列数与表头不同。')
  })
  const numeric = header.map((_, i) => rows.every(r => /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(r[i]) &&
    (r[i].includes('.') || Number.isSafeInteger(Number(r[i])))))
  return rows.map(r => Object.fromEntries(header.map((key, i) => [key, numeric[i] ? Number(r[i]) : r[i]])))
}

export function parseDataset(source: string): Dataset {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  let rows
  if (text.trimStart().startsWith('[') || text.trimStart().startsWith('{')) {
    try { rows = JSON.parse(text) }
    catch { throw new Error('请检查 JSON 数组格式，字段名和文本需使用双引号。') }
  } else rows = parseGrid(text)
  if (!Array.isArray(rows) || !rows.length || rows.length > 10000) {
    throw new Error('请输入包含 1 至 10,000 条记录的数据集。')
  }
  const keys = Object.keys(rows[0] ?? {})
  if (!keys.length || keys.some(key => !key.trim())) throw new Error('字段名不能为空。')
  rows.forEach((row, i) => {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
      Object.keys(row).length !== keys.length || keys.some(key => !Object.hasOwn(row, key))) {
      throw new Error('第 ' + (i + 1) + ' 条记录应为对象，字段需与首条记录一致。')
    }
    for (const key of keys) {
      const value = row[key]
      if (typeof value !== typeof rows[0][key] ||
        !(typeof value === 'string' ? value.trim() : Number.isFinite(value))) {
        throw new Error('第 ' + (i + 1) + ' 条的「' + key + '」应为非空文本或有限数字，同列类型须一致。')
      }
    }
  })
  const allNumbers = keys.every(key => typeof rows[0][key] === 'number')
  return { rows, fields: keys.map((key, index) => ({
    key, label: key.trim(), code: key.trim(),
    role: typeof rows[0][key] === 'string' || (index === 0 && allNumbers && keys.length > 1) ? 'dimension' : 'measure',
  })) }
}

export function checkFields(data: Dataset) {
  const labels = new Set<string>()
  const codes = new Set<string>()
  for (const field of data.fields) {
    if (field.role === 'hidden') continue
    if (!field.label.trim() || labels.has(field.label.trim())) return '可用字段的别名不能为空或重复。'
    labels.add(field.label.trim())
    if (field.role === 'measure' && typeof data.rows[0][field.key] !== 'number') return '仅数值字段可设为指标。'
    if (field.role === 'dimension') {
      if (!field.code.trim() || codes.has(field.code.trim())) return '同一数据集内的维度编码不能为空或重复。'
      codes.add(field.code.trim())
    }
  }
  return labels.size ? '' : '请至少启用一个字段。'
}

export function bindDataset(data: Dataset, previous?: Binding): Binding {
  const groups = dimensions(data)
  const metrics = measures(data)
  const dimension = previous && (!previous.dimension || groups.some(f => f.key === previous.dimension)) ? previous.dimension : groups[0]?.key ?? ''
  const measure = previous && metrics.some(f => f.key === previous.measure) ? previous.measure : metrics[0]?.key ?? ''
  return {
    dimension, measure,
    breakdown: dimension && previous?.breakdown !== dimension && groups.some(f => f.key === previous?.breakdown)
      ? previous?.breakdown : undefined,
    comparisons: previous?.comparisons?.filter(m => m.measure !== measure && metrics.some(f => f.key === m.measure)),
    operation: measure ? previous?.operation ?? '合计' : '计数',
    order: previous?.order ?? '原始顺序',
  }
}

export function defaultBinding(data: Dataset): Binding {
  const binding = bindDataset(data)
  // 新导入的第一列常是唯一编号，优先选用可直接预览的分组。
  binding.dimension = dimensions(data).find(f => distinct(data, f.key).length <= 40)?.key ?? ''
  return binding
}

export function bindingError(data: Dataset, binding: Binding) {
  const { dimension, breakdown, measure, operation, comparisons = [] } = binding
  const groups = dimensions(data)
  const metrics = measures(data)
  if (dimension && !groups.some(f => f.key === dimension)) return '分组维度已失效，请重新选择。'
  if (breakdown && (!dimension || dimension === breakdown || !groups.some(f => f.key === breakdown))) {
    return '细分维度已失效，请重新选择。'
  }
  if (operation !== '计数' && !metrics.some(f => f.key === measure)) return '指标已失效，请重新选择。'
  if (operation === '计数' && comparisons.length) return '按记录计数时无需选择对比指标。'
  const selected = new Set([measure])
  for (const item of comparisons) {
    if (selected.has(item.measure) || item.operation === '计数' || !metrics.some(f => f.key === item.measure)) {
      return '对比指标已失效或重复，请重新配置指标。'
    }
    selected.add(item.measure)
  }
  if (comparisons.length > 2) return '最多可选择两个对比指标。'
  return ''
}

export function makeSource(id: number, name: string, text: string, data: Dataset, previous?: Source): Source {
  const groups = dimensions(data)
  const binding = previous ? bindDataset(data, previous.binding) : defaultBinding(data)
  const valid = (filters: Filter[]) => filters.every(filter => {
    if (!groups.some(f => f.key === filter.field)) return false
    const options = new Set(distinct(data, filter.field))
    return filter.values.every(v => options.has(v))
  })
  const first = groups[1] ?? groups[0]
  return {
    id, name, text, data, binding,
    filters: previous && valid(previous.filters) ? previous.filters : first ? [{ field: first.key, values: [] }] : [],
    schemes: previous?.schemes.filter(scheme => valid(scheme.filters)) ?? [],
    plans: previous?.plans.filter(plan => !bindingError(data, plan.binding)) ?? [],
  }
}

export function mapFilters(source: Source, target: Source) {
  return source.filters.flatMap(filter => {
    const code = dimensions(source.data).find(f => f.key === filter.field)?.code
    const match = dimensions(target.data).find(f => f.code === code)
    return match ? [{ field: match.key, values: filter.values }] : []
  })
}

const sales = [
  [12480, 8250], [10540, 7670], [14850, 10650],
  [13760, 9350], [16900, 11800], [19380, 13420],
].flatMap((totals, month) => totals.flatMap((total, channel) => {
  const amounts = [0.34, 0.27, 0.22].map(ratio => Math.round(total * ratio))
  amounts.push(total - amounts.reduce((a, b) => a + b))
  return amounts.map((销售额, i) => ({
    月份: month + 1 + ' 月', 渠道: channel ? '线上' : '门店', 区域: ['华东', '华南', '华北', '西南'][i],
    品类: ['文学', '社科', '少儿', '科技'][(i + channel + month) % 4],
    销售额, 订单量: Math.round(销售额 / (channel ? 72 : 53)), 访客数: Math.round(销售额 / (5 + i)),
  }))
}))
const delivery = ['平台研发', '质量保障', '产品设计'].flatMap((团队, i) =>
  [1, 2, 3, 4, 5, 6].map(n => ({
    月份: n + ' 月', 团队, 优先级: ['高', '中', '低'][(n + i) % 3],
    交付数: n * (i + 2) + 6, 工时: n * 12 + i * 17 + 48,
  })))

export const examples = [sales, delivery].map((rows, id) => {
  const text = JSON.stringify(rows, null, 2)
  return { ...makeSource(id, id ? '研发交付记录' : '书店销售明细', text, parseDataset(text)), example: true }
})
examples[0].schemes = [
  { name: '一季度', filters: [{ field: '月份', values: ['1 月', '2 月', '3 月'] }] },
  { name: '线上渠道', filters: [{ field: '渠道', values: ['线上'] }] },
]
