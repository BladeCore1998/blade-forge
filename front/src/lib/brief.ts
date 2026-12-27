import { bindingError, dimensions, mapFilters, measures, type Binding, type Dataset, type Filter, type Metric, type Row, type Source } from './brief-data'
import { comparisonMetrics } from './brief-metrics'

export const kinds = { heading: '小标题', text: '正文', image: '图片', summary: '摘要', chart: '图表', table: '表格' }
export type Block = {
  id: number
  kind: keyof typeof kinds
  text: string
  half?: boolean
  align?: 'left' | 'center' | 'right'
  size?: 'small' | 'normal' | 'large'
  bold?: boolean
  image?: string
  chart?: 'bar' | 'line' | 'horizontal'
  summary?: 'metrics' | 'overview'
  share?: boolean
  binding?: Binding & { sourceId: number; followFilters: boolean }
  stats?: Stats
}
export type Layout = { title: string; byline: string; color: string; cover?: 'city' | 'wave' | 'plain'; blocks: Block[] }
export type Brief = Layout & { stats: Stats }

export const initialLayout: Layout = {
  title: '城市书店经营简报',
  byline: '2026 年上半年  ·  运营分析组',
  color: '#6546c9',
  cover: 'city',
  blocks: [
    { id: 1, kind: 'summary', text: '', summary: 'metrics' },
    { id: 2, kind: 'text', text: '本期{{指标}}{{方式}}为 {{结果}}。{{分组分析}}' },
    { id: 3, kind: 'chart', text: '{{指标}}分布', chart: 'line' },
    { id: 4, kind: 'table', text: '分组明细' },
  ],
}

const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 })
export const format = (value: number) => formatter.format(value)

function aggregate(rows: Row[], { measure, operation }: Metric) {
  if (operation === '计数') return rows.length
  const numbers = rows.map(row => Number(row[measure]))
  if (operation === '最大值') return Math.max(...numbers)
  if (operation === '最小值') return Math.min(...numbers)
  const sum = numbers.reduce((total, n) => total + n, 0)
  if (!Number.isFinite(sum)) throw new Error('汇总超出数值范围，请调整指标或筛选条件。')
  return operation === '合计' ? sum : sum / numbers.length
}

function filtered(data: Dataset, filters: Filter[]) {
  const rules = filters.filter(f => f.values.length).map(f => {
    const field = dimensions(data).find(d => d.key === f.field)
    if (!field) throw new Error('筛选维度已失效，请重新选择。')
    return { field, values: new Set(f.values) }
  })
  const rows = data.rows.filter(row => rules.every(r => r.values.has(String(row[r.field.key]))))
  if (!rows.length) throw new Error('没有符合条件的记录，请重新筛选。')
  const scope = rules.map(r => r.field.label + ' · ' + Array.from(r.values).join('、')).join(' / ') || '全部数据'
  return { rows, scope }
}

