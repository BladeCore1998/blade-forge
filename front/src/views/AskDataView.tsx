import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  ArrowLeft, ArrowUp, ArrowUpRight, CalendarDays, ChevronDown, CircleAlert, Cpu, Database, History,
  LoaderCircle, Plus, RefreshCw, SlidersHorizontal, Square, SquarePen, Table2, ChartNoAxesCombined,
} from 'lucide-react'
import ToolShell from '../components/ToolShell'
import AskResult, { type ChartView } from '../components/AskResult'
import {
  analysisTitle, ask, engineNames, explore, getCatalog, type Answer, type Catalog, type Catalogs,
  type Dataset, type Dimension, type Exploration, type Plan, type Selection,
} from '../lib/ask-data'
import './AskDataView.css'
import AskOverview from '../components/AskOverview'
import AskRecords from '../components/AskRecords'
import AskQuestions from '../components/AskQuestions'
import AskAdmin from '../components/AskAdmin'
import AskRelations from '../components/AskRelations'
import RelationResult from '../components/AskRelationResult'
import MetricMatrix from '../components/AskMetricMatrix'
import AskStudy from '../components/AskStudy'
import type { RelationPlan } from '../lib/ask-relations'
import './AskUnified.css'
import { questionSets } from '../lib/ask-questions'

// 线框山脊是装饰，不代表查询结果。
function Contours() {
  return <svg className="ask-contours" viewBox="0 0 460 170" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="ask-ridge">
        <stop stopColor="currentColor" stopOpacity="0" />
        <stop offset=".52" stopColor="currentColor" />
        <stop offset="1" stopColor="var(--electric)" stopOpacity=".65" />
      </linearGradient>
    </defs>
    <g stroke="url(#ask-ridge)" fill="none" strokeWidth=".95">
      {Array.from({ length: 34 }, (_, i) =>
        <path key={i} opacity={.83 - i * .021}
          d={`M0 ${119 + i} C105 ${140 - i * 2.4} 130 ${33 + i * 4} 214 ${82 + i * 1.6}
              S344 ${-80 + i * 7.7} 480 ${79 + i * 1.6}`} />)}
    </g>
  </svg>
}

function Examples({ catalog, submit, busy }: { catalog: Catalog; submit: (question: string) => void; busy: boolean }) {
  const examples = questionSets(catalog).slice(0, 4)
  const [page, setPage] = useState(0)
  return <section className="ask-examples" aria-label="示例问题">
    <header><h3>试试这些问题</h3>
      <button type="button" disabled={busy} onClick={() => setPage((page + 1) % examples[0].questions.length)}>
        <RefreshCw size={14} />换一批
      </button>
    </header>
    <div aria-live="polite">{examples.map(({ questions, label }) => (
      <button key={label} disabled={busy} onClick={() => submit(questions[page])}>
        <i aria-hidden="true" />
        <span>{label}</span><strong>{questions[page]}</strong><ArrowUpRight size={16} />
      </button>
    ))}</div>
  </section>
}

function Dictionary({ catalog, insert, busy }: { catalog: Catalog; insert: (value: string) => void; busy: boolean }) {
  return (
    <aside className="ask-dictionary" aria-label="数据字典">
      <header>
        <div className="ask-source">
          <span><Database size={20} /></span>
          <div><h2>{catalog.name}</h2><p>{catalog.description} · 按日汇总</p></div>
        </div>
        <div className="ask-dates"><CalendarDays size={14} />{catalog.start} — {catalog.end}</div>
      </header>
      <div className="ask-fields">
        <h3>可查指标 <small>点击填入问题</small></h3>
        {Object.entries(catalog.metrics).map(([key, [name, , description]]) => (
          <button key={key} disabled={busy} onClick={() => insert(name)}>
            <strong>{name}</strong><span>{description}
              {!!catalog.aliases?.[key]?.length && <small className="ask-alias">也可问 {catalog.aliases[key].join('、')}</small>}
            </span><Plus size={14} />
          </button>
        ))}
        <h3>分析维度</h3>
        {Object.entries(catalog.dimensions).map(([key, values]) => (
          <div key={key} className="ask-dimension">
            <button disabled={busy} onClick={() => insert('按' + catalog.groups[key as Dimension])}>{catalog.groups[key as Dimension]}</button>
            <div>{values.map(item => <button key={item} disabled={busy} onClick={() => insert(item)}>{item}</button>)}</div>
          </div>
        ))}
      </div>
    </aside>
  )
}

