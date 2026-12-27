export const fields = {
  sold_on: '经营日期', region: '区域 / 门店', channel: '渠道', category: '分类',
  paid_orders: '订单量', units: '售出数量', sales_cents: '实收金额', cost_cents: '成本',
}
export const facts = { sales: '实收金额', cost: '成本', profit: '毛利额', units: '售出数量', orders: '订单量' }
export const bases = { sales: '销售额', orders: '订单量', units: '销量', profit: '毛利额', margin: '毛利率', average: '客单价' }
export type Rule = {
  key: string; name: string; unit: string; numerator: string; denominator: string | null; aliases: string[]
}
export type Definition = {
  dataset: string; table: string; name: string; description: string; revision: number
  region: string; category: string; sales: string; units: string; unit: string; currency: string
  mapping: Record<string, string>; aliases: Record<string, string[]>; rules: Rule[]
  enabled: boolean; allowModel: boolean; simulated: boolean
}
export type Snapshot = { start: string; end: string; count: number; dimensions: Record<string, string[]> }
export type Directory = {
  tables: Record<string, { name: string; kind: string; comment: string }[]>
  sources: { definition: Definition; snapshot: Snapshot }[]
}

export function newSource(): Definition {
  return {
    dataset: '', table: '', name: '', description: '日汇总', revision: 0,
    region: '区域', category: '品类', sales: '销售额', units: '销量', unit: '件', currency: 'cent',
    mapping: {}, aliases: {}, rules: [], enabled: true, allowModel: false, simulated: false,
  }
}

export function mapTable(directory: Directory, table: string) {
  const known = directory.sources.find(item => item.definition.table === table)?.definition
  if (known) return { mapping: known.mapping, currency: known.currency }
  const columns = directory.tables[table] ?? []
  const mapping: Record<string, string> = {}
  for (const field of Object.keys(fields)) {
    mapping[field] = columns.find(c => c.name === field)?.name ?? ''
  }
  return { mapping, currency: 'cent' }
}

export async function manage<T>(key: string, path: '' | '/check' | '/save', signal: AbortSignal, data?: Definition): Promise<T> {
  const response = await fetch('/api/v1/ask/admin' + path, {
    method: data ? 'POST' : 'GET', cache: 'no-store', signal,
    headers: { Authorization: 'Bearer ' + key.trim(), 'Content-Type': 'application/json' },
    body: data && JSON.stringify(data),
  })
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({}))).detail
    if (typeof detail === 'string') throw new Error(detail)
    if (Array.isArray(detail)) {
      const { msg, loc } = detail[0]
      if (msg.startsWith('Value error, ')) throw new Error(msg.slice(13))
      throw new Error('请检查字段 ' + loc.slice(1).join(' / ') + '。代号使用小写字母开头，可含数字和下划线，长度 2 至 32。')
    }
    throw new Error('无法读取数据源管理接口')
  }
  return response.json()
}
