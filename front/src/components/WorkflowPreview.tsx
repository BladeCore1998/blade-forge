import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, ChevronRight, Clock3, CornerDownRight, ListFilter, Play, Search, X } from 'lucide-react'
import { comparePriorities, labels, locations, renderText, sides, type Flow } from '../lib/workflow'
import ToolIconButton from './ToolIconButton'
import { NodeIcon, summary } from './WorkflowCanvas'

type Navigation = { flow: Flow; locate: (id: number, problem?: string) => void }

export function WorkflowOutline({ flow, selected, locate }: Navigation & { selected: number }) {
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const term = query.trim().toLowerCase()
  const nodes = [{ node: undefined, slot: { lane: undefined } }, ...locations(flow.steps)]
  const matches = nodes.flatMap(({ node, slot }, index) => {
    const kind: keyof typeof labels = node?.kind ?? 'trigger'
    const text = summary(node, flow)
    const lane = slot.lane && sides[slot.lane.side]
    const body = !node ? flow.inputs.事项 : node.kind === 'todo' ? renderText(node.title + ' ' + node.text, flow.inputs) :
      node.kind === 'approval' ? renderText(node.title, flow.inputs) : node.kind === 'message' ? renderText(node.text, flow.inputs) : ''
    return [index + 1, labels[kind], text, lane, body].join(' ').toLowerCase().includes(term)
      ? [{ id: node?.id ?? 0, kind, text, lane, number: index + 1 } as const] : []
  })
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (term && list.current) list.current.scrollTop = 0
      else list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [term])
  return <div className="wf-outline">
    <div className="wf-search">
      <Search size={15} />
      <input data-initial-focus aria-label="搜索节点" placeholder="搜索节点、接收人或内容" value={query}
        onKeyDown={e => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          // 切换到手机端配置弹窗后，阻止同一次按键继续触发新的焦点按钮。
          e.preventDefault()
          if (matches.length) locate(matches[0].id)
        }} onChange={e => setQuery(e.target.value)} />
      {query && <ToolIconButton label="清空节点搜索" onClick={() => setQuery('')}><X size={14} /></ToolIconButton>}
    </div>
    <p>{term ? '找到 ' + matches.length + ' 个节点' : '共 ' + nodes.length + ' 个节点'} · 选择节点进入配置</p>
    <div ref={list} className="wf-outline-list">
      {matches.map(item => <button key={item.id} aria-current={item.id === selected}
        onClick={() => locate(item.id)}>
        <span>{String(item.number).padStart(2, '0')}</span>
        {item.lane && <CornerDownRight size={14} />}
        <NodeIcon kind={item.kind} />
        <span><strong>{labels[item.kind]}</strong>{item.lane && <em>{item.lane}</em>}
          <small>{item.text}</small></span>
        {item.id === selected ? <Check size={16} /> : <ChevronRight size={16} />}
      </button>)}
      {!matches.length && <div className="wf-empty"><ListFilter size={25} /><p>没有匹配的节点，试试其他关键词。</p></div>}
    </div>
  </div>
}

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  return [hours && hours + ' 小时', minutes % 60 && (minutes % 60) + ' 分钟'].filter(Boolean).join(' ') || '立即'
}

type ComparisonProps = Navigation & { busy: boolean; run: (priority: string) => void; selectPath?: (priority: string) => void }

export function WorkflowComparison({ flow, locate, busy, run, selectPath }: ComparisonProps) {
  const [active, setActive] = useState(flow.inputs.优先级)
  const cases = comparePriorities(flow)
  return <div className="wf-comparison">
    <p className="wf-compare-note">对比不同优先级的执行路径。预览不会发送消息或创建待办。
      {cases.some(item => item.events.at(-1)?.kind === 'approval') && '遇到人工审批时暂停，通过后才会继续。'}</p>
    <div className="wf-compare-tabs">
      {cases.map(({ priority, messages, todos, error }) => <button key={priority}
        aria-pressed={priority === active} onClick={() => { setActive(priority); selectPath?.(priority) }}>
        {priority}优先级<small>{error ? '需修复' : messages + ' 消息 · ' + todos + ' 待办'}</small>
      </button>)}
    </div>
    <div className="wf-scenarios">
      {cases.map(({ priority, messages, todos, minutes, events, error }) =>
        <section key={priority} aria-label={priority + '优先级方案'} data-active={priority === active}
          data-current={priority === flow.inputs.优先级} data-level={priority}>
          <header>
            <h3>{priority}优先级{priority === flow.inputs.优先级 && <span>当前</span>}</h3>
            {!error && <p>{messages} 条消息 · {todos} 项待办 <Clock3 size={13} />{duration(minutes)}</p>}
          </header>
          {error ? <div className="wf-case-error">
            <AlertCircle size={20} /><strong>此路径无法运行</strong><p>{error.message}</p>
          </div> :
          <ol>{events.map(({ id, kind, detail, delivery, time }) => <li key={id}>
            <button title="定位到节点" onClick={() => locate(id)}>
              <NodeIcon kind={kind} />
              <span><strong>{kind === 'trigger' ? flow.inputs.发起人 + ' 发起' : labels[kind]}</strong>
                <small>{detail}</small></span>
              <ChevronRight size={14} />
            </button>
            {delivery && <div className="wf-case-body">
              {delivery.title && <strong>{delivery.title}</strong>}
              {delivery.text && <p>{delivery.text}</p>}
              {delivery.due && <small>创建后 {duration((delivery.due - time) / 60000)}截止</small>}
            </div>}
          </li>)}</ol>}
          <footer>{error ?
            <button onClick={() => locate(error.id, priority + '优先级 · ' + error.message)}>定位问题节点<ChevronRight size={14} /></button> :
            <button disabled={busy} onClick={() => run(priority)}><Play size={13} />运行{priority}优先级</button>}
          </footer>
        </section>)}
    </div>
  </div>
}