const turnLimit = 12
type Turn = { id: number; question: string; answer: Answer; parent?: number; view: ChartView }
type DirectQuery = { plan: RelationPlan; title: string; measures?: string[] }

function suggestions(plan: Plan, catalog: Catalog) {
  const options = (['region', 'channel', 'category'] as const)
    .filter(key => key !== plan.group && !plan.filters[key])
    .map(key => '按' + catalog.groups[key] + (key === 'category' ? '排名' : '拆分'))
  const priorYear = String(Number(plan.start.slice(0, 4)) - 1) + plan.start.slice(4)
  if (plan.compare !== 'yoy' && priorYear >= catalog.start) options.unshift('再看同比')
  if (!plan.explain && plan.compare !== 'none') options.unshift('为什么会变化？')
  if (plan.group !== 'month' && plan.start.slice(0, 7) !== plan.end.slice(0, 7)) options.push('按月看趋势')
  return options.slice(0, 3)
}

export default function AskDataView() {
  const [suspended, setSuspended] = useState(false)
  useEffect(() => {
    // 前进后退缓存会保留组件。冻结前同步卸载整个会话，包括管理密钥和弹窗中的草稿。
    function hide(event: PageTransitionEvent) {
      if (event.persisted) flushSync(() => setSuspended(true))
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setSuspended(false)
    }
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', restore)
    }
  }, [])
  return suspended ? null : <AskSession />
}

