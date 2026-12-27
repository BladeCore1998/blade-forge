import { checkFields, fetchReport, makeSource, parseDataset, reports, type Source, type SqlResult } from './brief-data'
import { buildBrief, initialLayout, type Block, type Layout } from './brief'

export const presets = {
  overview: { name: '经营概览', description: '多指标摘要、趋势与明细', color: initialLayout.color },
  ranking: { name: '分组对比', description: '降序条形图与分组占比', color: '#087568' },
  digest: { name: '精简快报', description: '聚焦关键数据和结论', color: '#265eb7' },
  linked: { name: '书店经营联报', description: 'SQL · 订单汇总与品类销售', color: '#6546c9' },
}
export type Preset = keyof typeof presets

export function applyPreset(id: Exclude<Preset, 'linked'>, current: Layout, source: Source) {
  const { color } = presets[id]
  const [summary, text, chart, table] = initialLayout.blocks
  const blocks: Block[] = id === 'ranking' ? [
    { ...summary, summary: 'overview' },
    { ...chart, chart: 'horizontal', text: '各{{维度}}{{指标}}对比' },
    { ...table, share: true },
  ] : id === 'digest' ? [
    summary, text, { ...chart, chart: 'bar', text: '{{维度}} · {{指标}}{{方式}}' },
  ] : initialLayout.blocks
  const template: Layout = {
    ...current, blocks, color, cover: id === 'ranking' ? 'wave' : id === 'digest' ? 'plain' : 'city',
  }
  const binding = { ...source.binding, order: id === 'ranking' ? '从高到低' as const : '原始顺序' as const }
  return { template, source: { ...source, binding } }
}

function fromQuery(result: SqlResult, sources: Source[], id: number) {
  const { report, text, sql } = result
  const data = parseDataset(text)
  const fields = report === 'orders' ? ['月份', '渠道', '区域', '销售额', '订单量', '销量']
    : ['品类', '月份', '渠道', '区域', '销售额', '销量']
  if (checkFields(data) || fields.some(key => !data.fields.some(f =>
    f.key === key && f.role === (['销售额', '订单量', '销量'].includes(key) ? 'measure' : 'dimension')))) {
    throw new Error('查询结果缺少所需字段')
  }
  // 只引用本次查询的结果，保留用户同名数据集及其字段配置。
  const base = '联报 · ' + reports[report]
  let name = base
  for (let i = 2; sources.some(s => s.name === name); i++) name = base + ' ' + i
  const source = makeSource(id, name, text, data)
  source.sql = { report, sql }
  source.binding.dimension = report === 'orders' ? '月份' : '品类'
  source.binding.measure = '销售额'
  source.filters = [{ field: '渠道', values: [] }]
  return source
}

// 两份查询均通过校验和试排后，才由调用方一次性应用。
export async function loadLinkedBrief(sources: Source[]) {
  const [orders, categories] = await Promise.all([fetchReport('orders'), fetchReport('categories')])
  const id = Math.max(...sources.map(s => s.id)) + 1
  const primary = fromQuery(orders, sources, id)
  const secondary = fromQuery(categories, sources, id + 1)
  const binding = { ...secondary.binding, order: '从高到低' as const, sourceId: secondary.id, followFilters: true }
  const [summary, text, chart, table] = initialLayout.blocks
  const template: Layout = {
    ...initialLayout, title: '书店经营联报', byline: '2026 年一季度  ·  已付订单',
    blocks: [
      summary, text,
      { ...chart, text: '{{维度}} · {{指标}}{{方式}}' },
      { id: 5, kind: 'chart', chart: 'horizontal', text: '品类销售排行', binding },
      { ...table, text: '{{维度}}明细', share: true },
    ],
  }
  const next = [...sources, primary, secondary]
  const brief = buildBrief(template, primary, next)
  const categoryStats = brief.blocks.find(b => b.binding)?.stats
  if (!categoryStats || Math.abs(brief.stats.result - categoryStats.result) > 0.001) {
    throw new Error('订单与品类销售额不一致')
  }
  return { template, source: primary, sources: next }
}
