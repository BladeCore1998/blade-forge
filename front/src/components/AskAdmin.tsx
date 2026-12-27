import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Database, LockKeyhole, Plus, Trash2, X } from 'lucide-react'
import { getCatalog, type Catalog, type Catalogs } from '../lib/ask-data'
import { bases, facts, fields, manage, mapTable, newSource, type Definition, type Directory, type Rule, type Snapshot } from '../lib/ask-admin'
import './AskAdmin.css'

type Props = { catalog: Catalog; close: () => void; publish: (updated: Catalogs, code: string) => void }
type Editor = { data: Definition; edit: (patch: Partial<Definition>) => void }

function Words({ values = [], update }: { values?: string[]; update: (words: string[]) => void }) {
  return <input value={values.join('、')} placeholder="多个词用顿号隔开"
    onChange={e => update(e.target.value ? e.target.value.split(/[、，,]/) : [])} />
}

function Semantics({ data, edit }: Editor) {
  const updateRule = (i: number, patch: Partial<Rule>) => edit({ rules: data.rules.map((r, k) => i === k ? { ...r, ...patch } : r) })
  const options = Object.entries(facts).map(([key, label]) => <option key={key} value={key}>{label}</option>)
  return <>
    <h3>业务名称</h3>
    <div className="am-grid">
      {([['region', '区域维度'], ['category', '分类维度'], ['sales', '金额指标'], ['units', '数量指标'], ['unit', '数量单位']] as const)
        .map(([k, name]) => <label key={k}>{name}<input value={data[k]} onChange={e => edit({ [k]: e.target.value })} /></label>)}
    </div>
    <h3>基础指标别名</h3>
    <div className="am-grid">
      {Object.entries({ ...bases, sales: data.sales, units: data.units }).map(([k, name]) => <label key={k}>{name}
        <Words values={data.aliases[k]} update={words => edit({ aliases: { ...data.aliases, [k]: words } })} />
      </label>)}
    </div>
    <h3>计算指标</h3>
    <p>先在查询范围内求和，再计算比值。选择 % 时自动乘以 100，分母为零时留空。</p>
    {data.rules.map((rule, i) => <fieldset className="am-rule am-grid" key={i}>
      <legend>指标 {i + 1}</legend>
      <label>指标代号<input value={rule.key} placeholder="unit_price" onChange={e => updateRule(i, { key: e.target.value })} /></label>
      <label>名称<input value={rule.name} placeholder="件均价" onChange={e => updateRule(i, { name: e.target.value })} /></label>
      <label>显示单位<input value={rule.unit} onChange={e => updateRule(i, { unit: e.target.value })} /></label>
      <label>分子<select value={rule.numerator} onChange={e => updateRule(i, { numerator: e.target.value })}>{options}</select></label>
      <label>分母<select value={rule.denominator ?? ''} onChange={e => updateRule(i, { denominator: e.target.value || null })}>
        <option value="">无，仅求和</option>{options}
      </select></label>
      <label>别名<Words values={rule.aliases} update={aliases => updateRule(i, { aliases })} /></label>
      <button aria-label={'移除指标 ' + (i + 1)} onClick={() => edit({ rules: data.rules.filter((_, k) => i !== k) })}><Trash2 size={14} />移除</button>
    </fieldset>)}
    <button className="am-add" disabled={data.rules.length >= 12} onClick={() => edit({ rules: [...data.rules,
      { key: '', name: '', numerator: 'sales', denominator: 'units', unit: '元', aliases: [] }] })}><Plus size={15} />添加计算指标</button>
  </>
}

function Binding({ data, edit, directory }: Editor & { directory: Directory }) {
  const fixed = ['outdoor', 'coffee', 'books', 'cinema'].includes(data.dataset) && !!data.revision
  return <>
    <h3>数据源设置</h3>
    <div className="am-grid">
      <label>数据源代号<input placeholder="my_shop" disabled={!!data.revision} value={data.dataset} onChange={e => edit({ dataset: e.target.value })} /></label>
      <label>显示名称<input value={data.name} onChange={e => edit({ name: e.target.value })} /></label>
      <label>业务简介<input value={data.description} onChange={e => edit({ description: e.target.value })} /></label>
    </div>
    <h3>MySQL 表与字段</h3>
    <p>自动发现同库中以 bf_ask_public_ 开头的表和视图。其他表由后端通过 ASK_SOURCE_TABLES 授权。</p>
    <div className="am-grid am-cols">
      <label>来源表<select disabled={fixed} value={data.table} onChange={e => edit({ table: e.target.value, ...mapTable(directory, e.target.value) })}>
        <option value="">选择数据表</option>
        {Object.keys(directory.tables).map(table => <option key={table}>{table}</option>)}
      </select></label>
      <label>原始金额单位<select disabled={fixed} value={data.currency} onChange={e => edit({ currency: e.target.value })}>
        <option value="cent">分 · 整数</option><option value="yuan">元 · 小数或整数</option>
      </select></label>
      {Object.entries(fields).map(([key, label]) => <label key={key}>{label}
        <select disabled={fixed || !data.table} value={data.mapping[key] ?? ''}
          onChange={e => edit({ mapping: { ...data.mapping, [key]: e.target.value } })}>
          <option value="">选择列</option>
          {directory.tables[data.table]?.map(col => <option value={col.name} key={col.name}>{col.name} · {col.kind} {col.comment}</option>)}
        </select>
      </label>)}
    </div>
    <div className="am-permissions">
      <label><input type="checkbox" checked={data.enabled} disabled={fixed} onChange={e => edit({ enabled: e.target.checked })} />开放查询</label>
      <label><input type="checkbox" checked={data.allowModel} onChange={e => edit({ allowModel: e.target.checked })} />允许外部模型规划</label>
      <label><input type="checkbox" disabled={fixed || data.table.endsWith('_demo_v1')}
        checked={data.simulated || data.table.endsWith('_demo_v1')} onChange={e => edit({ simulated: e.target.checked })} />模拟数据</label>
    </div>
    <p>开放后，所有能访问本站的用户均可查看映射字段的记录与合计。请仅登记允许公开的数据。</p>
  </>
}