function AskSession() {
  const [catalogs, setCatalogs] = useState<Catalogs | null>(null)
  const [dataset, setDataset] = useState<Dataset>('outdoor')
  const [attempt, setAttempt] = useState(0)
  const [model, setModel] = useState(false)
  const [text, setText] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [selected, setSelected] = useState(0)
  const sessions = useRef<Partial<Record<Dataset, { text: string; turns: Turn[]; selected: number }>>>({})
  const [busy, setBusy] = useState(false)
  const [admin, setAdmin] = useState(false)
  const [relations, setRelations] = useState(false)
  const [secret, setSecret] = useState('')
  const [focus, setFocus] = useState('')
  const [approved, setApproved] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [preview, setPreview] = useState<Selection | 'all' | null>(null)
  const [error, setError] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const nextId = useRef(0)
  const request = useRef<AbortController | null>(null)
  const panel = useRef<HTMLElement>(null)
  const turn = turns[selected]
  const parent = turns.findIndex(item => item.id === turn?.parent)
  const context = turn?.answer.result?.plan ?? null
  const related = turn?.answer.relation
  const study = related?.study ?? turn?.answer.report?.study
  const routing = turn?.answer.routing
  const catalog = catalogs?.datasets[context?.dataset ?? dataset]
  const canPlan = !!catalogs?.model && (secret || focus ? approved : !!related || catalog?.allowModel !== false)
  const useModel = model && canPlan

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    let active = true
    getCatalog(controller.signal).then(data => {
      if (!active) return
      setCatalogs(data)
      setModel(data.model)
    }).catch(() => {
      if (active) setError('暂时无法连接问数服务，请检查后端连接后重试。')
    }).finally(() => clearTimeout(timer))
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
      request.current?.abort()
      request.current = null
    }
  }, [attempt])

  function cancel() {
    request.current?.abort()
    request.current = null
    setBusy(false)
  }

  function switchDataset(next: Dataset) {
    if (busy) return
    if (focus || secret) { grant('', '', false); setDataset(next); return }
    if (next === dataset) {
      if (context?.dataset !== next && turn) reset()
      return
    }
    sessions.current[dataset] = { text, turns, selected }
    const saved = sessions.current[next]
    delete sessions.current[next]
    setDataset(next)
    setText(saved?.text ?? '')
    setTurns(saved?.turns ?? [])
    setSelected(saved?.selected ?? 0)
    setError('')
  }

  function grant(key: string, scope: string, allowed: boolean) {
    reset()
    sessions.current = {}
    setSecret(key)
    setFocus(scope)
    setApproved(allowed)
    setModel(false)
  }

  function reset() {
    cancel()
    setText('')
    setTurns([])
    setSelected(0)
    setError('')
    input.current?.focus()
  }

  function insert(value: string) {
    const area = input.current
    if (busy || !area) return
    const start = area.selectionStart
    const next = text.slice(0, start) + value + text.slice(area.selectionEnd)
    if (next.length > 400) {
      setError('问题最多 400 字，请精简后再插入。')
      return
    }
    setError('')
    setText(next)
    area.focus()
    requestAnimationFrame(() => area.setSelectionRange(start + value.length, start + value.length))
  }

  function showTurn(index: number) {
    setSelected(index)
    setError('')
    requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true })
      panel.current?.scrollIntoView({ block: 'start' })
    })
  }

  async function submit(value: string | Exploration | DirectQuery, fresh = false, deep = false) {
    if (!catalog || busy) return
    const direct = typeof value !== 'string' && 'plan' in value ? value : null
    const question = typeof value === 'string' ? value.trim() : 'plan' in value ? value.title : analysisTitle(catalog, value)
    if (!question) return
    const controller = new AbortController()
    request.current = controller
    const timer = setTimeout(() => controller.abort(), 80000)
    if (typeof value === 'string') setText(value)
    setBusy(true)
    setAnalyzing(deep || /报告|分析|复盘|诊断|归因/.test(question))
    setError('')
    try {
      const follow = !direct && !fresh && !question.startsWith('重新查询')
      const answer = typeof value === 'string' || 'plan' in value
        ? await ask(catalog.dataset, question, follow ? context : null, useModel, controller.signal, deep, {
          direct: direct?.plan, measures: direct?.measures, secret, focus: focus || undefined,
          relationContext: follow ? related?.plan : undefined,
          priorMetrics: follow ? turn?.answer.matrix?.metrics.map(m => m.key) : undefined,
        })
        : await explore(value, controller.signal, turn?.answer.result ? turn.answer.matrix?.metrics.map(m => m.key) : undefined)
      if (controller !== request.current) return
      if (!answer.result && !answer.relation) {
        setError(answer.clarification || '请补充查询条件。')
        input.current?.focus()
        return
      }
      if (direct) setRelations(false)
      const report = question === '基于上轮结果生成图文分析报告' && turn
      const next = { id: ++nextId.current, question: report ? report.question + ' · 图文报告' : question, answer,
        view: { detail: !!answer.result?.breakdown }, parent: typeof value === 'string' && !report ? undefined : turn?.id }
      setTurns(previous => [...previous, next].slice(-turnLimit))
      showTurn(Math.min(turns.length, turnLimit - 1))
      if (typeof value === 'string' || direct) setText('')
    } catch (error) {
      if (controller === request.current) {
        if (error instanceof Error && error.message === 'access') {
          setError('当前库表访问权限已失效，请重新连接。')
        } else if (error instanceof Error && error.message === 'database') {
          setError('查询失败，无法读取 MySQL。请检查后端数据库配置、访问权限和示例表。')
        } else {
          setError(controller.signal.aborted ? '查询超时，请重试或改用本地规则。' : '查询失败，问题已保留。请检查后端连接后重试。')
        }
      }
    } finally {
      clearTimeout(timer)
      if (controller === request.current) {
        request.current = null
        setBusy(false)
      }
    }
  }

  return (
    <ToolShell unit="ask-data">
      {!catalog || !catalogs ? <div className="ask-state" role="status">
        {error || '正在读取数据字典…'}
        {error && <button onClick={() => { setError(''); setAttempt(attempt + 1) }}>重新连接</button>}
      </div> :
      <div className="ask-workspace">
        {relations && <AskRelations secret={secret} focus={focus} querying={busy} message={error}
          close={() => { cancel(); setError(''); setRelations(false) }}
          grant={grant} choose={(plan, measures) => submit({plan, measures, title: '自选字段分析'}, true)} />}
        {admin && <AskAdmin catalog={catalog} close={() => setAdmin(false)}
          publish={(updated, code) => {
            setAdmin(false)
            const target = updated.datasets[code] ? code : 'outdoor'
            sessions.current = {}
            setCatalogs(updated)
            setDataset(target)
            setTurns([])
            setText('')
            setSelected(0)
            setError('')
          }} />}
        <AskQuestions catalogs={catalogs} catalog={catalog} busy={busy} usingTables={!!(related || focus)}
          onSwitch={switchDataset} manage={() => setAdmin(true)}
          relations={() => { setError(''); setRelations(true) }}
          choose={(question, send) => {
            if (send) return void submit(question, true)
            setText((turn ? '重新查询 ' : '') + question)
            setError('')
            requestAnimationFrame(() => input.current?.focus())
          }} />
        {!!(focus || secret) && <div className="au-access">
          <Database size={15} />{secret ? '管理权限' : '指定范围'} · {focus ? focus + ' 及关联表' : '当前库'}
          <button disabled={busy} onClick={() => grant('', '', false)}>{secret ? '退出管理' : '恢复自动选源'}</button>
        </div>}
        <section className={'ask-main' + (turn ? ' has-answer' : '')} ref={panel} tabIndex={-1} aria-label="问数对话">
          {turn ? <>
            <div className="ask-history">
              <label>
                <History size={16} />第 {selected + 1} 轮 / 共 {turns.length} 轮<ChevronDown size={14} />
                <select aria-label="本次会话的问题" disabled={busy} value={selected}
                  onChange={event => { setSelected(Number(event.target.value)); setError('') }}>
                  {turns.map((item, index) => <option key={item.id} value={index}>第 {index + 1} 轮 · {item.question}</option>)}
                </select>
              </label>
              {parent !== -1 && <button className="ask-back" disabled={busy} onClick={() => showTurn(parent)}>
                <ArrowLeft size={14} />返回上层</button>}
              <button onClick={reset}><SquarePen size={15} />新会话</button>
            </div>
            <h2 className="ask-question">{turn.question}</h2>
            {routing && <details className="au-route">
              <summary><Database size={14} />{routing.name} · {routing.tables.length} 张表
                <span>{routing.signals.join('、')}</span><ChevronDown size={14} /></summary>
              <div>匹配依据为{routing.signals.join('、')}。本次读取的表包括
                {routing.tables.map(t => <code key={t}>{t}</code>)}</div>
            </details>}
            {study ? <AskStudy key={turn.id} study={study} question={turn.question} catalog={catalog} answer={turn.answer}/>
              : !turn.answer.report && <button type="button" className="au-make-report" disabled={busy}
                onClick={() => submit('基于上轮结果生成图文分析报告', false, true)}>
                <ChartNoAxesCombined size={15}/>生成图文报告</button>}
            {turn.answer.matrix && <MetricMatrix key={turn.id} answer={turn.answer} />}
            {related ? <div className="rel au-related">
              <RelationResult key={turn.id} tables={turn.answer.tables!} result={related} busy={busy}
                open={(plan, title, deep) => submit({plan, title, measures: turn.answer.matrix?.metrics.map(m => m.key)}, true, deep)} />
            </div> : <>
            <div className="ask-answer-meta">
              <Database size={14} />
              {turn.answer.result?.source === 'mysql' ? 'MySQL' : 'SQLite 测试库'}
              <span>· {catalog.name}</span>
              <span>· {engineNames[turn.answer.engine]}</span>
              {turn.answer.fallback && <span>· 模型响应异常，已用本地规则补全</span>}
              <button className="ask-open-data" aria-haspopup="dialog" disabled={busy} onClick={() => setPreview('all')}>
                <Table2 size={15} />核对源数据
              </button>
            </div>
            <AskResult key={turn.id} catalog={catalog} answer={turn.answer} busy={busy} analyze={submit} verify={setPreview}
              view={turn.view} update={view => setTurns(previous => previous.map(item => item.id === turn.id ? { ...item, view } : item))} />
            <div className="ask-follow">
              <span>继续追问</span>
              {suggestions(context!, catalog).map(q => <button key={q} disabled={busy} onClick={() => submit(q)}>{q}</button>)}
            </div>
            </>}
          </> : <header className="ask-welcome">
            <Contours />
            <h2>想了解哪些经营数据？</h2>
            <p>{focus ? '已指定库表' : '自动匹配数据源和关联表'} · 多指标对比与图文报告</p>
            {!focus && <p>参考 {catalog.name} · {catalog.simulated === false ? '已登记数据' : '模拟数据'}
              <button className="ask-open-data" aria-haspopup="dialog" disabled={busy} onClick={() => setPreview('all')}>
                <Table2 size={15} />{catalog.simulated === false ? '查看源数据' : '查看测试数据'}
              </button>
            </p>}
          </header>}
          <form className="ask-form" onSubmit={event => { event.preventDefault(); submit(text) }}>
            <textarea ref={input} aria-label="输入数据问题" maxLength={400} rows={turn ? 2 : 3}
              spellCheck={false} autoComplete="off" readOnly={busy} value={text}
              onChange={event => { setText(event.target.value); setError('') }}
              placeholder={turn ? '继续追问或换个业务，例如「加上订单量，按月看趋势」' :
                '例如，今年咖啡各门店的营业额、订单量和客单价同比如何？'}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  if (!busy) submit(text)
                }
              }} />
            <div className="ask-controls">
              {canPlan ? <div className="ask-mode">
                {model ? <Cpu size={15} /> : <SlidersHorizontal size={15} />}
                <select aria-label="规划方式" value={model ? 'auto' : 'local'} disabled={busy} onChange={event => setModel(event.target.value === 'auto')}>
                  <option value="auto">模型规划</option>
                  <option value="local">本地规则</option>
                </select><ChevronDown size={14} />
              </div> : <span className="ask-local"><SlidersHorizontal size={15} />本地规则</span>}
              <small>{text.length > 340 ? text.length + ' / 400' : 'Enter 发送'}</small>
              {!busy && <button type="button" className="ask-deep"
                title="自动比较趋势、拆分维度、追查关键分组并核对合计"
                onClick={() => submit(text.trim() || (turn ? '基于上轮结果生成图文分析报告' : '今年全部指标同比，生成图文分析报告'), false, true)}>
                <ChartNoAxesCombined size={16} />深度分析
              </button>}
              {busy ? <button className="ask-send" key="cancel" type="button" onClick={cancel} aria-label="停止查询" title="停止查询">停止<Square size={14} /></button>
                : <button className="ask-send" key="submit" type="submit" disabled={!text.trim()} aria-label="发送问题" title="发送问题">发送<ArrowUp size={17} /></button>}
            </div>
          </form>
          {busy && <p className="ask-running" role="status"><LoaderCircle size={16} />
            {analyzing ? '正在核对指标、追查重点分组并生成图文报告…' : '正在读取经营数据…'}</p>}
          {error && !relations && <p className="ask-message" role="alert"><CircleAlert size={16} />{error}</p>}
          <p className="ask-notice">{useModel ? '仅授权范围使用模型规划，请勿输入敏感信息。' : '由后端解析，不调用外部模型。'}相对日期以所选数据的最后一天为准。</p>
          {!turn && !focus && <>
            <div className="au-quick">
              {['今年全部指标同比，生成图文报告', '咖啡各门店营业额、订单量同比', ...(catalogs.managed ? ['按城市分析销售额、订单量和客单价同比'] : ['影院各城市票房和售票量'])].map(q =>
                <button key={q} disabled={busy} onClick={() => submit(q, true)}>{q}<ArrowUpRight size={13} /></button>)}
            </div>
            <AskOverview key={dataset + catalog.revision} catalog={catalog} busy={busy} analyze={submit} />
            <Examples key={'examples-' + dataset} catalog={catalog} submit={submit} busy={busy} />
          </>}
        </section>
        {related || focus ? <aside className="ask-dictionary au-fields" aria-label="数据字典">
          <header><h3>{routing?.name ?? '已指定库表'}</h3><button disabled={busy} onClick={() => { setError(''); setRelations(true) }}>查看字段与关联</button></header>
          {turn?.answer.tables?.map(t => <section key={t.name}><h3>{t.label}</h3><code>{t.name}</code>
            {t.columns.map(c => <button key={c.id} disabled={busy} onClick={() => insert(c.label)}>{c.label}<small>{c.name}</small></button>)}
          </section>)}
        </aside> : <Dictionary catalog={catalog} insert={insert} busy={busy} />}
        {preview && <AskRecords catalog={catalog} result={turn?.answer.result ?? null}
          initial={preview === 'all' ? undefined : preview}
          close={() => setPreview(null)} onPick={question => {
            setPreview(null)
            setText(question)
            setError('')
            requestAnimationFrame(() => input.current?.focus())
          }} />}
      </div>}
    </ToolShell>
  )
}
