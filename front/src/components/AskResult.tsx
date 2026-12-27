import { useState } from 'react'
import { ChartNoAxesCombined, CodeXml, Copy, Download, Table2 } from 'lucide-react'
import {
  csv, delta, drillOptions, engineNames, format, table, type Answer, type Catalog,
  type Exploration, type Group, type Plan, type Result, type Row, type Selection,
} from '../lib/ask-data'
import { useToolActions } from '../lib/tool-actions'
import './AskResult.css'
import AskReport from './AskReport'

type Interactive = { rows: Row[]; unit: string; selected: number; select: (n: number) => void }
type Actions = { analyze: (next: Exploration) => void; verify: (selection: Selection) => void; busy: boolean }
export type ChartView = { detail: boolean; bars?: boolean; selected?: number }
type ChartSettings = { view: ChartView; update: (view: ChartView) => void }

function Trend({ rows, unit, selected, select }: Interactive) {
  const [hover, setHover] = useState<number | null>(null)
  const index = hover ?? selected
  const active = rows[index]
  const peak = Math.max(1, ...rows.flatMap(r => [r.value ?? 0, r.before ?? 0]))
  const step = 10 ** (Math.floor(Math.log10(peak)) - 1)
  const max = Math.ceil(peak * 1.06 / step) * step
  const x = (i: number) => 100 * i / (rows.length - 1)
  const y = (n: number) => 100 - n / max * 100
  function path(key: 'value' | 'before') {
    return rows.map((row, i) => {
      const n = row[key]
      return n == null ? '' : (rows[i - 1]?.[key] == null ? 'M' : 'L') + x(i) + ' ' + y(n)
    }).join(' ')
  }
  const labels = [0, .25, .5, .75, 1].map(n => Math.round(n * (rows.length - 1)))
  return (
    <div className="ask-trend">
      <div className="ask-legend" aria-live="polite">
        <strong>{active.label}</strong>
        <span>本期 {format(active.value, unit)}</span>
        {active.before != null && <span>对比期 {format(active.before, unit)}</span>}
      </div>
      <div className="ask-plot">
        {[1, .75, .5, .25, 0].map(tick => (
          <small key={tick} style={{ bottom: tick * 100 + '%' }}>
            {tick && max >= 10000 ? (max * tick / 10000).toFixed(1) + '万' : +(max * tick).toFixed(1)}
          </small>
        ))}
        <svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
          <defs>
            <linearGradient id="ask-area" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".26" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path d={path('value') + ' L100 100 H0 Z'} fill="url(#ask-area)" />
          <path d={path('before')} stroke="var(--violet)" strokeWidth="1.8" strokeDasharray="5 4" />
          <path d={path('value')} stroke="currentColor" strokeWidth="2.4" />
        </svg>
        <i style={{ left: x(index) + '%' }}>
          {active.before != null && <b className="ask-peer" style={{ top: y(active.before) + '%' }} />}
          {active.value != null && <b style={{ top: y(active.value) + '%' }} />}
        </i>
        {[...new Set(labels)].map(i => (
          <span key={i} style={{ left: x(i) + '%' }}>{rows[i].label.length === 7 && rows[0].label.slice(0, 4) !== rows.at(-1)!.label.slice(0, 4)
            ? rows[i].label.slice(2) : rows[i].label.slice(5)}</span>
        ))}
        <input aria-label="查看趋势数据点" type="range" min={0} max={rows.length - 1} value={selected}
          aria-valuetext={rows[selected].label + ' ' + format(rows[selected].value, unit)}
          onChange={event => { setHover(null); select(Number(event.target.value)) }}
          onPointerLeave={() => setHover(null)}
          onPointerMove={event => {
            if (event.pointerType !== 'mouse') return
            const rect = event.currentTarget.getBoundingClientRect()
            const position = (event.clientX - rect.left) / rect.width
            setHover(Math.round(Math.max(0, Math.min(1, position)) * (rows.length - 1)))
          }} />
      </div>
    </div>
  )
}

