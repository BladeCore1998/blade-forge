import { dimensions, mapFilters, measures, type Binding, type Dataset, type Filter, type Row, type Source } from './brief-data'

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
  chart?: 'bar' | 'line'
  binding?: Binding & { sourceId: number; followFilters: boolean }
  stats?: Stats
}
export type Layout = { title: string; byline: string; color: string; blocks: Block[] }
export type Brief = Layout & { stats: Stats }

export const initialLayout: Layout = {
  title: '城市书店经营简报',
  byline: '2026 年上半年  ·  运营分析组',
  color: '#6042a4',
  blocks: [
    { id: 1, kind: 'summary', text: '' },
    { id: 2, kind: 'text', text: '本期{{指标}}{{方式}}为 {{结果}}。按{{维度}}统计，{{最高组}}的{{指标}}最高，达到 {{最高值}}。' },
    { id: 3, kind: 'chart', text: '{{指标}}分布', chart: 'line' },
    { id: 4, kind: 'table', text: '分组明细' },
  ],
}

const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 })
export const format = (value: number) => formatter.format(value)

function aggregate(rows: Row[], { measure, operation }: Binding) {
  if (operation === '计数') return rows.length
  const numbers = rows.map(row => Number(row[measure]))
  if (operation === '最大值') return Math.max(...numbers)
  if (operation === '最小值') return Math.min(...numbers)
  const sum = numbers.reduce((total, n) => total + n, 0)
  if (!Number.isFinite(sum)) throw new Error('汇总超出数值范围，请调整指标或筛选条件。')
  return operation === '合计' ? sum : sum / numbers.length
}


export function summarize(data: Dataset, query: Binding, filters: Filter[] = []) {
  const { dimension, measure, operation } = query
  const group = dimensions(data).find(f => f.key === dimension)
  const indicator = measures(data).find(f => f.key === measure)
  if (dimension && !group) throw new Error('分组维度已失效，请重新选择。')
  if (operation !== '计数' && !indicator) throw new Error('指标已失效，请重新选择。')
  const rules = filters.filter(f => f.values.length).map(f => {
    const field = dimensions(data).find(d => d.key === f.field)
    if (!field) throw new Error('筛选维度已失效，请重新选择。')
    return { field, values: new Set(f.values) }
  })
  const rows = data.rows.filter(row => rules.every(r => r.values.has(String(row[r.field.key]))))
  if (!rows.length) throw new Error('没有符合条件的记录，请重新筛选。')
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const key = group ? String(row[group.key]) : '全部'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(row)
  }
  if (groups.size > 40) throw new Error('分组超过 40 个，请更换分组维度或缩小筛选范围。')
  const series = Array.from(groups, ([name, items]) => ({ name, value: aggregate(items, query), count: items.length }))
  const peak = series.reduce((best, point) => point.value > best.value ? point : best)
  if (query.order !== '原始顺序') series.sort((a, b) => query.order === '从高到低' ? b.value - a.value : a.value - b.value)
  const result = aggregate(rows, query)
  const metric = operation === '计数' ? '记录数' : indicator!.label
  const scope = rules.map(r => r.field.label + ' · ' + Array.from(r.values).join('、')).join(' / ') || '全部数据'
  const variables = {
    范围: scope, 维度: group?.label ?? '全部记录', 指标: metric, 方式: operation === '计数' ? '' : operation, 记录数: String(rows.length),
    组数: String(groups.size), 结果: format(result), 最高组: peak.name, 最高值: format(peak.value),
  }
  return { dimension: variables.维度, metric, operation, scope, result, series, variables }
}
export type Stats = ReturnType<typeof summarize>

export function highlights(stats: Stats) {
  const v = stats.variables
  return [[v.指标 + v.方式, v.结果], [v.维度 + '分组', v.组数], ['最高值 · ' + v.最高组, v.最高值]]
}

export function resolveBlock(block: Block, main: Source, sources: Source[]) {
  if (!block.binding) return
  const target = sources.find(s => s.id === block.binding!.sourceId)
  if (!target) throw new Error('请重新绑定数据集。')
  return summarize(target.data, block.binding, block.binding.followFilters ? mapFilters(main, target) : [])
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

export function tableRows(stats: Stats) {
  const count = stats.operation === '计数'
  const row = (name: string, n: number, value: string) => count ? [name, value] : [name, String(n), value]
  return [
    count ? [stats.dimension, '记录数'] : [stats.dimension, '记录数', stats.metric + ' · ' + stats.operation],
    ...stats.series.map(point => row(point.name, point.count, format(point.value))),
    row('总体', Number(stats.variables.记录数), format(stats.result)),
  ]
}
