import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChartBar, ChartColumn, ChartLine, Check, Database, Layers3, Save, Sigma, SlidersHorizontal, Table2, Trash2 } from 'lucide-react'
import { format, summarize, tableRows, type Stats } from '../lib/brief'
import { sourceLabel, type Binding, type MetricPlan, type Source } from '../lib/brief-data'
import { changeMeasure, defaultPlans, sameBinding } from '../lib/brief-metrics'
import { BriefFilters } from './BriefLibrary'
import { DimensionFields, MetricFields, MetricPlanSelect } from './BriefMetrics'
import BriefChart, { Sparkline } from './BriefChart'
import ToolIconButton from './ToolIconButton'

export function analyze(source: Source) {
  try {
    return { stats: summarize(source.data, source.binding, source.filters, true) }
  } catch (error) {
    return { error: (error as Error).message }
  }
}

type Props = {
  source: Source
  sources: Source[]
  result: ReturnType<typeof analyze>
  choose: (next: Source) => void
  update: (next: Source) => void
  savePlans: (plans: MetricPlan[]) => void
}

function SavePlan({ source, save, disabled }: { source: Source; save: Props['savePlans']; disabled: boolean }) {
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const defaults = useMemo(() => defaultPlans(source.data), [source.data])
  const duplicate = [...defaults, ...source.plans].some(plan => plan.name === name.trim())
  const saved = source.plans.find(plan => sameBinding(plan.binding, source.binding))
  return <div className="bf-plan-save">
    {saving ? <form onSubmit={e => {
      e.preventDefault()
      if (disabled || duplicate || !name.trim()) return
      save([...source.plans, { name: name.trim(), binding: source.binding }])
      setName('')
      setSaving(false)
    }}>
      <input aria-label="指标方案名称" placeholder="输入方案名称" value={name} autoFocus onChange={e => setName(e.target.value)}/>
      <button disabled={disabled || duplicate || !name.trim()}>保存</button>
      <button type="button" onClick={() => setSaving(false)}>取消</button>
      <small>{duplicate ? '已有同名方案' : '只保存维度、指标和排序，筛选条件单独管理。'}</small>
    </form> : saved ? <>
      <span role="status"><Check size={14}/>已保存到本次会话</span>
      <ToolIconButton label="删除指标方案" onClick={() => {
        if (window.confirm('删除指标方案「' + saved.name + '」？已应用的配置和稿件将保留。')) {
          save(source.plans.filter(p => p !== saved))
        }
      }}><Trash2 size={15}/></ToolIconButton>
    </> : <button disabled={disabled} onClick={() => setSaving(true)}><Save size={14}/>保存指标方案</button>}
  </div>
}

const charts = { line: { label: '折线图', icon: ChartLine }, bar: { label: '柱状图', icon: ChartColumn }, horizontal: { label: '条形图', icon: ChartBar } }

