import { useEffect, useRef, useState } from 'react'
import { ChartNoAxesCombined, ChevronLeft, ChevronRight, Download, FileChartColumn, Printer, X } from 'lucide-react'
import { delta, format, type Answer, type Catalog, type Observation, type Study } from '../lib/ask-data'
import { useToolActions } from '../lib/tool-actions'
import printCss from './AskStudy.css?inline'
import './AskStudy.css'

type Props = { answer: Answer; catalog: Catalog; question: string; study: Study }
const objectives = { change: '经营变化', decline: '下滑排查', growth: '增长来源', mix: '结构分布' }
const sections = { trend: '趋势', segment: '拆分', detail: '下钻', contrast: '反向核验' }
const serial = (i: number) => String(i + 1).padStart(2, '0')
const compact = (n: number) => Math.abs(n) >= 1e8 ? (n / 1e8).toFixed(2) + '亿' :
  Math.abs(n) >= 1e4 ? (n / 1e4).toFixed(1) + '万' : Number(n.toFixed(2)).toLocaleString('zh-CN')

function Trend({ event }: { event: Observation }) {
  const { points, unit, highlight } = event
  const values = points.flatMap(p => [p.value, p.before]).filter(v => v != null)
  const high = Math.max(...values), low = Math.min(...values)
  const pad = (high - low) * .1 || Math.abs(high) * .1 || 1
  const start = low >= 0 ? Math.max(0, low - pad) : low - pad
  const end = high + pad
  const x = (i: number) => 89 + 486 * (points.length === 1 ? .5 : i / (points.length - 1))
  const y = (v: number) => 180 - (v - start) / (end - start) * 160
  const marks = [...new Set([0, Math.floor((points.length - 1) / 3), Math.round((points.length - 1) * 2 / 3), points.length - 1])]
  function line(key: 'value' | 'before') {
    return points.map((p, i) => p[key] == null ? '' :
      (points[i-1]?.[key] == null ? 'M' : 'L') + x(i) + ' ' + y(p[key])).join(' ')
  }
  return <svg className="study-plot" viewBox="0 0 620 222" role="img" aria-label={event.name + '走势。' + event.takeaway}>
    {[0, 1, 2, 3, 4].map(i => {
      const v = start + (end - start) * i / 4
      return <g key={i}><text x="76" y={y(v) + 4} textAnchor="end">{compact(v)}</text>
        <path d={'M87 ' + y(v) + 'H580'} stroke="var(--st-line)" strokeDasharray="3 4" /></g>
    })}
    {marks.map(i => <text key={i} x={x(i)} y="207" textAnchor="middle">{points[i].label}</text>)}
    {(['before', 'value'] as const).map(key => <g key={key} fill={key === 'before' ? 'var(--st-gray)' : 'var(--st-teal)'}>
      <path d={line(key)} stroke={key === 'before' ? 'var(--st-gray)' : 'var(--st-teal)'} strokeLinejoin="round"
        strokeWidth={key === 'before' ? 2 : 3.4} strokeDasharray={key === 'before' ? '6 5' : undefined} fill="none" />
      {points.map((p, i) => p[key] != null && <circle key={i} cx={x(i)} cy={y(p[key])}
        r={p.label === highlight && key === 'value' ? 6 : points.length <= 36 ? 3 : 1.6}
        stroke="var(--st-surface)" strokeWidth={points.length <= 36 ? 1.2 : 0}>
        <title>{p.label} · {key === 'value' ? '本期' : '对比期'} {format(p[key], unit)}</title>
      </circle>)}
    </g>)}
  </svg>
}

function Ranks({ event }: { event: Observation }) {
  const { points, unit } = event
  const top = points.slice(0, 7)
  const highlighted = points.find(p => p.label === event.highlight)
  if (highlighted && !top.includes(highlighted)) top.push(highlighted)
  const values = top.flatMap(p => [p.value, p.before]).filter(v => v != null)
  const lo = Math.min(...values, 0), hi = Math.max(...values, 0)
  const pos = (n: number) => 100 * (n - lo) / (hi - lo || 1)
  return <div className="study-ranks">
    {top.map((p, i) => <div key={i} data-mark={p.label === event.highlight}>
      <span>{p.label ?? '未匹配'}</span>
      <div>{(['value', 'before'] as const).map(key => p[key] != null &&
        <i key={key} data-bar={key} style={{ left: Math.min(pos(p[key]), pos(0)) + '%', width: Math.abs(pos(p[key]) - pos(0)) + '%' }} />)}
        {lo < 0 && <b style={{left: pos(0) + '%'}} />}
      </div>
      <strong>{format(p.value, unit)}{p.before != null && <small>{format(p.before, unit)}</small>}</strong>
    </div>)}
    {points.length > top.length && <small>展示前 7 组及重点分组，共 {points.length} 组</small>}
  </div>
}