export function summarize(data: Dataset, query: Binding, filters: Filter[] = [], compare = false) {
  const error = bindingError(data, query)
  if (error) throw new Error(error)
  const { dimension, breakdown, measure, operation } = query
  const groupFields = [dimension, breakdown].filter(Boolean).map(key => dimensions(data).find(f => f.key === key)!)
  const groupNames = groupFields.map(f => f.label)
  const grouping = groupNames.join(' × ') || '全部记录'
  const indicator = measures(data).find(f => f.key === measure)
  const { rows, scope } = filtered(data, filters)
  const groups = new Map<string, { parts: string[]; items: Row[] }>()
  for (const row of rows) {
    const parts = groupFields.length ? groupFields.map(f => String(row[f.key])) : ['全部']
    // 交叉分组按值元组匹配，字段值中含有分隔符时也不会误合并。
    const key = breakdown ? JSON.stringify(parts) : parts[0]
    if (!groups.has(key)) groups.set(key, { parts, items: [] })
    if (groups.size > 40) throw new Error('分组超过 40 个，请更换分组维度或缩小筛选范围。')
    groups.get(key)!.items.push(row)
  }
  const ordered = Array.from(groups.values(), ({ parts, items }) => ({
    parts, items, name: parts.join(' / '), value: aggregate(items, query),
  }))
  const peak = ordered.reduce((best, point) => point.value > best.value ? point : best)
  const trough = ordered.reduce((best, point) => point.value < best.value ? point : best)
  if (query.order !== '原始顺序') ordered.sort((a, b) => query.order === '从高到低' ? b.value - a.value : a.value - b.value)
  const series = ordered.map(({ name, items, value }) => ({ name, value, count: items.length }))
  const result = aggregate(rows, query)
  // 同一批记录、同一分组顺序。总体平均值始终以原始记录为分母。
  const explicit = query.comparisons !== undefined
  const related = compare || explicit ? comparisonMetrics(data, query).map(binding => {
    const f = measures(data).find(f => f.key === binding.measure)!
    return {
      label: f.label + binding.operation, result: aggregate(rows, binding),
      values: ordered.map(g => aggregate(g.items, binding)),
    }
  }) : []
  const canShare = (operation === '合计' || operation === '计数') && result > 0 && series.every(p => p.value >= 0)
  const metric = operation === '计数' ? '记录数' : indicator!.label
  const method = operation === '计数' ? '' : operation
  const metricList = [{ label: metric + method, result }, ...related]
  const analysis = series.length > 1
    ? '按' + grouping + '统计，' + peak.name + '的' + metric + (operation === '合计' ? '' : method) + '最高，达到 ' + format(peak.value) +
      (canShare ? '，占比 ' + percentage(peak.value, result) : '') + '。'
    : operation === '计数' ? '' : '共统计 ' + rows.length + ' 条记录。'
  const variables = {
    范围: scope, 维度: grouping, 指标: metric, 方式: method, 记录数: String(rows.length),
    指标汇总: metricList.map(item => item.label + ' ' + format(item.result)).join('，'),
    组数: String(groups.size), 结果: format(result), 最高组: peak.name, 最高值: format(peak.value),
    最低组: trough.name, 最低值: format(trough.value),
    最高占比: canShare ? percentage(peak.value, result) : '不适用',
    分组分析: analysis,
  }
  return { dimension: grouping, metric, operation, scope, result, series, variables, related, canShare,
    explicit, groupNames, groupValues: ordered.map(g => g.parts), peakIndex: ordered.indexOf(peak) }
}
export type Stats = ReturnType<typeof summarize>

function percentage(value: number, total: number) {
  return (value / total * 100).toFixed(1) + '%'
}

export function highlights(stats: Stats, mode?: Block['summary']) {
  const v = stats.variables
  const items = [{ label: v.指标 + v.方式, value: v.结果, values: stats.series.map(p => p.value) }]
  if (mode === 'metrics' && (stats.explicit || stats.related.length)) {
    return items.concat(stats.related.map(m => ({ ...m, value: format(m.result) })))
  }
  if (stats.series.length === 1) {
    if (stats.operation !== '计数') items.push({ label: '记录数', value: v.记录数, values: [] })
    return items
  }
  return items.concat([
    { label: v.维度 + '分组', value: v.组数, values: [] },
    { label: '最高值 · ' + v.最高组, value: v.最高值, values: [] },
  ])
}

export function resolveBlock(block: Block, main: Source, sources: Source[]) {
  if (!block.binding) return
  const target = sources.find(s => s.id === block.binding!.sourceId)
  if (!target) throw new Error('请重新绑定数据集。')
  return summarize(target.data, block.binding, block.binding.followFilters ? mapFilters(main, target) : [],
    block.kind === 'summary' && block.summary === 'metrics')
}

export function buildBrief(layout: Layout, main: Source, sources: Source[]) {
  const compare = layout.blocks.some(b => !b.binding && b.kind === 'summary' && b.summary === 'metrics')
  const stats = summarize(main.data, main.binding, main.filters, compare)
  return renderBrief(layout, stats, block => resolveBlock(block, main, sources))
}

