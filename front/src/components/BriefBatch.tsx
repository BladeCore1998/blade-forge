import { useEffect, useMemo, useRef, useState } from 'react'
import { Files, X } from 'lucide-react'
import { batchGroups, buildBatch, type Brief, type Layout } from '../lib/brief'
import { dimensions, type Source } from '../lib/brief-data'
import ToolIconButton from './ToolIconButton'

export default function BriefBatch({ template, source, sources, close, apply }: {
  template: Layout
  source: Source
  sources: Source[]
  close: () => void
  apply: (drafts: Brief[]) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const fields = dimensions(source.data)
  const [field, setField] = useState((fields.find(f => f.key !== source.binding.dimension) ?? fields[0]).key)
  const groups = useMemo(() => batchGroups(source, field), [source, field])
  const [selection, setSelection] = useState<string[]>()
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(40)
  const [error, setError] = useState('')
  const selected = selection ?? (groups.length <= 40 ? groups.map(g => g.name) : [])
  const matching = groups.filter(g => g.name.toLowerCase().includes(search.trim().toLowerCase()))
  useEffect(() => { ref.current?.showModal() }, [])

  function confirm() {
    try {
      apply(buildBatch(template, source, sources, field, selected))
    } catch (error) {
      setError((error as Error).message)
    }
  }
  return <dialog className="brief-dialog bf-batch" ref={ref} aria-label="批量生成" onCancel={close}>
    <div className="bf-head"><Files size={18}/>批量生成
      <ToolIconButton label="关闭批量生成" onClick={close}><X size={16}/></ToolIconButton>
    </div>
    <p>在当前筛选范围内，每个选中项生成一份独立稿件，名称追加在标题末尾。每次最多 40 份。</p>
    <label className="field">拆分维度
      <select value={field} onChange={e => {
        setField(e.target.value)
        setSelection(undefined)
        setError('')
        setSearch('')
        setLimit(40)
      }}>
        {fields.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
      </select>
    </label>
    {groups.length > 12 && <input type="search" aria-label="搜索分组" placeholder="搜索分组" value={search}
      onChange={e => { setSearch(e.target.value); setLimit(40) }}/>}
    <div className="bf-links">
      <small>已选 {selected.length} / {groups.length} 项</small>
      <button onClick={() => {
        setSelection(selected.length ? [] : matching.slice(0, 40).map(g => g.name))
        setError('')
      }}>{selected.length ? '取消全选' : matching.length > 40 ? '选择前 40 项' : '全选'}</button>
    </div>
    <div className="bf-batch-groups">
      {matching.slice(0, limit).map(g => <label key={g.name}>
        <input type="checkbox" checked={selected.includes(g.name)} disabled={selected.length === 40 && !selected.includes(g.name)}
          onChange={e => {
            setSelection(e.target.checked ? [...selected, g.name] : selected.filter(v => v !== g.name))
            setError('')
          }}/>
        {g.name}<small>{g.count} 条记录</small>
      </label>)}
      {!matching.length && <small>没有匹配的分组</small>}
      {matching.length > limit && <button onClick={() => setLimit(limit + 40)}>显示更多</button>}
    </div>
    {error && <p className="error" role="alert">{error} 本次未生成任何稿件。</p>}
    <div className="brief-actions bf-apply">
      <button onClick={close}>取消</button>
      <button className="solid" disabled={!selected.length} onClick={confirm}>生成 {selected.length} 份稿件</button>
    </div>
  </dialog>
}
