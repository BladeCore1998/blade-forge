import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight, BookOpen, Check, Clapperboard, Coffee, Database,
  Library, Mountain, Search, SlidersHorizontal, X, Croissant, Settings2, Workflow,
} from 'lucide-react'
import { buildQuestion, questionSets, type QuestionParts } from '../lib/ask-questions'
import type { Catalog, Catalogs, Dataset, Group, Metric } from '../lib/ask-data'
import './AskQuestions.css'

type Actions = { catalog: Catalog; choose: (question: string, send?: boolean) => void }
type ToolbarProps = Actions & {
  catalogs: Catalogs
  busy: boolean
  usingTables: boolean
  onSwitch: (dataset: Dataset) => void
  manage: () => void
  relations: () => void
}

const icons: Record<string, typeof Database> = { outdoor: Mountain, coffee: Coffee, cinema: Clapperboard, books: BookOpen, bakery: Croissant }
const periods = ['今年', '去年', '上半年', '下半年', '第一季度', '第二季度', '第三季度', '第四季度', '本月', '上月', '近 30 天', '近 7 天']
const dimensions = ['region', 'channel', 'category'] as const

function Builder({ catalog, choose }: Actions) {
  const [parts, setParts] = useState<QuestionParts>({ period: '今年', metric: 'sales', group: 'month', compare: '', filters: {} })
  const question = buildQuestion(catalog, parts)
  const daily = parts.group === 'day'
  const groupOptions = { total: '合计', month: '按月趋势', day: '按天趋势',
    region: '按' + catalog.groups.region + '排名', channel: '按渠道排名', category: '按' + catalog.groups.category + '排名' }
  return <div className="aq-builder">
    <div>
      <label>时间范围<select value={parts.period} onChange={event => {
        const period = event.target.value
        setParts({ ...parts, period, compare: period === '去年' ? '' : parts.compare })
      }}>
        {periods.map((period, i) => <option disabled={daily && i < 8} key={period}>{period}</option>)}
      </select></label>
      <label>统计指标<select value={parts.metric} onChange={event => setParts({ ...parts, metric: event.target.value as Metric,
        extras: parts.extras?.filter(k => k !== event.target.value) })}>
        {Object.entries(catalog.metrics).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
      <label>分析方式<select value={parts.group} onChange={event => {
        const group = event.target.value as Group
        const period = group === 'day' && periods.indexOf(parts.period) < 8 ? '近 30 天' : parts.period
        setParts({ ...parts, group, period })
      }}>
        {Object.entries(groupOptions).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </select></label>
      <label>比较方式<select value={parts.compare} disabled={parts.period === '去年'}
        onChange={event => setParts({ ...parts, compare: event.target.value })}>
        <option value="">不对比</option><option>同比</option><option>环比</option>
      </select></label>
    </div>
    <h3>同时查看 <small>已选 {(parts.extras?.length ?? 0) + 1} 项</small></h3>
    <div className="aq-more">
      <button onClick={() => setParts({...parts, extras: Object.keys(catalog.metrics).filter(k => k !== parts.metric)})}>全选指标</button>
      <button onClick={() => setParts({...parts, extras: []})}>仅主指标</button>
    </div>
    <div className="aq-more">{Object.entries(catalog.metrics).filter(([key]) => key !== parts.metric).map(([key, [name]]) =>
      <button key={key} aria-pressed={!!parts.extras?.includes(key)}
        onClick={() => setParts({...parts, extras: parts.extras?.includes(key) ?
          parts.extras.filter(k => k !== key) : [...(parts.extras ?? []), key]})}>{name}</button>)}</div>
    <h3>筛选条件</h3>
    <div className="aq-criteria">{dimensions.map(key => (
      <label key={key}>{catalog.groups[key]}<select disabled={parts.group === key}
        value={parts.group === key ? '' : parts.filters[key] ?? ''}
        onChange={event => setParts({ ...parts, filters: { ...parts.filters, [key]: event.target.value } })}>
        <option value="">全部</option>
        {catalog.dimensions[key].map(value => <option key={value}>{value}</option>)}
      </select></label>
    ))}</div>
    <section><span>问题预览</span><p aria-live="polite">{question}</p></section>
    <footer>
      <button onClick={() => choose(question)}>填入问题</button>
      <button onClick={() => choose(question, true)}>直接查询<ArrowUpRight size={16} /></button>
    </footer>
  </div>
}

function LibraryPanel({ catalog, choose }: Actions) {
  const [keyword, setKeyword] = useState('')
  const [topic, setTopic] = useState('全部')
  const topics = questionSets(catalog)
  const questions = topics.flatMap(({ label, questions }) =>
    topic === '全部' || topic === label ? questions.map(question => ({ label, question })) : []
  ).filter(item => (item.label + item.question).replaceAll(' ', '').includes(keyword.replaceAll(' ', '')))
  return <div className="aq-library">
    <label><Search size={16} />
      <input aria-label="搜索问题" placeholder="搜索指标、维度或关键词" value={keyword} onChange={event => setKeyword(event.target.value)} />
      <span>{questions.length} 题</span>
    </label>
    <div role="group" aria-label="问题分类">{['全部', ...topics.map(item => item.label)].map(name =>
      <button key={name} aria-pressed={name === topic} onClick={() => setTopic(name)}>{name}</button>)}
    </div>
    <ul>
      {questions.map(({ label, question }) => <li key={question}>
        <span>{label}</span>
        <button title="填入问题后编辑" onClick={() => choose(question)}>{question}</button>
        <button onClick={() => choose(question, true)}>查询<ArrowUpRight size={14} /></button>
      </li>)}
      {!questions.length && <li className="aq-empty">没有匹配的问题，试试其他关键词或分类。</li>}
    </ul>
  </div>
}

function QuestionDialog({ type, close, catalog, choose }: Actions & { type: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={ref} className="aq-dialog" aria-label={type} onClose={close}>
    <header>
      <div><h2>{type}</h2><p>{catalog.name} · {type === '问题库' ? '点问题可编辑，点查询可直接运行' : '选择条件，生成一个新问题'}</p></div>
      <button onClick={() => ref.current?.close()} aria-label="关闭"><X size={19} /></button>
    </header>
    {type === '问题库' ? <LibraryPanel catalog={catalog} choose={choose} /> : <Builder catalog={catalog} choose={choose} />}
  </dialog>
}

export default function AskQuestions({ catalog, catalogs, onSwitch, busy, usingTables, choose, manage, relations }: ToolbarProps) {
  const [dialog, setDialog] = useState('')
  return <div className="aq-toolbar">
    <span title="有明确业务或字段时自动匹配，否则沿用当前范围"><Database size={16} />参考数据</span>
    <div role="group" aria-label="切换数据源">
      {Object.values(catalogs.datasets).map(item => {
        const Icon = icons[item.dataset] ?? Database
        const active = !usingTables && catalog.dataset === item.dataset
        return <button key={item.dataset} aria-pressed={active} disabled={busy} onClick={() => onSwitch(item.dataset)}>
          <Icon size={16} />{item.name}{active && <Check size={14} />}
        </button>
      })}
    </div>
    <div className="aq-actions">
      {catalogs.managed && <button disabled={busy} aria-haspopup="dialog" onClick={relations}><Workflow size={16} />库表与关联</button>}
      {catalogs.managed && <button disabled={busy} aria-haspopup="dialog" onClick={manage}><Settings2 size={16} />数据管理</button>}
      <button disabled={busy} aria-haspopup="dialog" onClick={() => setDialog('问题库')}><Library size={16} />问题库</button>
      <button disabled={busy} aria-haspopup="dialog" onClick={() => setDialog('组合提问')}><SlidersHorizontal size={16} />组合提问</button>
    </div>
    {dialog && <QuestionDialog type={dialog} catalog={catalog} close={() => setDialog('')}
      choose={(question, send) => { setDialog(''); choose(question, send) }} />}
  </div>
}