const colors = ['var(--accent)', 'var(--violet)', 'var(--amber)', 'var(--mint)', 'var(--pink)']

function Shares({ rows, unit, selected: chosen, select }: Interactive) {
  const [hover, setHover] = useState<number | null>(null)
  const index = hover ?? chosen
  const selected = rows[index]
  const total = rows.reduce((sum, row) => sum + row.value!, 0)
  let start = 0
  return (
    <div className="ask-shares" onPointerLeave={() => setHover(null)}>
      <div className="ask-ring">
        <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
          {rows.map(({ label, value }, i) => {
            const fraction = value! / total * 100
            const offset = start
            start += fraction
            return <circle key={label} cx="60" cy="60" r="50" pathLength="100" stroke={colors[i]}
              strokeDashoffset={-offset} strokeDasharray={Math.max(.01, fraction - .65) + ' 100'}
              strokeWidth={i === index ? 15 : 10} opacity={i === index ? 1 : .68}
              onPointerEnter={() => setHover(i)} onClick={() => select(i)} />
          })}
        </svg>
        <div aria-live="polite"><span>{selected.label}</span><strong>{format(selected.share, '%')}</strong></div>
      </div>
      <div>{rows.map((row, i) => (
        <button key={row.label} aria-pressed={i === chosen} onFocus={() => setHover(null)}
          onPointerEnter={() => setHover(i)} onClick={() => select(i)}>
          <i style={{ background: colors[i] }} />{row.label}
          <strong>{format(row.value, unit)}</strong><span>{format(row.share, '%')}</span>
        </button>
      ))}</div>
    </div>
  )
}

function Bars({ rows, metric, unit, compare, selected, select }: Interactive & {
  metric: Plan['metric']; compare: Plan['compare']
}) {
  const max = Math.max(1, ...rows.flatMap(row => [row.value ?? 0, row.before ?? 0]))
  return (
    <div className="ask-bars">
      {rows.map((row, i) => (
        <div key={row.label}>
          <button aria-pressed={i === selected} onClick={() => select(i)}
            aria-label={'选择' + row.label + '，' + format(row.value, unit)}>{row.label}</button>
          <i>
            <b style={{ width: (row.value ?? 0) / max * 100 + '%' }} />
            {row.before != null && <em style={{ left: row.before / max * 100 + '%' }}
              title={'对比期 ' + format(row.before, unit)} />}
          </i>
          <strong>{format(row.value, unit)}</strong>
          {compare !== 'none'
            ? <small data-sign={Math.sign(row.change ?? 0)}>{delta(row.change, metric, unit)}</small>
            : row.share != null && <small>{format(row.share, '%')}</small>}
        </div>
      ))}
    </div>
  )
}

