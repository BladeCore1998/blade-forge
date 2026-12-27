import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, Check, Database, Filter, Hash, Layers3, Pencil, Plus, Sigma, Trash2, X } from 'lucide-react'
import { dimensions, distinct, measures, operations, sourceLabel, type Binding, type Source } from '../lib/brief-data'
import ToolIconButton from './ToolIconButton'
import { changeDimension, changeMeasure } from '../lib/brief-metrics'
import { BreakdownSelect, MetricPlanSelect } from './BriefMetrics'
import { DataGrid } from './BriefDataset'

type Props = {
  source: Source
  sources: Source[]
  choose: (source: Source) => void
  update: (source: Source) => void
  edit: (source?: Source, configure?: boolean) => void
}

export function BriefFields({ source, sources, choose, edit, update, linked }: Props & { linked: () => void }) {
  const { data, binding } = source
  const groups = useMemo(() => dimensions(data).map(f => ({ ...f, count: distinct(data, f.key).length })), [data])
  const metrics = measures(data)
  function bind(change: Partial<Binding>) {
    update({ ...source, binding: { ...binding, ...change } })
  }
  return <aside className="bf-source" aria-label="模板数据">
    <div className="bf-head"><Database size={17}/>绑定数据集
      <ToolIconButton label="编辑当前数据集" onClick={() => edit(source)}><Pencil size={15}/></ToolIconButton>
    </div>
    <select aria-label="绑定数据集" value={source.id} onChange={e => choose(sources.find(item => item.id === Number(e.target.value))!)}>
      {sources.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <div className="bf-origin">{sourceLabel(source)}数据集 · {data.rows.length} 条</div>
    <div className="bf-connect">
      <button className="bf-create" onClick={() => edit()}><Plus size={15}/>自定义数据集</button>
      <button className="bf-linked" onClick={linked} title="从后端联动订单与品类销售">SQL 联报</button>
    </div>
    <MetricPlanSelect source={source} binding={binding} change={next => update({ ...source, binding: next })}/>
    <div className="bf-group">
      <h3>分组维度 <small>{groups.length}</small>
        {!!groups.length && <button className="bf-ungroup" aria-pressed={!binding.dimension} onClick={() => bind(changeDimension(binding, ''))}>不分组</button>}
      </h3>
      {groups.map(f => <button key={f.key} aria-pressed={binding.dimension === f.key} onClick={() => bind(changeDimension(binding, f.key))}>
        <Layers3 size={15}/><span>{f.label}</span>
        {binding.dimension === f.key ? <Check size={15}/> : <small>{binding.breakdown === f.key ? '细分' : f.count + ' 项'}</small>}
      </button>)}
      {!groups.length && <button onClick={() => edit(source, true)}>配置维度字段</button>}
      {groups.length > 1 && binding.dimension &&
        <BreakdownSelect source={source} binding={binding} change={bind} label="模板细分维度"/>}
    </div>
    <div className="bf-group metric">
      <h3>统计指标 <small>{metrics.length}</small></h3>
      {metrics.map(f => <button key={f.key} aria-pressed={binding.operation !== '计数' && binding.measure === f.key}
        onClick={() => bind(changeMeasure(binding, f.key))}>
        <Hash size={15}/><span>{f.label}</span>{binding.operation !== '计数' && binding.measure === f.key && <Check size={15}/>}
        {binding.comparisons?.some(m => m.measure === f.key) && <small>对比</small>}
      </button>)}
      <label className="field"><span><Sigma size={14}/>统计方式</span>
        <select value={binding.operation} onChange={e => bind(e.target.value === '计数' ? changeMeasure(binding, '') : { operation: e.target.value as Binding['operation'] })}>
          {operations.map(op => <option key={op} disabled={!metrics.length && op !== '计数'}>{op}</option>)}
        </select>
      </label>
      <label className="field"><span><ArrowDownWideNarrow size={14}/>分组顺序</span>
        <select value={binding.order} onChange={e => bind({ order: e.target.value as Binding['order'] })}>
          <option>原始顺序</option><option>从高到低</option><option>从低到高</option>
        </select>
      </label>
    </div>
  </aside>
}

const selectLimit = 200

function MultiValues({ values, selected, change }: { values: string[]; selected: string[]; change: (values: string[]) => void }) {
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(50)
  const term = search.trim().toLowerCase()
  const matching = term ? values.filter(v => v.toLowerCase().includes(term)) : values
  const large = values.length > selectLimit
  return <details className="bf-multi" open={large}>
    <summary>{large ? '搜索与多选' : '多选'}{selected.length ? ' · ' + (selected.length > 3 ? '已选 ' + selected.length + ' 项' : selected.join('、')) : ''}</summary>
    {values.length > 12 && <input type="search" placeholder="搜索筛选值" aria-label="搜索筛选值" value={search}
      onChange={e => { setSearch(e.target.value); setLimit(50) }}/>}
    <div>
      {matching.slice(0, limit).map(v => <label key={v}><input type="checkbox" checked={selected.includes(v)}
        onChange={e => change(e.target.checked ? [...selected, v] : selected.filter(item => item !== v))} />{v}</label>)}
      {!matching.length && <small>没有匹配项</small>}
      {matching.length > limit && <button onClick={() => setLimit(limit + 50)}>显示更多</button>}
    </div>
  </details>
}

export function BriefFilters({ source, update, count }: Pick<Props, 'source' | 'update'> & { count?: string }) {
  const { data, filters, schemes } = source
  const groups = dimensions(data)
  const available = groups.filter(f => !filters.some(r => r.field === f.key))
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const active = filters.some(r => r.values.length)
  return <div className="bf-filters">
    <div className="bf-head"><Filter size={16}/>数据筛选
      {count && <small>{count} / {data.rows.length} 条</small>}
      <button disabled={!active} onClick={() => update({ ...source, filters: filters.map(r => ({ ...r, values: [] })) })}>清空</button>
    </div>
    {!!schemes.length && <select value="" aria-label="应用筛选方案" onChange={e => {
      if (e.target.value) update({ ...source, filters: schemes[Number(e.target.value)].filters })
    }}>
      <option value="">应用筛选方案</option>
      {schemes.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
    </select>}
    {filters.map((r, index) => {
      const values = distinct(data, r.field)
      const set = (field: string, choices: string[]) =>
        update({ ...source, filters: filters.map(item => item === r ? { field, values: choices } : item) })
      return <div key={r.field}>
        <div className="bf-rule">
          <select aria-label={index ? '筛选字段 ' + (index + 1) : '筛选字段'} value={r.field} onChange={e => set(e.target.value, [])}>
            {groups.filter(f => f.key === r.field || available.includes(f)).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
          {values.length > selectLimit
            ? <button disabled={!r.values.length} onClick={() => set(r.field, [])}>全部</button>
            : <select aria-label={index ? '筛选值 ' + (index + 1) : '筛选值'} value={r.values.length === 1 ? r.values[0] : ''}
            onChange={e => set(r.field, e.target.value ? [e.target.value] : [])}>
            <option value="">{r.values.length > 1 ? '已选 ' + r.values.length + ' 项' : '全部'}</option>
            {values.map(v => <option key={v} value={v}>{v}</option>)}
          </select>}
          <ToolIconButton label={'移除筛选 ' + (index + 1)} onClick={() => update({ ...source, filters: filters.filter(item => item !== r) })}><X size={15}/></ToolIconButton>
        </div>
        <MultiValues values={values} selected={r.values} change={v => set(r.field, v)}/>
      </div>
    })}
    {!groups.length && <small>配置维度字段后即可筛选。</small>}
    <div className="bf-links">
      {!!available.length && <button onClick={() => update({ ...source, filters: [...filters, { field: available[0].key, values: [] }] })}>
        <Plus size={14}/>添加条件</button>}
      {active && <button onClick={() => setSaving(!saving)}>{saving ? '取消保存' : '保存方案'}</button>}
    </div>
    {active && saving && <div className="bf-save"><input placeholder="筛选方案名称" aria-label="筛选方案名称" value={name} onChange={e => setName(e.target.value)} />
      <button disabled={!name.trim() || schemes.some(s => s.name === name.trim())} onClick={() => {
        update({ ...source, schemes: [...schemes, { name: name.trim(), filters }] })
        setSaving(false)
        setName('')
      }}>保存</button>
      {schemes.some(s => s.name === name.trim()) && <small>已有同名方案</small>}
    </div>}
  </div>
}

export function BriefLibrary({ source, sources, edit, choose, update, remove, dimensionView, design, used }: Props & {
  remove: (source: Source) => void
  dimensionView: boolean
  design: () => void
  used: number[]
}) {
  const [search, setSearch] = useState('')
  const current = sources.filter(s => s.name.includes(search.trim()))
  const { data } = source
  return <div className="bf-library">
    <aside>
      <div className="bf-head"><Database size={17}/>数据集 <small>{sources.length}</small></div>
      <input type="search" placeholder="搜索数据集" aria-label="搜索数据集" value={search} onChange={e => setSearch(e.target.value)}/>
      {!current.length && <p>没有匹配的数据集</p>}
      {current.map(s => <button className="bf-item" key={s.id} aria-pressed={source.id === s.id} onClick={() => choose(s)}>
        <span>{s.name}</span><small>{sourceLabel(s)} · {s.data.rows.length} 条记录</small>
      </button>)}
    </aside>
    <section>
      <div className="bf-library-head">
        <div><h2>{source.name}</h2><small>{dimensions(data).length} 个维度 · {measures(data).length} 个指标</small></div>
        <div className="brief-actions">
          <button onClick={() => edit(source, true)}>字段配置</button>
          {!dimensionView && <>
            <button onClick={() => edit(source)}>编辑数据</button>
            <ToolIconButton label={used.includes(source.id) ? '组件已绑定，请先解除绑定' : '删除数据集'}
              disabled={sources.length === 1 || used.includes(source.id)}
              onClick={() => { if (window.confirm('删除数据集「' + source.name + '」和关联的指标、筛选方案？')) remove(source) }}><Trash2 size={16}/></ToolIconButton>
          </>}
          <button className="solid" onClick={design}>用于模板</button>
        </div>
      </div>
      {dimensionView ? <>
        <h3>可选维度</h3>
        <p>在字段配置中调整维度角色、别名和编码。同一编码可跨数据集同步筛选。</p>
        <div className="bf-scroll"><table className="bf-table bf-config"><thead><tr><th>维度名称</th><th>维度编码</th><th>来源字段</th><th>可选值</th><th>分组</th></tr></thead>
          <tbody>{dimensions(data).map(f => {
            const values = distinct(data, f.key)
            return <tr key={f.key}><td>{f.label}</td><td>{f.code}</td><td data-label="来源字段">{f.key}</td>
              <td data-label="可选值">{values.slice(0, 6).join('、')}{values.length > 6 && '…'}（{values.length}）</td>
              <td data-label="分组"><button aria-pressed={source.binding.dimension === f.key} onClick={() => update({ ...source, binding: changeDimension(source.binding, f.key) })}>
                {source.binding.dimension === f.key ? '使用中' : '设为分组'}</button></td>
            </tr>
          })}</tbody>
        </table></div>
        {!dimensions(data).length && <p>暂无维度。请通过字段配置指定维度。</p>}
        <div className="bf-schemes">
          <BriefFilters key={source.id} source={source} update={update}/>
          <div><h3>筛选方案</h3>
            {!source.schemes.length && <p>选定筛选值后，保存为可重复使用的方案。</p>}
            {source.schemes.map(s => <div key={s.name} className="bf-scheme">
              <div><strong>{s.name}</strong><small>{s.filters.filter(f => f.values.length).map(f =>
                data.fields.find(item => item.key === f.field)?.label + ' · ' + f.values.join('、')).join(' / ')}</small></div>
              <button onClick={() => { update({ ...source, filters: s.filters }); design() }}>应用</button>
              <ToolIconButton label={'删除方案 ' + s.name} onClick={() => update({ ...source, schemes: source.schemes.filter(item => item !== s) })}>
                <Trash2 size={15}/></ToolIconButton>
            </div>)}
          </div>
        </div>
      </> : <>
        <h3>数据预览</h3>
        <DataGrid key={source.id} data={data}/>
      </>}
    </section>
  </div>
}
