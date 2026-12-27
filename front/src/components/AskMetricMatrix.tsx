import { useState } from 'react'
import { ArrowDown, ArrowUp, Download, ListTree } from 'lucide-react'
import { csv, delta, format, type Answer } from '../lib/ask-data'
import { useToolActions } from '../lib/tool-actions'

export default function MetricMatrix({answer}: {answer: Answer}) {
  const {metrics, rows, group, insights, count} = answer.matrix!
  const [active, setActive] = useState(0)
  const [sorted, setSorted] = useState(false)
  const [asc, setAsc] = useState(false)
  const {download, message} = useToolActions()
  const compare = answer.result?.plan.compare ?? answer.relation?.plan.compare
  const showCompare = compare && compare !== 'none'
  const period = compare === 'yoy' ? '同比' : '环比'
  const scale = Math.max(...rows.map(r => Math.abs(r.cells[active].value ?? 0)), .0001)
  const scope = answer.result?.plan
  const range = scope ? [scope.start, scope.end] : answer.relation?.window
  const list = sorted ? [...rows].sort((a, b) => {
    const x = a.cells[active].value, y = b.cells[active].value
    return x == null || y == null ? Number(x == null) - Number(y == null) : (asc ? x-y : y-x)
  }) : rows
  function select(i: number) {
    setAsc(sorted && active === i ? !asc : false)
    setActive(i)
    setSorted(true)
  }
  function exportData() {
    const headings = [group, ...metrics.flatMap(m => [
      m.label + '（' + m.unit + '）', ...(showCompare ? ['对比期' + m.label, m.label + period + (m.unit === '%' ? '（百分点）' : '（%）')] : []),
    ])]
    const body = [{label: '合计', cells: metrics}, ...list].map(r =>
      [r.label, ...r.cells.flatMap(c => [c.value, ...(showCompare ? [c.before, c.change] : [])])])
    download(csv({ headings, body }), (answer.routing?.name ?? '') + '-指标对比.csv', 'text/csv;charset=utf-8')
  }
  function exportReport() {
    const lines = ['# ' + answer.routing?.name + ' · 多指标分析', '', range?.join(' 至 ') ?? '全部时间', '',
      ...metrics.map(m => '- ' + m.label + '　' + format(m.value, m.unit) + (showCompare ? '　' + period + ' ' +
        delta(m.change, m.key, m.unit) : '') + '（' + m.formula + '）'), '',
      ...insights, '', ...list.map(r => '- ' + r.label + '　' + r.cells.map((c, i) => metrics[i].label + ' ' +
        format(c.value, metrics[i].unit)).join('　')), '',
      ...(answer.report?.steps ?? answer.relation?.steps ?? []).map(s => '## ' + s.title + '\n' + s.text),
      '', ...(answer.report?.notes ?? answer.relation?.notes ?? []), '', ...(answer.routing?.tables ?? [])]
    download(lines.join('\n'), answer.routing?.name + '-多指标报告.md', 'text/markdown;charset=utf-8')
  }

  return <section className="amx" aria-label="多指标对比">
    <header><h3>指标对比</h3><span>{range?.join(' 至 ')}</span>
      <button onClick={exportData}><Download size={13} />导出对比</button>
      <button onClick={exportReport}>下载 Markdown</button>
    </header>
    {message && <p role="status">{message}</p>}
    <div className="amx-cards">{metrics.map((m, i) =>
      <button key={m.key} data-active={i === active} aria-pressed={i === active} disabled={!rows.length}
        title={m.formula} onClick={() => select(i)}>
        <span>{m.label}<small>{m.unit}</small></span>
        <strong>{m.value == null ? '—' : format(m.value, m.unit).slice(0, m.unit ? -m.unit.length : undefined)}</strong>
        {showCompare && <span data-dir={Math.sign(m.change ?? 0)}>{period} {delta(m.change, m.key, m.unit)}</span>}
      </button>)}</div>
    {count > rows.length && <p className="amx-count">共 {count} 组，当前显示 {rows.length} 组。排序只影响已显示的行，合计覆盖全部分组。</p>}
    {!!rows.length && <div className="amx-scroll" tabIndex={0} aria-label="按指标查看各分组">
      <table>
        <thead><tr><th>{group}</th>{metrics.map((m, i) => <th key={m.key} aria-sort={active === i && sorted ?
          (asc ? 'ascending' : 'descending') : 'none'}><button onClick={() => select(i)}>{m.label}
          {active === i && sorted && (asc ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</button></th>)}</tr></thead>
        <tbody>{list.map((r, idx) => <tr key={r.label + idx}><th scope="row">{r.label}</th>
          {r.cells.map((c, i) => <td key={metrics[i].key} data-active={active === i}
            title={showCompare ? '对比期 ' + format(c.before, metrics[i].unit) : undefined}>
            {active === i && <i style={{width: 100 * Math.abs(c.value ?? 0) / scale + '%'}} />}
            <span>{format(c.value, metrics[i].unit)}</span>
            {showCompare && <small data-dir={Math.sign(c.change ?? 0)}>{delta(c.change, metrics[i].key, metrics[i].unit)}</small>}
          </td>)}</tr>)}</tbody>
      </table>
    </div>}
    {!!insights.length && <section className="amx-notes"><h3><ListTree size={16} />联合分析</h3>
      {insights.map((s, i) => <p key={i}>{s}</p>)}</section>}
    <details><summary>计算口径与对比期</summary>{metrics.map(m => <p key={m.key}>
      <strong>{m.label}</strong> · {m.formula}{showCompare && ' · 对比期 ' + format(m.before, m.unit)}</p>)}</details>
  </section>
}
