import { useEffect, useState } from 'react'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { delta, explore, format, type Catalog, type Exploration, type Result } from '../lib/ask-data'
import './AskOverview.css'

const metrics = ['sales', 'orders', 'units', 'margin'] as const

function Sparkline({ series }: { series: (number | null)[] }) {
  if (series.length < 2 || series.some(n => n == null)) return null
  const values = series as number[]
  const min = Math.min(...values)
  const range = Math.max(...values) - min
  const y = (n: number) => range ? 27 - (n - min) * 23 / range : 16
  const points = values.map((n, i) => (i * 116 / (values.length - 1) + 2) + ',' + y(n)).join(' ')
  return <svg viewBox="0 0 120 32" aria-hidden="true" fill="none" preserveAspectRatio="none">
    <polygon points={'2,32 ' + points + ' 118,32'} fill="currentColor" opacity=".09" />
    <polyline points={points} stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    <circle cx="118" cy={y(values.at(-1)!)} r="2" fill="currentColor" />
  </svg>
}

type Props = { catalog: Catalog; busy: boolean; analyze: (plan: Exploration) => void }

export default function AskOverview({ catalog, busy, analyze }: Props) {
  const [period, setPeriod] = useState('year')
  const year = catalog.end.slice(0, 4)
  const [result, setResult] = useState<Result | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const from = period === 'year' ? year + '-01-01' : period === 'half' ? year + '-07-01' : catalog.end.slice(0, 7) + '-01'
  const start = from < catalog.start ? catalog.start : from
  const group = period === 'month' ? 'day' : 'month'
  const { dataset, end } = catalog

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12000)
    let active = true
    explore({ dataset, metric: 'sales', start, end, group, compare: 'yoy', filters: {} }, controller.signal)
      .then(answer => {
        if (!active) return
        if (answer.result?.total) setResult(answer.result)
        else setFailed(true)
      })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => clearTimeout(timer))
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [dataset, start, end, group, attempt])

  function load(value: string) {
    setResult(null)
    setFailed(false)
    setPeriod(value)
    setAttempt(n => n + 1)
  }

  return <section className="ask-overview" aria-label="经营速览">
    <header>
      <h3>经营速览</h3>
      <span>同比 · 点指标看{group === 'day' ? '每日' : '月度'}趋势</span>
      <select aria-label="速览时间" disabled={busy} value={period} onChange={event => load(event.target.value)}>
        <option value="year">{year} 年</option>
        {catalog.end >= year + '-07-01' && <option value="half">{year} 年下半年</option>}
        <option value="month">{year} 年 {Number(end.slice(5, 7))} 月</option>
      </select>
    </header>
    {failed ? <div className="ao-error">
      <span>暂时无法读取速览，仍可输入问题。</span>
      <button disabled={busy} onClick={() => load(period)}><RefreshCw size={14} />重试速览</button>
    </div> : <div className="ao-cards" aria-busy={!result}>
      {metrics.map(metric => {
        const [name, unit] = catalog.metrics[metric]
        const change = result?.changes?.[metric] ?? null
        const value = result?.total?.[metric] ?? null
        return <button key={metric} disabled={busy || !result} aria-label={'查看' + name + '趋势'}
          onClick={() => analyze({ dataset, metric, start, end, group, compare: 'yoy', filters: {} })}>
          <span>{name}<ArrowUpRight size={14} /></span>
          {result ? <>
            <strong>{format(value, unit)}</strong>
            <small data-sign={Math.sign(change ?? 0)}>{change == null ? '暂无同比' : delta(change, metric)}</small>
            <Sparkline series={result.rows.map(row => row.stats[metric])} />
          </> : <i aria-label="正在读取速览" />}
        </button>
      })}
    </div>}
  </section>
}