function Evidence({ event, index }: { event: Observation; index: number }) {
  return <section className="study-event">
    <div className="study-label"><span>{serial(index)} / {sections[event.kind]}</span><strong>{event.title}</strong></div>
    <p className="study-why">{event.trigger}</p>
    <div className="study-legend"><span>{event.name}{event.unit && '（' + event.unit + '）'}</span>
      <span>本期</span>{event.points.some(p => p.before != null) && <span>对比期</span>}</div>
    {event.kind === 'trend' ? <Trend event={event} /> : <Ranks event={event} />}
    <p className="study-caption">{event.takeaway}</p>
  </section>
}

function reportData({ answer: a, catalog, study }: Props) {
  const r = a.relation, data = a.result
  const name = a.routing?.name ?? catalog.name
  const range = r?.window ?? (data ? [data.plan.start, data.plan.end] : [])
  const baseline = r?.baseline ?? data?.period
  const filters = r ? Object.values(r.plan.filters) : Object.values(data?.plan.filters ?? {}).flat()
  const compare = (r?.plan.compare ?? data?.plan.compare) === 'previous' ? '环比' : '同比'
  const key = data?.plan.metric ?? ''
  const single = r ? { key: r.plan.measure, label: r.name, value: r.total, unit: r.unit, before: r.previous,
    change: r.change, formula: r.plan.measure + ' · ' + r.plan.aggregation } :
    { key, label: catalog.metrics[key][0], unit: catalog.metrics[key][1], formula: catalog.metrics[key][2],
      value: data?.total?.[key] ?? null, before: data?.previous?.[key] ?? null, change: data?.change ?? null }
  const metrics = a.matrix?.metrics ?? [single]
  const current = metrics[0]
  const focus = study.focus
  const title = name + ' · ' + objectives[study.mode] + (study.mode === 'decline' ? '' : '分析')
  const lead = current.label + ' ' + format(current.value, current.unit) +
    (current.change != null ? '，' + compare + ' ' + delta(current.change, current.key, current.unit) : '') + '。'
  const note = focus.axis ? '按' + focus.axis + '看，' + focus.finding : ''
  const contrast = study.events.find(e => e.kind === 'contrast')
  const detail = study.events.find(e => e.kind === 'detail')
  const summary = lead + note + (contrast ? ' ' + contrast.takeaway :
    detail && focus.label ? ' 在「' + focus.label + '」内，' + detail.takeaway : '')
  const facts = [range?.join(' 至 ') || '全部时间', ...filters, metrics.length + ' 项指标', (r?.trace ?? data?.trace ?? []).length + ' 次查询']
  const checks = r?.checks ?? a.report?.checks ?? 0
  const next = [...new Set([...study.next, ...(a.report?.next ?? [])])]
  const notes = r?.notes ?? a.report?.notes ?? []
  return { name, title, summary, facts, compare, metrics, baseline, checks, next, notes }
}

