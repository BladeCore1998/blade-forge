import { describe, expect, it } from 'vitest'
import { buildBrief, highlights, initialLayout, summarize, tableRows } from './brief'
import { bindingError, examples, makeSource, parseDataset, type Binding } from './brief-data'
import { analysisBinding, changeDimension, changeMeasure, defaultPlans, sameBinding } from './brief-metrics'

const text = '区,店,收入,客流,支出\n南,乙,7,7,2\n北,甲,20,4,3\n南,乙,5,1,7\n南,甲,6,8,5'
const sales = makeSource(1, '门店', text, parseDataset(text))
const cross: Binding = {
  dimension: '区', breakdown: '店', order: '从高到低', measure: '收入', operation: '合计',
  comparisons: [{ measure: '客流', operation: '平均值' }, { measure: '支出', operation: '最大值' }],
}

describe('维度指标方案', () => {
  it('按数据集生成默认方案，销售、交付和自定义数据均可直接分析', () => {
    const [book, delivery] = examples
    const monthly = defaultPlans(book.data)[0]
    expect(monthly.name).toBe('月度经营')
    expect(sameBinding(monthly.binding, analysisBinding(book.data, book.binding))).toBe(true)
    expect(highlights(summarize(book.data, monthly.binding), 'metrics').map(m => m.value)).toEqual(['149,050', '2,507', '24,696'])
    expect(defaultPlans(delivery.data).map(p => p.name)).toContain('团队交付')
    expect(defaultPlans(sales.data)[0].name).toBe('默认概览')
    for (const s of [book, delivery, sales]) {
      for (const plan of defaultPlans(s.data)) expect(bindingError(s.data, plan.binding)).toBe('')
    }
  })

  it('按主指标排列交叉分组，各指标的总体值直接聚合原始记录', () => {
    const stats = summarize(sales.data, cross)
    expect(stats.dimension).toBe('区 × 店')
    expect(stats.variables.指标汇总).toBe('收入合计 38，客流平均值 5，支出最大值 7')
    expect(stats.peakIndex).toBe(0)
    expect(tableRows(stats)).toEqual([
      ['区', '店', '记录数', '收入 · 合计', '客流平均值', '支出最大值'],
      ['北', '甲', '1', '20', '4', '3'],
      ['南', '乙', '2', '12', '4', '7'],
      ['南', '甲', '1', '6', '8', '5'],
      ['总体', '', '4', '38', '5', '7'],
    ])
    const filtered = summarize(sales.data, cross, [{ field: '区', values: ['南'] }])
    expect(tableRows(filtered, true).at(-1)).toEqual(['总体', '', '3', '18', '5.3333', '7', '100%'])
    expect(filtered.related[0].values).toEqual([4, 8])
  })

  it('切换主指标时保留各自的统计方式并重新排序，取消分组时移除细分', () => {
    const next = changeMeasure(cross, '客流')
    expect(next.operation).toBe('平均值')
    expect(next.comparisons?.[0]).toEqual({ measure: '收入', operation: '合计' })
    const stats = summarize(sales.data, next)
    expect(stats.variables.最高组).toBe('南 / 甲')
    expect(stats.related[0].values).toEqual([6, 12, 20])
    expect(stats.canShare).toBe(false)
    expect(sameBinding(changeMeasure(next, '收入'), cross)).toBe(true)
    expect(changeDimension(next, '').breakdown).toBeUndefined()
    expect(changeDimension(next, '店').breakdown).toBeUndefined()
  })

  it('明确选择单指标后不自动补齐，独立表格无摘要时也能展示对比列', () => {
    const only = summarize(sales.data, { ...cross, comparisons: [] }, [], true)
    expect(highlights(only, 'metrics').map(m => m.label)).toEqual(['收入合计'])
    const layout = { ...initialLayout, blocks: [{ ...initialLayout.blocks[3], binding: { ...cross, sourceId: 1, followFilters: true } }] }
    const brief = buildBrief(layout, sales, [sales])
    expect(tableRows(brief.blocks[0].stats!)[0]).toContain('支出最大值')
    expect(tableRows(brief.stats)[0]).not.toContain('支出最大值')
    const count = summarize(sales.data, changeMeasure(cross, ''))
    expect(tableRows(count).at(-1)).toEqual(['总体', '', '4'])
    const strings = parseDataset('组,店\nA,甲\nA,乙')
    expect(defaultPlans(strings)[0].binding).toMatchObject({ operation: '计数', comparisons: [] })
  })

  it('分组值含分隔符时保留不同组合，重复维度和重复指标不能应用', () => {
    const data = parseDataset('区,店,收入\nA / B,C,3\nA,B / C,1')
    const stats = summarize(data, { ...cross, comparisons: [] })
    expect(stats.groupValues).toEqual([['A / B', 'C'], ['A', 'B / C']])
    expect(() => summarize(sales.data, { ...cross, breakdown: '区' })).toThrow(/细分维度/)
    expect(() => summarize(sales.data, { ...cross, comparisons: [{ measure: '收入', operation: '平均值' }] })).toThrow(/重复/)
  })

  it('改别名后保留方案并显示新名称，隐藏字段后清除失效方案和对比列', () => {
    const old = { ...sales, plans: [{ name: '双维度', binding: cross }], binding: cross }
    const data = parseDataset(text)
    data.fields[3].label = '人次'
    const renamed = makeSource(1, '门店', text, data, old)
    expect(summarize(data, renamed.plans[0].binding).related[0].label).toBe('人次平均值')
    data.fields[3].role = 'hidden'
    const hidden = makeSource(1, '门店', text, data, renamed)
    expect(hidden.plans).toEqual([])
    expect(hidden.binding.comparisons?.map(m => m.measure)).toEqual(['支出'])
  })
})
