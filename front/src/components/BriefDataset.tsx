import { useEffect, useMemo, useRef, useState } from 'react'
import { Database, Play, X } from 'lucide-react'
import ToolEditor from './ToolEditor'
import ToolIconButton from './ToolIconButton'
import { checkFields, dimensions, fetchReport, measures, makeSource, parseDataset, reports,
  type Dataset, type Field, type Report, type Source, type SqlResult } from '../lib/brief-data'

export function DataGrid({ data }: { data: Dataset }) {
  const [page, setPage] = useState(0)
  const fields = data.fields.filter(f => f.role !== 'hidden')
  const end = Math.ceil(data.rows.length / 10)
  const index = Math.min(page, end - 1)
  return <>
    <div className="bf-scroll">
      <table className="bf-table">
        <thead><tr><th>#</th>{fields.map(f => <th key={f.key}>{f.label}</th>)}</tr></thead>
        <tbody>{data.rows.slice(index * 10, index * 10 + 10).map((r, i) =>
          <tr key={i}><td>{index * 10 + i + 1}</td>{fields.map(f => <td key={f.key}>{r[f.key]}</td>)}</tr>
        )}</tbody>
      </table>
    </div>
    {end > 1 && <div className="brief-actions bf-pager">
      <button disabled={!index} onClick={() => setPage(index - 1)}>上一页</button>
      {index + 1} / {end}
      <button disabled={index + 1 === end} onClick={() => setPage(index + 1)}>下一页</button>
    </div>}
  </>
}