export default function AskAdmin({ catalog, close, publish }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const [key, setKey] = useState('')
  const [directory, setDirectory] = useState<Directory>()
  const [data, setData] = useState<Definition>(newSource)
  const [checked, setChecked] = useState<Snapshot>()
  const [tab, setTab] = useState('数据源')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => { request.current?.abort(); node.close() }
  }, [])

  function select(next: Definition) {
    setData(next)
    setTab('数据源')
    setChecked(undefined)
    setError('')
  }
  function edit(patch: Partial<Definition>) {
    setData({ ...data, ...patch })
    setChecked(undefined)
    setError('')
  }
  async function run(path: '' | '/check' | '/save') {
    if (busy) return
    const controller = new AbortController()
    request.current = controller
    const timer = setTimeout(() => controller.abort(), 18000)
    setBusy(true)
    setError('')
    try {
      if (!path) {
        const next = await manage<Directory>(key, path, controller.signal)
        setDirectory(next)
        select(next.sources.find(s => s.definition.dataset === catalog.dataset)!.definition)
      } else {
        const snapshot = await manage<Snapshot>(key, path, controller.signal, data)
        if (path === '/check') setChecked(snapshot)
        else {
          const next = await getCatalog(controller.signal).catch(() => null)
          if (!next) { setError('已保存，请刷新页面重新加载目录。'); return }
          publish(next, data.dataset)
        }
      }
    } catch (e) {
      setError(controller.signal.aborted ? '请求超时，请重新读取目录确认状态。' : (e as Error).message)
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }

  const original = directory?.sources.find(s => s.definition.dataset === data.dataset)
  return <dialog className="am-modal" aria-label="数据管理" ref={ref} onClose={close}>
    <header><Database size={20} /><h2>数据管理</h2>
      <button onClick={close} aria-label="关闭数据管理"><X size={18} /></button></header>
    {!directory ? <form onSubmit={e => { e.preventDefault(); run('') }}>
      <LockKeyhole size={25} />
      <h3>管理员验证</h3>
      <p>输入后端配置的 ASK_ADMIN_TOKEN 即可管理表映射和业务指标。关闭窗口后清除密钥。</p>
      <label>管理密钥<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} required /></label>
      {error && <p role="alert">{error}</p>}
      <button className="am-primary" disabled={busy}>{busy ? '读取目录…' : '进入管理'}</button>
    </form> : <>
      <div className="am-tools">
        <select aria-label="管理的数据源" disabled={busy} value={data.revision ? data.dataset : ''}
          onChange={e => select(directory.sources.find(s => s.definition.dataset === e.target.value)?.definition ?? newSource())}>
          <option value="">新建数据源</option>
          {directory.sources.map(({definition: s}) => <option value={s.dataset} key={s.dataset}>{s.name}{s.enabled ? '' : '（已停用）'}</option>)}
        </select>
        <button disabled={busy} onClick={() => select(newSource())}><Plus size={14} />新增数据源</button>
        {original && <span>版本 {data.revision} · {original.snapshot.count.toLocaleString()} 行</span>}
      </div>
      <div className="am-tabs">{['数据源', '业务语义'].map(t =>
        <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
      <fieldset disabled={busy} className="am-body" key={tab + data.revision + (data.revision ? data.dataset : '')}>
        {tab === '数据源' ? <Binding data={data} edit={edit} directory={directory} /> : <Semantics data={data} edit={edit} />}
      </fieldset>
      <footer>
        {error ? <p role="alert">{error}</p> : checked ?
          <p role="status"><CheckCircle2 size={15} />{checked.count.toLocaleString()} 行 · {checked.start} 至 {checked.end}</p>
          : <p>发布会刷新该数据源并清空其本页会话。</p>}
        <div>
          <button disabled={busy} onClick={() => run('/check')}>{busy ? '处理中…' : '检查映射'}</button>
          <button className="am-primary" disabled={busy || !checked} onClick={() => run('/save')}>保存并发布</button>
        </div>
      </footer>
    </>}
  </dialog>
}