export function batchGroups(source: Source, field: string) {
  if (!dimensions(source.data).some(f => f.key === field)) throw new Error('请选择拆分维度。')
  const { rows } = filtered(source.data, source.filters)
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = String(row[field])
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return Array.from(counts, ([name, count]) => ({ name, count }))
}

export function buildBatch(layout: Layout, main: Source, sources: Source[], field: string, selected: string[]) {
  const groups = batchGroups(main, field).filter(g => selected.includes(g.name))
  if (!groups.length || groups.length > 40 || groups.length !== selected.length) throw new Error('请选择 1 至 40 个有效分组。')
  return groups.map(({ name }) => {
    const filters = [...main.filters.filter(f => f.field !== field), { field, values: [name] }]
    try {
      const draft = buildBrief(layout, { ...main, filters }, sources)
      const error = validateBrief(draft)
      if (error) throw new Error(error)
      // 名称来自数据，须在变量替换完成后再添加，避免对名称内的花括号二次求值。
      return { ...draft, title: draft.title + ' · ' + name }
    } catch (error) {
      throw new Error('「' + name + '」生成失败。' + (error as Error).message)
    }
  })
}

export function renderBrief(layout: Layout, stats: Stats, lookup?: (block: Block) => Stats | undefined): Brief {
  const resolve = (source: string, values = stats.variables) => {
    const parts = source.split(/(\{\{[^{}]*\}\})/g)
    return parts.map((part, index) => {
      if (index % 2) {
        const key = part.slice(2, -2).trim()
        if (!Object.hasOwn(values, key)) throw new Error('未知变量「' + key + '」，请从变量列表中插入。')
        return values[key as keyof Stats['variables']]
      }
      if (part.includes('{{') || part.includes('}}')) throw new Error('变量括号不完整，请检查双花括号。')
      return part
    }).join('')
  }
  const blocks = layout.blocks.map((block, i) => {
    try {
      const local = lookup?.(block)
      return { ...block, text: resolve(block.text, local?.variables), stats: local }
    } catch (error) {
      throw new Error('第 ' + (i + 1) + ' 个组件 · ' + (error as Error).message)
    }
  })
  return { ...layout, title: resolve(layout.title), byline: resolve(layout.byline), blocks, stats }
}

export function validateBrief(brief: Brief) {
  if (!brief.title.trim()) return '请填写简报标题。'
  if (!brief.blocks.length) return '请添加至少一个组件。'
  for (const [i, block] of brief.blocks.entries()) {
    if (block.kind === 'image' && !block.image) return '请为第 ' + (i + 1) + ' 个组件选择图片。'
    if ((block.kind === 'text' || block.kind === 'heading') && !block.text.trim()) return '第 ' + (i + 1) + ' 个组件内容为空。'
  }
  return ''
}

export function tableRows(stats: Stats, withShare = false) {
  const count = stats.operation === '计数'
  const labels = stats.groupNames.length ? stats.groupNames : [stats.dimension]
  const metrics = stats.explicit ? stats.related : []
  const recordCount = (value: string) => count ? [] : [value]
  const rows = [
    [...labels, ...recordCount('记录数'), count ? '记录数' : stats.metric + ' · ' + stats.operation, ...metrics.map(m => m.label)],
    ...stats.series.map((point, i) => [...stats.groupValues[i], ...recordCount(String(point.count)),
      format(point.value), ...metrics.map(m => format(m.values[i]))]),
    [...labels.map((_, i) => i ? '' : '总体'), ...recordCount(stats.variables.记录数),
      format(stats.result), ...metrics.map(m => format(m.result))],
  ]
  if (withShare && stats.canShare) {
    rows[0].push('占比')
    stats.series.forEach((p, i) => rows[i + 1].push(percentage(p.value, stats.result)))
    rows.at(-1)!.push('100%')
  }
  return rows
}
