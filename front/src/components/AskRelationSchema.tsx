import { useState } from 'react'
import { ArrowRight, Braces, CalendarDays, Hash, KeyRound, Table2 } from 'lucide-react'
import { columnIndex, operations, type FieldInfo, type Relation, type RelationPlan, type RelationTable } from '../lib/ask-relations'

type GraphProps = { tables: RelationTable[]; edges: Relation[]; selected: string; select: (id: string) => void }

export function Relations({ tables, edges }: Pick<GraphProps, 'tables' | 'edges'>) {
  const label = (id: string) => tables.find(t => t.name === id)?.label ?? id
  return <div className="rel-links">
    {edges.map(edge => <div key={edge.child + edge.parent + JSON.stringify(edge.pairs)}>
      <div><span>{label(edge.child)}</span><ArrowRight size={14} /><span>{label(edge.parent)}</span>
        <small data-inferred={edge.source === 'inferred'}>{edge.source === 'foreign' ? '外键' :
          '推断 · ' + edge.matched?.toLocaleString() + ' 条匹配'}</small></div>
      <code>{edge.pairs.map(([a, b]) => a + ' = ' + b).join(' · ')}</code>
    </div>)}
  </div>
}

export function SchemaGraph({ tables, edges, selected, select }: GraphProps) {
  const depth = new Map(tables.map(t => [t.name, 0]))
  for (let i = 0; i < tables.length; i++) {
    for (const e of edges) depth.set(e.parent, Math.max(depth.get(e.parent)!, depth.get(e.child)! + 1))
  }
  const layers = Array.from(new Set(depth.values())).sort((a, b) => a - b)
    .map(level => tables.filter(t => depth.get(t.name) === level))
  const size = Math.max(...layers.map(l => l.length), 2)
  const nodes = layers.flatMap((layer, x) => layer.map((t, y) => ({
    t, x: (x + .5) / layers.length * 100, y: (y + .5) / layer.length * 100,
  })))
  const node = (name: string) => nodes.find(n => n.t.name === name)!
  return <section className="rel-graph" aria-label="表关系图">
    <header><h3>表关系</h3><span><i />外键<i className="guessed" />推断且匹配</span></header>
    {edges.length > 0 && layers.length <= 4 && size <= 6 && <div className="rel-network" style={{ height: size * 95 }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {edges.map((e, i) => {
          const a = node(e.child), b = node(e.parent), mid = (a.x + b.x) / 2
          return <path key={i} vectorEffect="non-scaling-stroke" fill="none"
            d={`M${a.x},${a.y} H${mid - 2} Q${mid},${a.y} ${mid},${a.y + 2 * Math.sign(b.y - a.y)} V${b.y - 2 * Math.sign(b.y - a.y)} Q${mid},${b.y} ${mid + 2},${b.y} H${b.x}`}
            strokeDasharray={e.source === 'inferred' ? '5 4' : undefined} data-inferred={e.source === 'inferred'} />
        })}
      </svg>
      {nodes.map(({t, x, y}) => <button key={t.name} aria-pressed={selected === t.name} title={t.name}
        style={{ left: x + '%', top: y + '%', width: Math.min(26, 80 / layers.length) + '%' }} onClick={() => select(t.name)}>
        <Table2 size={17} /><span>{t.label}</span><small>{t.columns.length} 列</small>
      </button>)}
    </div>}
    {edges.length > 0 ? <Relations tables={tables} edges={edges} /> : <p>没有检测到可靠关联，仍可对单表聚合。</p>}
  </section>
}

const roles = { measure: Hash, date: CalendarDays, dimension: Braces, key: KeyRound }

export function Dictionary({ tables, selected, select, choose, busy }: Omit<GraphProps, 'edges'> & {
  busy: boolean; choose: (c: FieldInfo, value?: string) => void
}) {
  const [term, setTerm] = useState('')
  const current = tables.find(t => t.name === selected) ?? tables[0]
  return <aside className="rel-dict" aria-label="库表字典">
    <header><h3>库表字典</h3><span>{tables.reduce((n, t) => n + t.columns.length, 0)} 个字段</span></header>
    <select aria-label="查看表字段" value={current.name} onChange={e => { setTerm(''); select(e.target.value) }}>
      {tables.map(t => <option key={t.name} value={t.name}>{t.label} · {t.columns.length} 列</option>)}
    </select>
    <code>{current.name}</code>
    <input type="search" placeholder="搜索全部字段与别名" aria-label="搜索全部字段与别名" value={term} onChange={e => setTerm(e.target.value)} />
    <div className="rel-fields">
      {(term ? tables : [current]).map(t => {
        const cols = t.columns.filter(c => [c.name, c.label, ...c.aliases].join(' ').toLowerCase().includes(term.toLowerCase()))
        return cols.length > 0 && <section key={t.name}>
          {term && <h4>{t.label}</h4>}
          {cols.map(c => {
            const Icon = c.primary ? KeyRound : roles[c.role]
            return <div key={c.id}>
              <button disabled={busy} onClick={() => choose(c)} title="将此字段加入查询">
                <Icon size={15} /><strong>{c.label}{c.unit && '（' + c.unit + '）'}</strong><small>{c.primary && '主键 · '}{c.kind}</small>
              </button>
              <code>{c.name}</code>
              {!!c.aliases.length && <p>{c.aliases.join('、')}</p>}
              {!!c.values.length && <div>{c.values.map(v => <button key={v} disabled={busy} onClick={() => choose(c, v)}>{v}</button>)}</div>}
            </div>
          })}
        </section>
      })}
    </div>
  </aside>
}

type EditorProps = { tables: RelationTable[]; value: RelationPlan; update: (p: RelationPlan) => void }
export function RelationBuilder({ tables, value, update }: EditorProps) {
  const columns = columnIndex(tables)
  const [field, setField] = useState('')
  const [text, setText] = useState('')
  const selected = columns.get(field)
  const change = (patch: Partial<RelationPlan>) => update({ ...value, ...patch })
  const options = (role?: string) => tables.map(t => <optgroup label={t.label} key={t.name}>
    {t.columns.filter(c => !role || c.role === role).map(c => <option key={c.id} value={c.id}>{c.label} · {c.name}</option>)}
  </optgroup>)
  return <div className="rel-builder">
    <label>统计字段<select value={value.measure} onChange={e => {
      const c = columns.get(e.target.value)!
      change({measure: c.id, aggregation: c.role === 'measure' ? 'sum' : 'distinct'})
    }}>{options()}</select></label>
    <label>计算方式<select value={value.aggregation} onChange={e => change({aggregation: e.target.value as RelationPlan['aggregation']})}>
      {Object.entries(operations).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select></label>
    <label>日期字段<select value={value.dateField ?? ''} onChange={e => change(e.target.value ? {dateField: e.target.value}
      : {dateField: null, period: '', compare: 'none'})}><option value="">不限时间</option>{options('date')}</select></label>
    {value.dateField && <>
      <label>时间范围<input value={value.period} onChange={e => change({period: e.target.value})} placeholder="今年、2026年3月或具体日期范围" /></label>
      <label>比较方式<select value={value.compare} onChange={e => change({compare: e.target.value as RelationPlan['compare']})}>
        <option value="none">不比较</option><option value="yoy">同比</option><option value="previous">环比</option>
      </select></label>
      <label>日期分组粒度<select value={value.grain} onChange={e => change({grain: e.target.value as RelationPlan['grain']})}>
        <option value="year">年</option><option value="month">月</option><option value="day">日</option>
      </select></label>
    </>}
    <label>添加分组<select value="" disabled={value.groups.length >= 3} onChange={e => {
      if (e.target.value && !value.groups.includes(e.target.value)) change({ groups: [...value.groups, e.target.value] })
    }}><option value="">最多三个字段</option>{options()}</select></label>
    <label>展示数量<select value={value.limit} onChange={e => change({limit: Number(e.target.value)})}>
      {[...new Set([5, 12, 20, 50, value.limit])].map(n => <option key={n} value={n}>{n} 组</option>)}
    </select></label>
    <div className="rel-filter">
      <select aria-label="筛选字段" value={field} onChange={e => { setField(e.target.value); setText('') }}>
        <option value="">选择筛选字段</option>{options()}
      </select>
      <input aria-label="筛选值" value={text} onChange={e => setText(e.target.value)} list="rel-samples" placeholder="等于" />
      <datalist id="rel-samples">{selected?.values.map(v => <option key={v}>{v}</option>)}</datalist>
      <button disabled={!selected || !text.trim()} onClick={() => {
        change({ filters: {...value.filters, [field]: text.trim()} }); setText('')
      }}>添加筛选</button>
    </div>
    <div className="rel-tags">
      {value.groups.map(key => <button key={key} onClick={() => change({groups: value.groups.filter(k => k !== key)})}>
        按{columns.get(key)?.label} ×</button>)}
      {Object.entries(value.filters).map(([key, v]) => <button key={key} onClick={() => {
        const rest = {...value.filters}; delete rest[key]; change({filters: rest})
      }}>{columns.get(key)?.label} = {v} ×</button>)}
    </div>
  </div>
}
