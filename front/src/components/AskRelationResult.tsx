import { useState } from 'react'
import { ArrowUpRight, ChartBar, Download, Table2 } from 'lucide-react'
import { columnIndex, display, type RelationAnswer, type RelationPlan, type RelationRow, type RelationTable } from '../lib/ask-relations'
import { engineNames } from '../lib/ask-data'
import { useToolActions } from '../lib/tool-actions'
import { Relations } from './AskRelationSchema'

type Props = {
  tables: RelationTable[]; result: RelationAnswer; busy: boolean
  open: (p: RelationPlan, title: string, deep?: boolean) => void
}
const label = (row: RelationRow) => row.labels.map(v => v ?? '未匹配').join(' / ')
const percent = (n: number | null, unit: string) => n == null ? '—' : (n > 0 ? '+' : '') + display(n, unit === '%' ? ' 个百分点' : '%')

export default function RelationResult({ tables, result, busy, open }: Props) {
  const [detail, setDetail] = useState(false)
  const { download, message } = useToolActions()
  const { rows, steps, plan, unit, links } = result
  const cols = columnIndex(tables)
  const name = (id: string) => cols.get(id)?.label
  const max = Math.max(...rows.map(r => Math.abs(r.value ?? 0)), .001)
  const canFilter = plan.groups.every(k => cols.get(k)?.role !== 'date')
  const range = [result.window?.join(' 至 '), ...Object.entries(plan.filters).map(([k, v]) => name(k) + ' = ' + v)]
    .filter(Boolean).join(' · ')
  function save() {
    const body = ['# 智能问数 · ' + result.name, '', range, result.headline, '',
      ...rows.map(r => '- ' + label(r) + '　' + display(r.value, unit) + '　对比期 ' + display(r.before, unit)),
      ...steps.flatMap(s => ['', '## ' + s.title, s.text, ...s.rows.map(r => '- ' + label(r) + '　' + display(r.value, unit))]),
      '', ...result.notes, '', '## 关联依据',
      ...links.map(e => '- ' + e.child + ' → ' + e.parent + '　' + e.pairs.map(p => p.join(' = ')).join('、') +
        (e.source === 'foreign' ? '（外键）' : '（推断匹配）'))]
    download(body.join('\n'), result.name + '-多表分析.md', 'text/markdown;charset=utf-8')
  }
  return <article className="rel-result" aria-label="分析结果">
    <header><span>MySQL · {engineNames[result.engine]}{result.fallback && '（模型未完成规划）'} · {result.trace.length} 次查询</span>
      <button onClick={save}><Download size={14} />导出报告</button></header>
    {message && <p role="status">{message}</p>}
    <p className="rel-range">{range}</p>
    <div className="rel-kpis">
      <div><span>{result.name}</span><strong>{display(result.total, unit)}</strong></div>
      {result.baseline && <div><span>{plan.compare === 'yoy' ? '同比' : '环比'}</span>
        <strong>{percent(result.change, unit)}</strong></div>}
      <div><span>{plan.aggregation === 'distinct' ? '匹配行' : '基础记录'}</span><strong>{display(result.count)}</strong></div>
    </div>
    <p className="rel-headline">{result.headline}</p>
    {result.baseline && <p className="rel-range">对比期 {result.baseline.join(' 至 ')} · {display(result.previous, unit)}</p>}
    {!!rows.length && <section>
      <header><h3>{plan.groups.map(name).join(' / ')}</h3><button onClick={() => setDetail(!detail)}>
        {detail ? <ChartBar size={14} /> : <Table2 size={14} />}{detail ? '图表' : '明细'}</button></header>
      {detail ? <div className="rel-grid-scroll"><table>
        <thead><tr><th>分组</th><th>本期</th><th>对比期</th><th>变化额</th><th>变化率</th></tr></thead>
        <tbody>{rows.map(r => <tr key={JSON.stringify(r.labels)}><td>{label(r)}</td>
          <td>{display(r.value, unit)}</td><td>{display(r.before, unit)}</td>
          <td>{display(r.delta, unit === '%' ? ' 个百分点' : unit)}</td><td>{percent(r.change, unit)}</td></tr>)}</tbody>
      </table></div> : <div className="rel-bars">
        {rows.map(r => <button key={JSON.stringify(r.labels)} title={canFilter ? '筛选此组并深度分析' : label(r)}
          disabled={!canFilter || busy || r.labels.some(v => !v)}
          onClick={() => open({...plan, groups: [], filters: {...plan.filters,
            ...Object.fromEntries(plan.groups.map((k, i) => [k, r.labels[i]!]))}}, '追查' + label(r), true)}>
          <span>{label(r)}</span><i><b style={{width: Math.abs(r.value ?? 0) / max * 100 + '%'}} /></i>
          <strong>{display(r.value, unit)}</strong>{canFilter && <ArrowUpRight size={13} />}
        </button>)}
      </div>}
    </section>}
    {steps.length > 0 && <section>
      <header><h3>自主分析 · {steps.length} 步</h3><span>{result.checks ? result.checks + ' 项核对通过' : '独立计算合计'}</span></header>
      {steps.map((s, i) => <div key={i} className="rel-step">
        <span>{i + 1}</span><div><strong>{s.title}</strong><p>{s.text}</p>
          <details><summary>查看依据</summary>
            {s.rows.map(r => <p key={JSON.stringify(r.labels)}>{label(r)}　{display(r.value, unit)}　对比期 {display(r.before, unit)}</p>)}
          </details></div>
        <button disabled={busy} onClick={() => open(s.plan, s.title)}>展开<ArrowUpRight size={14} /></button>
      </div>)}
    </section>}
    {result.notes.map(n => <p className="rel-range" key={n}>{n}</p>)}
    <details className="rel-proof" open={!!links.length}>
      <summary>实际关联 · {links.length} 条关系</summary>
      {links.length ? <Relations tables={tables} edges={links} /> : <code>{plan.measure}</code>}
    </details>
    <details className="rel-proof"><summary>查询依据 · {result.trace.length} 条 SQL</summary>
      {result.trace.map((q, i) => <details key={i}><summary>{i + 1}. {q.title} · {q.count} 行</summary>
        <pre>{q.sql}</pre><code>参数 {JSON.stringify(q.params)}</code></details>)}
    </details>
  </article>
}
