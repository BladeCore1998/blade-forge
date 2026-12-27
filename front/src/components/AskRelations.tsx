import { useEffect, useRef, useState } from 'react'
import { Database, LockKeyhole, RefreshCw, X } from 'lucide-react'
import {
  connected, initialPlan, relational, type FieldInfo, type RelationPlan, type Schema,
} from '../lib/ask-relations'
import { Dictionary, RelationBuilder, SchemaGraph } from './AskRelationSchema'
import './AskRelations.css'

type Props = {
  secret: string; focus: string; close: () => void; querying: boolean; message: string
  grant: (key: string, table: string, allowed: boolean) => void
  choose: (plan: RelationPlan, extras: string[]) => void
}

export default function AskRelations({secret, focus, grant, close, choose, querying, message}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<AbortController | null>(null)
  const [schema, setSchema] = useState<Schema>()
  const [token, setToken] = useState('')
  const [login, setLogin] = useState(false)
  const [selected, setSelected] = useState('')
  const [builder, setBuilder] = useState(false)
  const [plan, setPlan] = useState<RelationPlan>()
  const [extras, setExtras] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tables = schema ? connected(schema, focus) : []
  const edges = schema?.edges.filter(e => tables.some(t => t.name === e.child)) ?? []

  function selectScope(next: Schema, key: string, table: string) {
    const list = connected(next, table)
    const p = initialPlan(list)
    setSelected(table || p.measure.split('.')[0])
    setPlan(p)
    setBuilder(false)
    setExtras([])
    if (key !== secret || table !== focus) grant(key, table, list.every(t => next.modelTables.includes(t.name)))
  }
  async function load(key: string) {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError('')
    const timer = setTimeout(() => controller.abort(), 18000)
    try {
      const next = await relational<Schema>(key, controller.signal)
      if (pending.current !== controller) return
      if (!next.tables.length || (key && !next.private)) throw new Error('无法识别当前库表')
      setSchema(next)
      selectScope(next, key, key === secret && next.tables.some(t => t.name === focus) ? focus : '')
      setToken('')
      setLogin(false)
    } catch (e) {
      if (pending.current === controller) setError(controller.signal.aborted ? '扫描超时，请重试。' : (e as Error).message)
    } finally {
      clearTimeout(timer)
      if (pending.current === controller) setBusy(false)
    }
  }
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    load(secret)
    return () => { pending.current?.abort(); pending.current = null; node.close() }
  }, [])

  function add(col: FieldInfo, value?: string) {
    if (!plan) return
    const p = { ...plan }
    if (value) p.filters = { ...p.filters, [col.id]: value }
    else if (col.role === 'measure' || col.role === 'key') {
      p.measure = col.id
      p.aggregation = col.role === 'key' ? 'distinct' : 'sum'
    } else {
      if (col.role === 'date') p.dateField = col.id
      if (!p.groups.includes(col.id)) p.groups = [...p.groups.slice(0, 2), col.id]
    }
    setBuilder(true)
    setPlan(p)
  }
  const fields = tables.flatMap(t => t.columns).filter(c => c.role === 'measure' || c.primary)
  return <dialog className="rel au-dialog" ref={dialog} onClose={close} aria-label="库表与关联">
    <header className="rel-top">
      <h2><Database size={17} />库表与关联</h2><span>{schema?.private ? '管理视图' : '公开视图'}</span>
      <button disabled={busy || querying} onClick={() => load(secret)}><RefreshCw size={14} />重新识别</button>
      {secret ? <button disabled={busy} onClick={() => { grant('', '', false); close() }}>退出管理</button>
        : <button disabled={busy} onClick={() => { setLogin(!login); setToken(''); setError('') }}>
          <LockKeyhole size={14} />{login ? '收起' : '连接库表'}</button>}
      <button onClick={close} aria-label="关闭库表与关联"><X size={15} /></button>
    </header>
    {login && <form className="rel-auth" onSubmit={e => { e.preventDefault(); load(token) }}>
      <p>验证后可按当前库的业务表查询。切换权限或限定范围将清空本页会话。</p>
      <input aria-label="关联管理密钥" type="password" required autoComplete="off" value={token}
        onChange={e => setToken(e.target.value)} placeholder="ASK_ADMIN_TOKEN" />
      <button className="rel-primary" disabled={busy}>识别当前库</button>
    </form>}
    {busy && <p role="status">正在识别表、字段和关联…</p>}
    {error && <p role="alert">{error}</p>}
    {querying && <p role="status">正在核对字段与关联，关闭可取消查询…</p>}
    {schema && plan && !busy && <div className="au-columns" inert={querying}>
      <section className="au-options">
        <div className="rel-scope">
          <span>{tables.length} 张表 · {edges.length} 条关系</span>
          <select aria-label="限定关联范围" value={focus} onChange={e => selectScope(schema, secret, e.target.value)}>
            <option value="">自动匹配全部数据</option>
            {schema.tables.map(t => <option key={t.name} value={t.name}>{t.label}及关联表</option>)}
          </select>
        </div>
        <div className="rel-mode">
          <button aria-pressed={!builder} onClick={() => setBuilder(false)}>关系图</button>
          <button aria-pressed={builder} onClick={() => setBuilder(true)}>自选字段</button>
        </div>
        {builder ? <>
          <RelationBuilder tables={tables} value={plan} update={setPlan}/>
          <h3>同时统计 · 已选 {new Set([...extras, plan.aggregation + '@' + plan.measure]).size} 项</h3>
          <div className="aq-more">{fields.map(c => {
            const id = (c.role === 'measure' ? 'sum@' : 'distinct@') + c.id
            const chosen = extras.includes(id)
            return id !== plan.aggregation + '@' + plan.measure &&
              <button key={c.id} title={c.id} aria-pressed={chosen}
                onClick={() => setExtras(chosen ? extras.filter(k => k !== id) : [...extras, id])}>
                {c.label}{c.role === 'key' && '去重'}</button>
          })}</div>
          {message && <p className="ask-message" role="alert">{message}</p>}
          <div className="rel-actions"><button className="rel-primary" disabled={querying} onClick={() => choose(plan, extras)}>查询所选字段</button></div>
        </> : <>
          <SchemaGraph tables={tables} edges={edges} selected={selected} select={setSelected} />
          <p className="rel-range">提问时会自动寻找关联路径。也可选择字段后，回到当前会话查看结果。</p>
        </>}
        {schema.warnings.map(w => <p className="rel-range" key={w}>{w}</p>)}
      </section>
      <Dictionary tables={tables} selected={selected} select={setSelected} busy={busy} choose={add} />
    </div>}
  </dialog>
}
