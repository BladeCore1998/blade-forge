import { defaultBinding, dimensions, measures, type Binding, type Dataset, type Metric, type MetricPlan } from './brief-data'

export function comparisonMetrics(data: Dataset, binding: Binding): Metric[] {
  if (binding.operation === '计数') return []
  return binding.comparisons ?? measures(data).filter(f => f.key !== binding.measure).slice(0, 2)
    .map(f => ({ measure: f.key, operation: binding.operation }))
}

export function analysisBinding(data: Dataset, binding: Binding): Binding {
  return { ...binding, comparisons: comparisonMetrics(data, binding) }
}

export function changeDimension<T extends Binding>(binding: T, dimension: string): T {
  return { ...binding, dimension, breakdown: dimension && dimension !== binding.breakdown ? binding.breakdown : undefined }
}

// 主指标与已选对比指标互换时，各自的统计方式随指标移动。
export function changeMeasure<T extends Binding>(binding: T, measure: string): T {
  if (!measure) return { ...binding, operation: '计数', comparisons: binding.comparisons ? [] : undefined }
  const selected = binding.comparisons?.find(m => m.measure === measure)
  return {
    ...binding, measure,
    operation: selected?.operation ?? (binding.operation === '计数' ? '合计' : binding.operation),
    comparisons: binding.comparisons?.map(m => m === selected ? { measure: binding.measure, operation: binding.operation } : m),
  }
}

export function sameBinding(a: Binding, b: Binding) {
  return a.dimension === b.dimension && a.breakdown === b.breakdown && a.order === b.order &&
    a.operation === b.operation && (a.operation === '计数' || a.measure === b.measure) &&
    a.comparisons?.length === b.comparisons?.length &&
    (a.comparisons ?? []).every((m, i) => m.measure === b.comparisons?.[i].measure && m.operation === b.comparisons[i].operation)
}

export function defaultPlans(data: Dataset): MetricPlan[] {
  const base = analysisBinding(data, defaultBinding(data))
  const groups = dimensions(data)
  const metrics = measures(data)
  const sales = metrics.find(f => f.key === '销售额')
  const delivery = metrics.find(f => f.key === '交付数')
  const primary = sales ?? delivery
  const field = (code: string) => groups.find(f => f.code === code)?.key
  const plans: MetricPlan[] = []
  function add(name: string, binding: Binding) {
    if (!plans.some(p => sameBinding(p.binding, binding))) plans.push({ name, binding })
  }
  const month = field('月份')
  if (primary && month && base.dimension === month && base.measure === primary.key) {
    add(sales ? '月度经营' : '月度交付', base)
  } else add('默认概览', base)
  const ranked: Binding = { ...base, order: '从高到低' }
  for (const [code, name] of [['渠道', '渠道对比'], ['区域', '区域排行'], ['品类', '品类分析'], ['团队', delivery ? '团队交付' : '团队对比']]) {
    const dimension = field(code)
    if (dimension) add(name, { ...ranked, dimension })
  }
  const region = field('区域')
  const channel = field('渠道')
  if (region && channel) add('区域 × 渠道', { ...ranked, dimension: region, breakdown: channel })
  if (base.dimension) add('分组排行', ranked)
  return plans
}
