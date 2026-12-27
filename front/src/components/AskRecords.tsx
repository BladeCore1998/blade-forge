import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Database, RefreshCw, X } from 'lucide-react'
import {
  format, readRecords, rowScope, type Catalog, type Dimension, type Group, type Records,
  type RecordScope, type Result, type Row, type SalesRecord, type Selection,
} from '../lib/ask-data'
import './AskRecords.css'

type Mode = 'current' | 'previous' | 'browse'
type Check = { label: string; scope: RecordScope; expected: number | null; selection?: Selection }
const dimensions: Dimension[] = ['region', 'channel', 'category']

// 从当前回答取待核对的数字和筛选条件。源表接口只接收范围和页码。
function checks(result: Result, catalog: Catalog, previous: boolean): Check[] {
  const { plan, breakdown } = result
  const [start, end] = previous ? result.period! : [plan.start, plan.end]
  const total = previous ? result.previous : result.total
  const scope = { start, end, filters: plan.filters }
  const options: Check[] = [{
    label: '合计 · 全部分组', scope, expected: total?.[plan.metric] ?? null,
  }]
  function add(group: Group, rows: Row[]) {
    if (group === 'total') return
    for (const row of rows) {
      const subset = rowScope(scope, group, row, previous)
      if (!subset) continue
      const label = group === 'day' || group === 'month' ? subset.start.slice(0, row.label.length) : row.label
      options.push({ label: catalog.groups[group] + ' · ' + label, scope: subset,
        selection: { group, label: row.label }, expected: previous ? row.before : row.value })
    }
  }
  add(plan.group, result.rows)
  if (breakdown && breakdown.dimension !== plan.group) add(breakdown.dimension, breakdown.rows)
  return options
}