function Paper(props: Props) {
  const { study, answer, question } = props
  const { title, summary, facts, compare, metrics, baseline, checks, next, notes } = reportData(props)
  const findings = answer.matrix?.insights ?? []
  const demo = answer.relation ? answer.routing?.tables.every(t => t.startsWith('bf_ask_rel_')) : props.catalog.simulated
  return <div className="study-paper">
    <div className="study-mast"><b>智能问数</b><span>经营分析报告{demo && ' · 模拟数据'}</span><span>{checks ? checks + ' 项核对通过' : '独立计算合计'}</span></div>
    <h1>{title}</h1>
    <p className="study-period">{facts.map(f => <span key={f}>{f}</span>)}</p>
    <p className="study-question">{question}</p>
    <div className="study-summary"><h2>核心发现</h2><p>{summary}</p>
      {findings.slice(0, 2).map(line => <p key={line}>{line}</p>)}</div>
    <h2>指标全景</h2>
    <p className="study-period">{baseline ? '对比期 ' + baseline.join(' 至 ') : '没有完整对比期，缺失值以横线表示。'}</p>
    <div className="study-numbers">{metrics.map(m => <div key={m.key}>
      <span>{m.label}　{m.unit}</span><strong>{m.value == null ? '—' : format(m.value, m.unit).slice(0, m.unit ? -m.unit.length : undefined)}</strong>
      {baseline && <small data-down={(m.change ?? 0) < 0}>{compare} {delta(m.change, m.key, m.unit)}</small>}
    </div>)}</div>
    {study.events.length > 0 && <><h2 className={metrics.length >= 8 ? 'study-break' : ''}>分析路径与证据</h2>
      <div className="study-route">{study.events.map((event, i) =>
        <span key={i}>{serial(i)}　{event.title}</span>)}</div></>}
    <div className="study-grid">{study.events.map((event, i) => <Evidence key={i} event={event} index={i}/>)}</div>
    <section className="study-close"><h2>结论与后续核查</h2>
      <p>{study.stop}</p>
      {next.map(s => <p key={s}>{s}</p>)}
      {notes.map(s => <p className="study-why" key={s}>{s}</p>)}
      <p className="study-why">各维度可能重叠。分组差异和量价拆分仅用于定位变化，不能证明因果。</p>
    </section>
    <h2>数据与口径</h2>
    <div className="study-defs">{metrics.map(m => <div key={m.key}><strong>{m.label}</strong><span>{m.formula}</span>
      <span>{baseline ? '对比期 ' + format(m.before, m.unit) : m.unit}</span></div>)}</div>
    <p className="study-why">{answer.result?.source === 'sqlite' ? 'SQLite' : 'MySQL'}
      {demo && ' · 模拟数据'}
      {' · '}{answer.routing?.tables.join(' / ')}</p>
    {answer.relation?.links.map((link, i) => <p key={i} className="study-why">{link.child} → {link.parent}　
      {link.pairs.map(pair => pair.join(' = ')).join('、')}　{link.source === 'foreign' ? '外键' : '匹配推断'}</p>)}
  </div>
}

export default function AskStudy(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState(0)
  const {download, message} = useToolActions()
  const { study } = props
  const { title, summary } = reportData(props)
  const count = study.events.length
  useEffect(() => {
    // 原生模态框位于顶层，直接分页会裁去滚动视口以外的内容。
    const copy = document.createElement('div')
    copy.className = 'study-print-copy'
    function prepare() {
      const paper = dialog.current?.querySelector('.study-paper')
      if (!paper || !dialog.current?.open) return
      copy.replaceChildren(paper.cloneNode(true))
      document.body.append(copy)
    }
    function clear() { copy.remove() }
    window.addEventListener('beforeprint', prepare)
    window.addEventListener('afterprint', clear)
    return () => {
      clear()
      window.removeEventListener('beforeprint', prepare)
      window.removeEventListener('afterprint', clear)
    }
  }, [])
  function exportHtml() {
    const rendered = dialog.current?.querySelector('.study-paper')
    if (!rendered) return
    const html = ['<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;">',
      '<title>智能问数 · 分析报告</title><style>', printCss, '</style></head><body class="study-offline">',
      rendered.outerHTML, '</body></html>'].join('')
    download(html, title.replace(/[\\/:*?"<>|]/g, '-') + '.html', 'text/html;charset=utf-8')
  }
  return <section className="study-stage" aria-label="图文分析报告">
    <div className="study-tools">
      <h3><FileChartColumn size={18} />图文分析报告</h3>
      <button onClick={() => dialog.current?.showModal()}>查看完整报告</button>
      <button onClick={exportHtml}><Download size={14} />下载图文报告</button>
    </div>
    <p className="study-lead">{summary}</p>
    {count > 0 && <>
      <div className="study-nav"><ChartNoAxesCombined size={15} />分析路径　{index + 1} / {count}
        <button aria-label="上一步分析" disabled={index === 0} onClick={() => setIndex(index-1)}><ChevronLeft size={15}/></button>
        <select aria-label="查看分析步骤" value={index} onChange={e => setIndex(Number(e.target.value))}>
          {study.events.map((event,i) => <option key={i} value={i}>{serial(i)} · {event.title}</option>)}
        </select>
        <button aria-label="下一步分析" disabled={index === count-1} onClick={() => setIndex(index+1)}><ChevronRight size={15}/></button>
      </div>
      <div aria-live="polite"><Evidence event={study.events[index]} index={index}/></div>
    </>}
    <p className="study-why">{study.stop}</p>
    {message && <p role="status">{message}</p>}
    <dialog ref={dialog} className="study-dialog" aria-label="完整图文报告">
      <div className="study-tools">
        <h3>报告预览</h3>
        <button onClick={() => window.print()}><Printer size={15}/>打印</button>
        <button onClick={exportHtml}><Download size={14}/>下载 HTML</button>
        <button aria-label="关闭报告" onClick={() => dialog.current?.close()}><X size={16}/></button>
      </div>
      <Paper {...props} />
    </dialog>
  </section>
}