export default function BriefDataset({ sources, editing, configure, onApply, onClose }: {
  sources: Source[]
  editing?: Source
  configure: boolean
  onApply: (source: Source) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const nextId = Math.max(...sources.map(s => s.id)) + 1
  const [name, setName] = useState(editing?.name ?? '自定义数据集 ' + nextId)
  const [manual, setText] = useState(editing?.sql ? '' : editing?.text ?? '')
  const [useSql, setUseSql] = useState(!!editing?.sql)
  const [tab, setTab] = useState(configure ? '字段配置' : editing?.sql ? 'SQL 数据源' : '导入数据')
  const [report, setReport] = useState<Report>(editing?.sql?.report ?? 'orders')
  const [snapshot, setSnapshot] = useState<SqlResult | undefined>(editing?.sql && { ...editing.sql, text: editing.text })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(false)
  const [changes, setChanges] = useState(editing?.data.fields ?? [])
  const text = useSql ? snapshot?.text ?? '' : manual

  async function runQuery() {
    setBusy(true)
    setFailure(false)
    setSnapshot(undefined)
    try {
      const response = await fetchReport(report)
      setSnapshot(response)
      setName(current => current === '自定义数据集 ' + nextId ? '书店' + reports[report] : current)
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => { dialog.current?.showModal() }, [])
  const result = useMemo(() => {
    try { return { data: parseDataset(text) } }
    catch (error) { return { error: (error as Error).message } }
  }, [text])
  const data = useMemo(() => {
    const parsed = result.data
    if (!parsed) return
    return { ...parsed, fields: parsed.fields.map(field => {
      const saved = changes.find(f => f.key === field.key)
      return saved && !(saved.role === 'measure' && field.role === 'dimension' && typeof parsed.rows[0][field.key] === 'string')
        ? saved : field
    }) }
  }, [result, changes])
  function update(field: Field, patch: Partial<Field>) {
    setChanges(list => [...list.filter(f => f.key !== field.key), { ...field, ...patch }])
  }
  const error = !name.trim() ? '请填写数据集名称。'
    : sources.some(s => s.id !== editing?.id && s.name === name.trim()) ? '已有同名数据集，请更换名称。'
    : data ? checkFields(data) : ''
  function apply() {
    if (!data || error) return
    const fields = data.fields.map(f => ({ ...f, label: f.label.trim(), code: f.code.trim() }))
    const source = makeSource(editing?.id ?? nextId, name.trim(), text, { ...data, fields }, editing)
    if (useSql && snapshot) source.sql = { report, sql: snapshot.sql }
    onApply(source)
  }
  return (
    <dialog aria-label="自定义数据集" className="brief-dialog" ref={dialog} onCancel={onClose}>
      <div className="bf-head"><Database size={18} /><strong>{editing ? '编辑数据集' : '自定义数据集'}</strong>
        <ToolIconButton label="关闭数据集" onClick={onClose}><X size={17} /></ToolIconButton>
      </div>
      <label className="field bf-name">数据集名称<input value={name} onChange={e => setName(e.target.value)} /></label>
      <div className="brief-tabs">
        {['导入数据', 'SQL 数据源', '字段配置', '数据预览'].map(item => <button key={item} aria-pressed={tab === item}
          disabled={busy || (!data && (item === '字段配置' || item === '数据预览'))} onClick={() => {
            if (item === '导入数据' || item === 'SQL 数据源') setUseSql(item === 'SQL 数据源')
            setTab(item)
          }}>{item}</button>)}
      </div>
      {tab === '导入数据' && <>
        <p>选择文件、拖入或粘贴 JSON 数组、CSV 或带表头的电子表格。首行字段名需唯一。</p>
        <ToolEditor id="brief-source" title="本地数据" label="数据集 JSON / CSV" value={text} wrap onChange={setText}
          placeholder={'区域,渠道,销售额\n华东,线上,12500\n华南,门店,9800'} error={text ? result.error : ''}>
          <button className="sample" onClick={() => setText('区域,渠道,销售额\n华东,线上,12500\n华南,门店,9800\n华南,线上,6700')}>填入示例</button>
        </ToolEditor>
      </>}
      {tab === 'SQL 数据源' && <>
        <p>后端 SQLite 示例库 · 2026 年一季度书店交易。仅查询模拟数据，不上传本地文件或筛选条件。</p>
        <div className="brief-actions bf-sql">
          <select aria-label="预设 SQL 查询" disabled={busy} value={report} onChange={e => {
            const next = e.target.value as Report
            if (!editing && name === '书店' + reports[report]) setName('书店' + reports[next])
            setReport(next)
            setSnapshot(undefined)
            setFailure(false)
          }}>
            {Object.entries(reports).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <button disabled={busy} onClick={runQuery}><Play size={15}/>{busy ? '查询中…' : snapshot ? '重新查询' : '执行查询'}</button>
        </div>
        {failure && <p className="error" role="alert">查询失败，请检查后端 SQL 示例服务后重试，或切换到导入数据。</p>}
        {snapshot && <>
          <details className="bf-query"><summary>查看已执行的 SQL</summary><pre>{snapshot.sql}</pre></details>
          {data ? <DataGrid data={data}/> : <p className="error" role="alert">{result.error}</p>}
        </>}
      </>}
      {data && tab === '字段配置' && <>
        <p>字段别名用于简报展示。不同数据集里编码相同的维度可共享筛选条件。</p>
        <div className="bf-scroll"><table className="bf-table bf-config">
          <thead><tr><th>字段名</th><th>类型</th><th>字段别名</th><th>字段角色</th><th>维度编码</th></tr></thead>
          <tbody>{data.fields.map(f => {
            const numeric = typeof data.rows[0][f.key] === 'number'
            return <tr key={f.key}>
              <td>{f.key}</td><td>{numeric ? '数值' : '文本'}</td>
              <td data-label="字段别名"><input aria-label={f.key + '字段别名'} value={f.label} onChange={e => update(f, { label: e.target.value })} /></td>
              <td data-label="字段角色"><select aria-label={f.key + '字段角色'} value={f.role} onChange={e => update(f, { role: e.target.value as Field['role'] })}>
                <option value="dimension">维度</option><option value="measure" disabled={!numeric}>指标</option><option value="hidden">忽略</option>
              </select></td>
              <td data-label="维度编码">{f.role === 'dimension' ? <input list="bf-codes" aria-label={f.key + '维度编码'} value={f.code}
                onChange={e => update(f, { code: e.target.value })} /> : '—'}</td>
            </tr>
          })}</tbody>
        </table></div>
        <datalist id="bf-codes">{Array.from(new Set(sources.flatMap(s => dimensions(s.data).map(f => f.code)))).map(code =>
          <option key={code} value={code} />)}</datalist>
      </>}
      {data && tab === '数据预览' && <DataGrid data={data} />}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="brief-actions bf-apply">
        {data && <span role="status">{data.rows.length} 条记录 · {dimensions(data).length} 个维度 · {measures(data).length} 个指标</span>}
        <button onClick={onClose}>取消</button>
        <button className="solid" disabled={!data || !!error} onClick={apply}>应用数据</button>
      </div>
    </dialog>
  )
}
