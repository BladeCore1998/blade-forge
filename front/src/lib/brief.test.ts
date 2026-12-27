import { describe, expect, it } from 'vitest'
import { initialLayout, renderBrief, resolveBlock, summarize, tableRows, validateBrief } from './brief'
import { bindDataset, checkFields, makeSource, parseDataset } from './brief-data'

const data = parseDataset(JSON.stringify([
  { 区域: '南', 类型: '甲', 收入: 20 },
  { 区域: '北', 类型: '乙', 收入: -10 },
  { 区域: '南', 类型: '乙', 收入: 50 },
]))
const query = bindDataset(data)

describe('通用简报', () => {
  it('读取带引号的 CSV 和剪贴板表格，保留编号前导零', () => {
    const csv = parseDataset('编号,省市,数量\r\n001,"甲,乙",12.5\r\n002,"丙""丁",-5')
    expect(csv.rows).toEqual([{ 编号: '001', 省市: '甲,乙', 数量: 12.5 }, { 编号: '002', 省市: '丙"丁', 数量: -5 }])
    expect(parseDataset('城市\t金额\n武汉\t20').rows[0].金额).toBe(20)
    expect(() => parseDataset('a,a\nx,2')).toThrow(/重复/)
    expect(() => parseDataset('a,b\n1')).toThrow(/列数/)
    expect(() => parseDataset('a,b\n1,"A')).toThrow(/引号/)
  })
  it('多值取并集，不同维度取交集，允许按指标排序', () => {
    const stats = summarize(data, { ...query, order: '从高到低' }, [
      { field: '区域', values: ['北', '南'] }, { field: '类型', values: ['乙'] },
    ])
    expect(stats.series.map(p => p.value)).toEqual([50, -10])
    expect(stats.result).toBe(40)
  })
  it('组件通过维度编码跨数据集筛选，按各自别名展示，也能关闭同步', () => {
    const source = makeSource(1, '销售', '', data)
    source.filters = [{ field: '区域', values: ['南'] }]
    const other = parseDataset('region,cost\n南,9\n北,3')
    other.fields[0].code = '区域'
    other.fields[1].label = '费用'
    const target = makeSource(2, '开销', '', other)
    const binding = { ...target.binding, sourceId: 2, followFilters: true }
    const block = { ...initialLayout.blocks[2], binding }
    expect(resolveBlock(block, source, [target])).toMatchObject({ result: 9, metric: '费用' })
    binding.followFilters = false
    expect(resolveBlock(block, source, [target])?.result).toBe(12)
    other.fields[1].role = 'dimension'
    expect(() => resolveBlock(block, source, [target])).toThrow(/失效/)
    other.fields[1].code = '区域'
    expect(checkFields(other)).toMatch(/维度编码/)
  })
  it('筛选后的变量、图表和汇总行使用同一份结果', () => {
    const stats = summarize(data, query, [{ field: '类型', values: ['乙'] }])
    expect(stats.series).toEqual([{ name: '北', value: -10, count: 1 }, { name: '南', value: 50, count: 1 }])
    expect(tableRows(stats).at(-1)).toEqual(['总体', '2', '40'])
    const brief = renderBrief(initialLayout, stats)
    expect(brief.blocks[1].text).toContain('本期收入合计为 40')
    expect(brief.blocks[1].text).toContain('南的收入最高')
    expect(initialLayout.blocks[1].text).toContain('{{结果}}')
    expect(validateBrief(brief)).toBe('')
    expect(validateBrief({ ...brief, title: ' ' })).toMatch(/标题/)
    expect(validateBrief({ ...brief, blocks: [{ id: 7, kind: 'image', text: '' }] })).toMatch(/图片/)
  })
  it('总体按原始记录聚合，零与负数不丢失', () => {
    expect(summarize(data, { ...query, operation: '平均值' }).result).toBe(20)
    expect(summarize(data, { ...query, operation: '最大值' }).result).toBe(50)
    expect(summarize(data, { ...query, operation: '最小值' }).result).toBe(-10)
    const zeros = parseDataset('[{"值":0}]')
    expect(summarize(zeros, bindDataset(zeros)).result).toBe(0)
  })
  it('多指标共用筛选、分组顺序及统计方式，均值依照原始记录计算', () => {
    const sales = parseDataset('区域,渠道,金额,销量\n东,线上,5,1\n南,门店,60,20\n南,线上,40,3\n东,线上,15,2')
    const stats = summarize(sales, { ...bindDataset(sales), order: '从高到低', operation: '平均值' },
      [{ field: '渠道', values: ['线上'] }], true)
    expect(stats.result).toBe(20)
    expect(stats.related).toEqual([{ label: '销量平均值', result: 2, values: [3, 1.5] }])
    expect(stats.variables.最低组).toBe('东')
    expect(tableRows(stats, true)[0]).not.toContain('占比')
  })
  it('只为非负分组且总体大于零的合计、计数计算占比', () => {
    const stats = summarize(data, { ...query, operation: '计数' })
    expect(tableRows(stats, true)).toEqual([
      ['区域', '记录数', '占比'], ['南', '2', '66.7%'], ['北', '1', '33.3%'], ['总体', '3', '100%'],
    ])
    expect(stats.variables.最高占比).toBe('66.7%')
    expect(summarize(data, query).canShare).toBe(false)
    const zero = parseDataset('组,值\na,0\nb,0')
    expect(summarize(zero, bindDataset(zero)).canShare).toBe(false)
  })
  it('全文本数据自动改用计数，数据中的占位符按原文保留', () => {
    const text = parseDataset('[{"__proto__":"{{结果}}"},{"__proto__":"{{结果}}"}]')
    const stats = summarize(text, bindDataset(text, query))
    expect(tableRows(stats)[1]).toEqual(['{{结果}}', '2'])
    expect(renderBrief({ ...initialLayout, title: '{{最高组}}' }, stats).title).toBe('{{结果}}')
    for (const title of ['{{toString}}', '{{未定义}}', '{{结果']) {
      expect(() => renderBrief({ ...initialLayout, title }, stats)).toThrow(/变量/)
    }
  })
  it.each(['', '[]', '[[]]', '[{"a":null}]', '[{"a":1e500}]', '[{"a":1},{"b":1}]', '[{"a":1},{"a":"2"}]'])(
    '拒绝无效数据 %s', source => expect(() => parseDataset(source)).toThrow(),
  )
  it('没有匹配记录或分组过多时拒绝生成', () => {
    expect(() => summarize(data, query, [{ field: '类型', values: ['丙'] }])).toThrow(/筛选/)
    const wide = parseDataset(JSON.stringify(Array.from({ length: 41 }, (_, i) => ({ id: String(i) }))))
    expect(() => summarize(wide, bindDataset(wide))).toThrow(/分组/)
  })
})
