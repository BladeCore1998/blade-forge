import type { Catalog, Dimension, Group, Metric } from './ask-data'

export function questionSets(catalog: Catalog) {
  const { region, category } = catalog.groups
  const repeat = (items: string[]) => Array.from({length: 5}, (_, i) => items[i % items.length])
  const areas = repeat(catalog.dimensions.region)
  const channels = repeat(catalog.dimensions.channel)
  const products = repeat(catalog.dimensions.category)
  const sales = catalog.metrics.sales[0]
  const units = catalog.metrics.units[0]
  const scenes: Record<string, string[]> = {
    outdoor: ['商品排名', '11 月销售额为什么环比增长？', '双十一天猫冲锋衣销售额是多少？'],
    coffee: ['饮品排名', '7 月冷萃营业额为什么环比变化？', '7月至8月湖畔店果茶卖了多少杯？'],
    cinema: ['票房排名', '10 月喜剧票房环比变化原因？', '2 月动画票房是多少？'],
    books: ['图书排名', '11 月直播间销售额为何环比变化？', '9 月少儿图书各渠道售出多少册？'],
    bakery: ['烘焙排名', '11 月预约营业额为什么环比变化？', '今年各门店的件均价排名如何？'],
  }
  const scene = scenes[catalog.dataset] ?? [category + '排名', '今年' + sales + '同比为何变化？', '今年各' + region + sales + '是多少？']
  const topics = [
    { label: '趋势分析', questions: [
      '今年各月' + sales + '同比如何？', '近 14 天的订单量走势如何？',
      areas[1] + '今年每月的客单价是多少？', '本月' + products[0] + '每日' + units + '趋势如何？',
    ] },
    { label: scene[0], questions: [
      '今年' + (catalog.dataset === 'cinema' ? sales : units) + '前 3 的' + category + '有哪些？',
      '第三季度哪个' + category + '的毛利率最高？', '上半年各' + category + sales + '排名如何？',
      '今年各' + region + '订单量排名如何？',
    ] },
    { label: '渠道占比', questions: [
      '近 30 天各渠道订单占比是多少？', areas[0] + '各渠道' + sales + '占比如何？',
      '今年各渠道的' + units + '占比是多少？', products[2] + '上半年各渠道毛利额占比如何？',
    ] },
    { label: '变化分析', questions: [
      scene[1], '今年订单量同比变化的主要原因？', '第四季度' + areas[2] + sales + '为何变化？',
      '上月' + channels[1] + '毛利额环比变化原因？',
    ] },
    { label: '经营概览', questions: [
      scene[2], '今年' + areas[3] + channels[0] + '的' + sales + '合计是多少？',
      '去年' + products[3] + '的客单价是多少？', '近 7 天' + products[1] + '的订单量有多少？',
    ] },
    { label: '横向对比', questions: [
      areas[0] + '和' + areas[1] + '今年的' + sales + '各是多少？',
      channels[0] + '和' + channels[1] + '上月客单价各是多少？',
      '今年' + products[0] + '和' + products[2] + '的毛利率分别是多少？',
      '今年各' + region + sales + '同比增速排名如何？',
    ] },
  ]
  const calculated = Object.entries(catalog.metrics)
    .filter(([key]) => !['sales', 'orders', 'units', 'profit', 'margin', 'average'].includes(key))
    .flatMap(([key, [name]]) => [
      '今年各' + region + '的' + name + '排名如何？',
      '请对今年' + (catalog.aliases?.[key]?.[0] ?? name) + '同比做深度分析',
    ])
  if (calculated.length) topics.push({ label: '计算指标', questions: calculated })
  return topics
}

export type QuestionParts = {
  period: string
  metric: Metric
  extras?: Metric[]
  group: Group
  compare: string
  filters: Partial<Record<Dimension, string>>
}

export function buildQuestion(catalog: Catalog, parts: QuestionParts) {
  const { period, metric, group, compare, filters } = parts
  const selected = (['region', 'channel', 'category'] as const)
    .filter(key => key !== group).map(key => filters[key]).filter(Boolean).join('')
  const measure = [metric, ...(parts.extras ?? [])].map(k => catalog.metrics[k][0]).join('、')
  const how = group === 'total' ? measure + '合计' :
    group === 'month' ? '每月的' + measure : group === 'day' ? '每天的' + measure :
    '各' + catalog.groups[group] + '的' + measure + '排名'
  return period + selected + how + (compare ? '，' + compare + '变化如何？' : group === 'total' ? '是多少？' : '如何？')
}