function Drill({ catalog, plan, group, points, busy, analyze, verify }: Actions & {
  catalog: Catalog; plan: Plan; group: Group; points: Interactive
}) {
  const { rows, selected, select, unit } = points
  const row = rows[selected]
  const actions = drillOptions(plan, group, row)
  return <section className="ask-drill" aria-label="深入分析">
    <div>
      {group === 'total' ? <span>合计</span> :
        <select aria-label="选中分组" value={selected} onChange={event => select(Number(event.target.value))}>
          {rows.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
        </select>}
      <strong>{format(row.value, unit)}</strong>
      {row.change != null && <span data-sign={Math.sign(row.change)}>
        {plan.compare === 'previous' ? '环比' : '同比'} {delta(row.change, plan.metric, unit)}
      </span>}
      <button disabled={busy} aria-haspopup="dialog" onClick={() => verify({ group, label: row.label })}>
        <Table2 size={14} />核对这组
      </button>
    </div>
    {!!actions.length && <div>
      <span>继续拆分</span>
      {actions.map(next => <button key={next.group} disabled={busy} onClick={() => analyze(next)}>
        {next.group === 'day' ? '按天' : next.group === 'month' ? '按月' : '按' + catalog.groups[next.group]}
      </button>)}
    </div>}
  </section>
}

function Chart({ catalog, result, view, update, ...actions }: Actions & ChartSettings & { catalog: Catalog; result: Result }) {
  const { plan, total } = result
  const unit = catalog.metrics[plan.metric][1]
  const split = view.detail && result.breakdown
  const group = split ? split.dimension : plan.group
  const rows = split ? split.rows : result.rows
  const timeline = (group === 'month' || group === 'day') && plan.sort === 'default' && rows.length > 1
  // 排名截取、下钻缺少可比组时，不能把部分数据重新归一化成整环。
  const parts = group in catalog.dimensions && rows.length > 1 && rows.length <= colors.length &&
    (split || rows.length === result.count) && rows.every(row => row.share != null && row.value != null && row.value > 0) &&
    Math.abs(rows.reduce((sum, row) => sum + row.share!, 0) - 100) <= rows.length * .005
  const bars = view.bars ?? (!timeline && !(parts && plan.compare === 'none'))
  const selected = view.selected ?? (timeline ? rows.length - 1 : 0)
  const points = { rows, selected, select: (index: number) => update({ ...view, selected: index }), unit }
  const drill = <Drill {...actions} catalog={catalog} plan={plan} group={group} points={points} />
  if (group === 'total' && total) {
    return <>
      <dl className="ask-stats">
        {Object.entries(catalog.metrics).map(([key, [name, suffix]]) => (
          <div key={key}><dt>{name}</dt><dd>{format(total[key as keyof typeof total], suffix)}</dd></div>
        ))}
      </dl>
      {drill}
    </>
  }
  return <>
    <div className="ask-visual-options">
      <span>{catalog.groups[group]} · {catalog.metrics[plan.metric][0]}（{unit}）</span>
      {rows.length > 1 && <span className="ask-select-hint">{timeline && !bars ? '点击选点' : '点击选组'}</span>}
      {bars && plan.compare !== 'none' && rows.some(r => r.before != null) &&
        <span className="ask-peer-mark">对比期</span>}
      {(timeline || parts) && <div role="group" aria-label="图形样式">
        <button onClick={() => update({ ...view, bars: false })} aria-pressed={!bars}>{timeline ? '折线' : '占比'}</button>
        <button onClick={() => update({ ...view, bars: true })} aria-pressed={bars}>条形</button>
      </div>}
    </div>
    {bars ? <Bars {...points} metric={plan.metric} compare={plan.compare} /> :
      timeline ? <Trend {...points} /> : <Shares {...points} />}
    {drill}
  </>
}

const tabs = [
  { name: '图表', icon: ChartNoAxesCombined },
  { name: '明细', icon: Table2 },
  { name: '查询依据', icon: CodeXml },
]

export default function AskResult({ catalog, answer, view, update, ...actions }: Actions & ChartSettings & { catalog: Catalog; answer: Answer }) {
  const [tab, setTab] = useState('图表')
  const { detail } = view
  const { message, failed, download, copy, reset } = useToolActions()
  const result = answer.result!
  const { plan, breakdown, total } = result
  const group = detail && breakdown ? breakdown.dimension : plan.group
  const rows = detail && breakdown ? breakdown.rows : result.rows
  const data = table(catalog, group, rows, plan)
  const [name, unit, definition] = catalog.metrics[plan.metric]
  const scope = [plan.start + ' 至 ' + plan.end, ...Object.values(plan.filters).flat()]
  const compare = plan.compare === 'yoy' ? '同比' : '环比'
  return (
    <article className="ask-result" aria-label="分析结果">
      <p className="ask-scope">{scope.join(' · ')} · {catalog.groups[group]}</p>
      {total && <div className="ask-kpi">
        <div>
          <span>{name}{plan.limit && result.count > result.rows.length ? '（全部分组）' : ''}</span>
          <strong>{format(total[plan.metric], unit)}</strong>
        </div>
        {result.period && <>
          <div><span>对比期{name}</span><strong>{format(result.previous?.[plan.metric] ?? null, unit)}</strong></div>
          <div><span>{compare}变化</span>
            <strong data-sign={Math.sign(result.change ?? 0)}>{delta(result.change, plan.metric, unit)}</strong>
          </div>
        </>}
      </div>}
      {answer.report ? <AskReport catalog={catalog} result={result} report={answer.report} analyze={actions.analyze} busy={actions.busy} /> :
        <div className="ask-insights">{answer.insights?.map(line => <p key={line}>{line}</p>)}</div>}
      <div className="ask-tabs">
        {tabs.map(({ name, icon: Icon }) => (
          <button key={name} aria-pressed={name === tab} onClick={() => { reset(); setTab(name) }}><Icon size={15} />{name}</button>
        ))}
        <button className="ask-download" disabled={!rows.length} title="下载当前结果 CSV"
          onClick={() => download(csv(data), name + '-' + catalog.groups[group] + '-' + plan.end + '.csv', 'text/csv;charset=utf-8')}>
          <Download size={15} />CSV
        </button>
      </div>
      {message && <p role="status" className={failed ? 'error' : 'tool-feedback'}>{message}</p>}
      {tab !== '查询依据' && !!rows.length && <>
        {(breakdown || tab === '明细' || result.count > rows.length) && <div className="ask-chart-title">
          {breakdown
            ? <select aria-label="选择分析结果" value={detail ? 'detail' : 'main'}
                onChange={event => { reset(); update({ detail: event.target.value === 'detail' }) }}>
                <option value="main">原始查询</option>
                <option value="detail">按{catalog.groups[breakdown.dimension]}下钻</option>
              </select>
            : null}
          <span>{rows.length} 组{!detail && result.count > rows.length ? ' / 共 ' + result.count + ' 组' : ''}
            {plan.compare !== 'none' && ' · ' + compare}
          </span>
        </div>}
        {tab === '图表' ? <Chart key={detail ? 'split' : 'main'} {...actions} result={result} view={view} update={update} catalog={catalog} /> :
          <div className="ask-table" tabIndex={0}>
            <table aria-label="问数结果明细">
              <thead><tr>{data.headings.map(item => <th key={item}>{item}</th>)}</tr></thead>
              <tbody>{data.body.map(row => <tr key={row[0]}>{row.map((cell, i) =>
                <td key={i}>{typeof cell === 'number' ? cell.toLocaleString('zh-CN') : cell ?? '—'}</td>)}</tr>)}</tbody>
            </table>
          </div>}
      </>}
      {tab === '查询依据' && <div className="ask-trace">
        <p>{engineNames[answer.engine]} · {result.source === 'mysql' ? 'MySQL' : 'SQLite'} · 只读查询 {result.trace.length} 次</p>
        <p>{name}按「{definition}」计算。金额统一按分汇总后换算为元。占比和合计均按排名截取前的全部分组计算。</p>
        {result.period && <p>合计对比期为 {result.period.join(' 至 ')}。
          {plan.compare === 'previous' && ['day', 'month'].includes(plan.group) &&
            '趋势中的各点按相邻自然' + (plan.group === 'month' ? '月' : '日') + '比较。'}</p>}
        <details><summary>结构化计划</summary><pre>{JSON.stringify(plan, null, 2)}</pre></details>
        {result.trace.map(({ sql, params }, index) => (
          <div key={index}>
            <header><strong>SQL {index + 1}</strong>
              <button onClick={() => copy(sql)} aria-label={'复制 SQL ' + (index + 1)}><Copy size={14} />复制语句</button>
            </header>
            <pre>{sql}</pre><p>参数　{params.join('，')}</p>
          </div>
        ))}
      </div>}
    </article>
  )
}