function Filters({ catalog, scope, update, ask, disabled }: {
  catalog: Catalog; scope: RecordScope; update: (next: RecordScope) => void; ask: () => void; disabled: boolean
}) {
  return <div className="ard-filters">
    {(['start', 'end'] as const).map(key => (
      <label key={key}>{key === 'start' ? '开始日期' : '结束日期'}
        <input type="date" value={scope[key]} min={catalog.start} max={catalog.end}
          onChange={event => update({ ...scope, [key]: event.target.value })} />
      </label>
    ))}
    {dimensions.map(key => (
      <label key={key}>{catalog.groups[key]}
        <select value={scope.filters[key]?.[0] ?? ''} onChange={event => {
          const filters = { ...scope.filters }
          if (event.target.value) filters[key] = [event.target.value]
          else delete filters[key]
          update({ ...scope, filters })
        }}>
          <option value="">全部</option>
          {catalog.dimensions[key].map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
    ))}
    <div>
      <button onClick={() => update({ start: catalog.start, end: catalog.end, filters: {} })}>
        <RefreshCw size={14} />重置
      </button>
      <button disabled={disabled} onClick={ask}>按筛选提问<ArrowUpRight size={14} /></button>
    </div>
  </div>
}

function RecordSummary({ data, result, check, catalog }: {
  data: Records; result: Result | null; check?: Check; catalog: Catalog
}) {
  if (!check || !result) return <div className="ard-totals">
    <div><span>匹配记录</span><strong>{format(data.count, ' 行')}</strong></div>
    {(['sales', 'orders', 'units'] as const).map(key =>
      <div key={key}><span>{catalog.metrics[key][0]}</span>
        <strong>{format(data.total?.[key] ?? null, catalog.metrics[key][1])}</strong>
      </div>)}
  </div>
  const metric = result.plan.metric
  const [name, unit, definition] = catalog.metrics[metric]
  const actual = data.total?.[metric] ?? null
  const comparable = result.source === data.source && result.plan.dataset === data.dataset && actual != null && check.expected != null
  const match = comparable && actual === check.expected
  return <>
    <div className="ard-totals ard-check">
      <div><span>问数结果 · {name}</span><strong>{format(check.expected, unit)}</strong></div>
      <div><span>源表复算 · {format(data.count)} 行</span><strong>{format(actual, unit)}</strong></div>
      <div className={match ? 'is-match' : 'is-warning'} role="status">
        {match ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
        {match ? '数值一致' : result.source !== data.source ? '数据源已变化' :
          comparable ? '数值不一致' : '缺少可比数据'}
      </div>
    </div>
    <p className="ard-formula">{name}按「{definition}」计算，覆盖全部匹配记录。</p>
  </>
}

function RecordTable({ rows, onPick, catalog }: { rows: SalesRecord[]; onPick: (question: string) => void; catalog: Catalog }) {
  const sales = catalog.metrics.sales[0] + '（元）'
  const units = catalog.metrics.units[0] + '（' + catalog.metrics.units[1] + '）'
  return <div className="ard-table" tabIndex={0} role="region" aria-label="源表记录">
    <table aria-label="销售日汇总记录">
      <thead><tr>
        <th>日期</th><th>{catalog.groups.region}</th><th>渠道</th><th>{catalog.groups.category}</th>
        <th>{sales}</th><th>成本（元）</th><th>订单（笔）</th><th>{units}</th><th>操作</th>
      </tr></thead>
      <tbody>{rows.map(row => (
        <tr key={[row.date, row.region, row.channel, row.category].join('/')}>
          <td>{row.date}</td><td>{row.region}</td><td>{row.channel}</td><td>{row.category}</td>
          <td data-name={sales}>{format(row.sales, '元').slice(0, -1)}</td>
          <td data-name="成本（元）">{format(row.cost, '元').slice(0, -1)}</td>
          <td data-name="订单（笔）">{format(row.orders)}</td><td data-name={units}>{format(row.units)}</td>
          <td><button title="用这行的日期和维度填入问题"
            onClick={() => onPick(row.date + ' ' + row.region + row.channel + row.category + '的' + catalog.metrics.sales[0] + '合计是多少？')}>
            提问<ArrowUpRight size={13} />
          </button></td>
        </tr>))}
      </tbody>
    </table>
  </div>
}

type Props = {
  catalog: Catalog
  result: Result | null
  initial?: Selection
  close: () => void
  onPick: (question: string) => void
}

export default function AskRecords({ catalog, result, initial, close, onPick }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<Mode>(result ? 'current' : 'browse')
  const [custom, setCustom] = useState<RecordScope>({ start: catalog.start, end: catalog.end, filters: {} })
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState<Records | null>(null)
  const [error, setError] = useState('')
  const options = useMemo(() => result && mode !== 'browse' ? checks(result, catalog, mode === 'previous') : [],
    [result, catalog, mode])
  const [selection, setSelection] = useState(initial)
  const index = selection ? Math.max(0, options.findIndex(item =>
    item.selection?.group === selection.group && item.selection.label === selection.label)) : 0
  const check = options[index]
  const scope = check?.scope ?? custom
  const valid = scope.start >= catalog.start && scope.end <= catalog.end && scope.start <= scope.end
  const pages = data ? Math.max(1, Math.ceil(data.count / data.pageSize)) : 1
  const modes: [Mode, string][] = [['current', '本期数据']]
  if (result?.period && result.previous) modes.push(['previous', '对比期数据'])
  modes.push(['browse', '自由筛选'])

  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12000)
    let active = true
    const delay = setTimeout(() => {
      readRecords(catalog.dataset, scope, page, controller.signal).then(records => {
        if (active) setData(records)
      }).catch(error => {
        if (active) setError(error.message === 'missing' ? '当前后端没有测试数据接口，请检查后端版本。' :
          '暂时无法读取' + (catalog.simulated === false ? '源表' : '测试表') + '，请检查问数服务和数据库连接。')
      }).finally(() => clearTimeout(timer))
    }, mode === 'browse' && attempt > 0 ? 180 : 0)
    return () => {
      active = false
      clearTimeout(delay)
      controller.abort()
      clearTimeout(timer)
    }
  }, [valid, catalog.dataset, catalog.simulated, scope, page, attempt, mode])

  function reload(next = 1) {
    setData(null)
    setError('')
    setPage(next)
    setAttempt(previous => previous + 1)
  }

  function askFiltered() {
    const dates = custom.start === custom.end ? custom.start : custom.start + ' 至 ' + custom.end
    const names = dimensions.flatMap(key => custom.filters[key] ?? []).join('')
    onPick((result ? '重新查询 ' : '') + dates + ' ' + names + '的' + catalog.metrics.sales[0] + '合计是多少？')
  }

  const sourceTitle = catalog.simulated === false ? '源数据' : '测试数据'
  return <dialog className="ask-records" aria-label={sourceTitle} ref={dialog} onClose={close}>
    <header>
      <span><Database size={22} /></span>
      <div><h2>{catalog.name} · {sourceTitle}</h2>
        <p>每行汇总一天内同一{catalog.groups.region}、渠道和{catalog.groups.category}的已付订单。</p></div>
      <button aria-label={'关闭' + sourceTitle} onClick={() => dialog.current?.close()}><X size={19} /></button>
    </header>
    <div className="ard-body">
      {result && <div className="ard-modes">
        <div role="group" aria-label="数据范围">{modes.map(([key, label]) => (
          <button key={key} aria-pressed={mode === key} onClick={() => {
            if (mode !== key) {
              setMode(key)
              if (!initial || key === 'browse') setSelection(undefined)
              reload()
            }
          }}>{label}</button>))}
        </div>
        {check && options.length > 1 && <select aria-label="核对分组" value={index}
          onChange={event => { setSelection(options[Number(event.target.value)].selection); reload() }}>
          {options.map((item, i) => <option value={i} key={item.label}>{item.label}</option>)}
        </select>}
      </div>}
      {check
        ? <p className="ard-scope">{[scope.start + ' 至 ' + scope.end, ...Object.values(scope.filters).flat()].join(' · ')}</p>
        : <Filters catalog={catalog} scope={custom} update={next => { setCustom(next); reload() }}
            disabled={!data?.count} ask={askFiltered} />}
      {!valid ? <p className="ard-state" role="alert">请选择 {catalog.start} 至 {catalog.end} 内的有效日期范围。</p>
        : error ? <p className="ard-state" role="alert">{error}<button onClick={() => reload(page)}>重试</button></p>
        : !data ? <p className="ard-state" role="status">正在读取测试表…</p>
        : <>
          <RecordSummary catalog={catalog} data={data} check={check} result={result} />
          <div className="ard-source">
            <span>{data.source === 'mysql' ? 'MySQL' : 'SQLite 测试库'} · <code>{data.table}</code></span>
            <span>日期从新到旧 · 点击「提问」填入问题</span>
          </div>
          {data.rows.length ? <RecordTable catalog={catalog} rows={data.rows} onPick={onPick} />
            : <p className="ard-state" role="status">此范围内没有记录。</p>}
        </>}
    </div>
    {data && data.count > 0 && <footer>
      <span>{format((data.page - 1) * data.pageSize + 1)}–{format(Math.min(data.page * data.pageSize, data.count))} / {format(data.count)} 行</span>
      <button aria-label="上一页" disabled={data.page <= 1} onClick={() => reload(data.page - 1)}><ChevronLeft size={17} /></button>
      <form key={data.page} onSubmit={event => {
        event.preventDefault()
        const input = event.currentTarget.querySelector('input')!
        if (input.valueAsNumber !== data.page) reload(input.valueAsNumber)
      }}>
        <input aria-label="跳到页码" title="输入页码后回车" inputMode="numeric" type="number"
          min={1} max={pages} required defaultValue={data.page} /> / {pages}
      </form>
      <button aria-label="下一页" disabled={data.page >= pages} onClick={() => reload(data.page + 1)}><ChevronRight size={17} /></button>
    </footer>}
  </dialog>
}