function AnalysisResults({ stats, binding, change }: { stats: Stats; binding: Binding; change: (next: Binding) => void }) {
  const [chart, setChart] = useState<keyof typeof charts>()
  const current = chart ?? (binding.dimension === '月份' && !binding.breakdown && binding.order === '原始顺序' ? 'line' : 'bar')
  const [headers, ...rows] = tableRows(stats, stats.canShare)
  const v = stats.variables
  const metrics = [
    { label: v.指标 + v.方式, result: stats.result, values: stats.series.map(p => p.value) },
    ...stats.related,
  ]
  return <section className="bf-results" aria-label="分析结果">
    <div className="bf-results-title">
      <div><h2>{stats.dimension} · {stats.metric}分析</h2>
        <small>{stats.scope}　{v.记录数} 条记录　{v.组数} 个分组</small></div>
      <select aria-label="分析排序" value={binding.order} onChange={e => change({ ...binding, order: e.target.value as Binding['order'] })}>
        <option>原始顺序</option><option>从高到低</option><option>从低到高</option>
      </select>
    </div>
    <div className="bf-analysis-cards" role="group" aria-label="选择分析主指标">
      {metrics.map((m, i) => <button key={i} aria-pressed={i === 0}
        title={i ? '将' + m.label + '设为主指标' : '当前主指标'} onClick={() => {
          if (i) change(changeMeasure(binding, binding.comparisons![i - 1].measure))
        }}>
        <span>{m.label}{i === 0 && <small>主指标</small>}</span>
        <strong>{format(m.result)}</strong>
        <Sparkline values={m.values}/>
      </button>)}
    </div>
    <div className="bf-distribution">
      <div className="bf-plot">
        <div className="bf-plot-head">
          <h3>{v.指标}{v.方式}分布</h3>
          <div role="group" aria-label="分析图表类型">
            {(Object.keys(charts) as (keyof typeof charts)[]).map(key => {
              const { label, icon: Icon } = charts[key]
              return <ToolIconButton key={key} label={label} aria-pressed={key === current} onClick={() => setChart(key)}><Icon size={16}/></ToolIconButton>
            })}
          </div>
        </div>
        <BriefChart stats={stats} block={{ id: 0, kind: 'chart', text: '', chart: current }} color="var(--accent)" page={0}/>
      </div>
      <div className="bf-finding">
        <h3>分析摘要</h3>
        <p>{v.分组分析 || '共统计 ' + v.记录数 + ' 条记录。'}</p>
        <dl>
          <div><dt><ArrowUp size={14}/>最高组 · {v.最高组}</dt><dd>{v.最高值}</dd></div>
          {stats.series.length > 1 && <div><dt><ArrowDown size={14}/>最低组 · {v.最低组}</dt><dd>{v.最低值}</dd></div>}
        </dl>
      </div>
    </div>
    <div className="bf-analysis-table">
      <h3><Table2 size={16}/>分组明细</h3>
      <div className="bf-scroll">
        <table className="bf-table" aria-label="指标分析明细">
          <thead><tr>{headers.map((label, i) => <th key={i}>{label}</th>)}</tr></thead>
          <tbody>{rows.map((row, i) => <tr key={i}>{row.map((value, j) => <td key={j}>{value}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  </section>
}

export default function BriefAnalysis({ source, sources, result, choose, update, savePlans }: Props) {
  const { binding } = source
  const [expanded, setExpanded] = useState(false)
  function change(next: Binding) { update({ ...source, binding: next }) }
  return <div className="bf-analysis">
    <aside aria-label="分析配置" className={expanded ? 'expanded' : ''}>
      <div className="bf-head"><Database size={16}/>分析数据集<small>{sourceLabel(source)} · {source.data.rows.length} 条</small></div>
      <select aria-label="分析数据集" value={source.id} onChange={e => choose(sources.find(s => s.id === Number(e.target.value))!)}>
        {sources.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}
      </select>
      <MetricPlanSelect source={source} binding={binding} change={change} explicit/>
      <button className="bf-expand-metrics" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <SlidersHorizontal size={15}/>{expanded ? '收起配置' : '调整维度、指标与筛选'}
      </button>
      <SavePlan source={source} save={savePlans} disabled={!!result.error}/>
      <div className="bf-analysis-section">
        <div className="bf-head"><Layers3 size={16}/>维度</div>
        <DimensionFields source={source} binding={binding} change={change}/>
      </div>
      <div className="bf-analysis-section">
        <div className="bf-head"><Sigma size={16}/>指标<small>{1 + (binding.comparisons?.length ?? 0)} / 3</small></div>
        <MetricFields source={source} binding={binding} change={change}/>
      </div>
      <BriefFilters source={source} update={update} count={result.stats?.variables.记录数}/>
    </aside>
    {result.stats ? <AnalysisResults stats={result.stats} binding={binding} change={change}/> :
      <div className="bf-empty" role="alert"><ChartColumn size={34}/><p>{result.error}</p></div>}
  </div>
}
