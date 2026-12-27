import { Fragment, useEffect, useRef, useState, type DragEvent } from 'react'
import { AlertCircle, Check, Clock3, Flag, GitFork, GripVertical, ListTodo, LoaderCircle, Maximize, UserRoundCheck,
  CircleQuestionMark, Columns3, ListPlus, ListTree, Minus, Pause, Pencil, Plus, Redo2, Send, SlidersHorizontal, Undo2, Zap } from 'lucide-react'
import { chooseSide, condition, fields, labels, priorities, renderText, sides, simulate,
  type Flow, type RunEvent, type Side, type Slot, type Step } from '../lib/workflow'
import ToolIconButton from './ToolIconButton'
import type { WorkflowRun } from '../lib/workflow-runtime'

const icons = { trigger: Zap, message: Send, todo: ListTodo, approval: UserRoundCheck, branch: GitFork, delay: Clock3 }
export function NodeIcon({ kind }: { kind: keyof typeof labels }) {
  const Icon = icons[kind]
  return <span className="wf-icon" data-kind={kind}><Icon size={19} aria-hidden="true" /></span>
}

const groups = [
  { title: '操作', kinds: ['message', 'todo', 'approval'] },
  { title: '逻辑', kinds: ['branch', 'delay'] },
] as const
type DragItem = { kind: Step['kind']; id?: number }
type CanvasProps = {
  guided?: boolean
  flow: Flow
  selected: number
  error?: number
  events: RunEvent[]
  status?: WorkflowRun['status']
  running: boolean
  paused: boolean
  setPriority: (priority: string) => void
  select: (id: number) => void
  choose: (slot: Slot) => void
  insert: (kind: Step['kind'], slot?: Slot) => void
  move: (id: number, slot: Slot) => void
  shift: (id: number, direction: number) => void
  duplicate: (id: number) => void
  requestRemoval: (id: number) => void
  configure: () => void
  help: () => void
  outline: () => void
  compare: () => void
  recovery?: { redo: boolean; label: string }
  restore: () => void
}

export function NodePalette({ insert, lane, drag }: {
  insert: CanvasProps['insert']
  lane?: Slot['lane']
  drag?: (event: DragEvent, item: DragItem) => void
}) {
  return <div className="wf-palette">
    {groups.map(group => <Fragment key={group.title}>
      <h3>{group.title}</h3>
      {group.kinds.map(kind => {
        if (lane && kind === 'branch') return null
        return <button key={kind} data-kind={kind} draggable={!!drag} onDragStart={e => drag?.(e, { kind })}
          onClick={() => insert(kind)} aria-label={'添加「' + labels[kind] + '」节点'}>
          <NodeIcon kind={kind} />{labels[kind]}
          {drag ? <GripVertical size={16} /> : <Plus size={16} />}
        </button>
      })}
    </Fragment>)}
  </div>
}

export function summary(node: Step | undefined, flow: Flow) {
  if (!node) return (flow.inputs.发起人 || '待填写发起人') + ' · ' + flow.inputs.优先级 + '优先级'
  if (node.kind === 'branch') return condition(node)
  if (node.kind === 'delay') return (node.minutes || '…') + ' 分钟'
  const name = renderText(node.to, flow.inputs)
  if (node.kind === 'approval') return name ? name + ' 审批' : '待选择审批人'
  return node.kind === 'message' ? (name ? '发送至 ' + name : '待设置接收人') : (name ? '指派给 ' + name : '待设置执行人')
}

export default function WorkflowCanvas({ flow, guided, selected, error, events, status, running, paused, select, choose, insert,
  move, shift, setPriority, duplicate, requestRemoval, configure, help, outline, compare, recovery, restore }: CanvasProps) {
  const [zoom, setZoom] = useState(100)
  const [dragging, setDragging] = useState<DragItem>()
  const stage = useRef<HTMLDivElement>(null)
  const last = events.at(-1)
  const statuses = new Map(events.map(event => [event.id, event]))
  const issue = !guided && !last && simulate(flow, 0).error
  const latestId = last?.id
  const ended = !!last && !running && (!status || status === 'completed')
  useEffect(() => {
    const area = stage.current
    if (!area || latestId === undefined) return
    const card = area.querySelector<HTMLElement>('.wf-node[data-id="' + latestId + '"]')
    if (!card) return
    const bounds = card.getBoundingClientRect()
    const frame = area.getBoundingClientRect()
    if (bounds.top < frame.top || bounds.bottom > frame.bottom - 18) {
      area.scrollTop += bounds.top - frame.top - frame.height / 2 + bounds.height / 2
    }
  }, [latestId])
  function drag(event: DragEvent, item: DragItem) {
    event.dataTransfer.effectAllowed = item.id ? 'move' : 'copy'
    event.dataTransfer.setData('text/plain', labels[item.kind])
    setDragging(item)
  }

  function link(slot: Slot, side?: Side) {
    const available = dragging && !(slot.lane && dragging.kind === 'branch')
    const label = side ? sides[side] + '，添加节点' : '添加节点'
    const { lane, index } = slot
    const parent = lane && flow.steps.find(step => step.id === lane.parent)
    const next = lane && parent?.kind === 'branch'
      ? parent[lane.side][index] ?? flow.steps[flow.steps.indexOf(parent) + 1] : flow.steps[index]
    const taken = !lane || statuses.get(lane.parent)?.side === lane.side
    const passed = !!last && taken && (next ? statuses.has(next.id) : ended)
    return <div className={'wf-link' + (side ? ' wf-path' : '')} data-side={side} data-passed={passed}
      data-available={!!available}
      onDragOver={e => {
        if (!available) return
        e.preventDefault()
        e.currentTarget.classList.add('over')
      }}
      onDragLeave={e => e.currentTarget.classList.remove('over')}
      onDrop={e => {
        e.preventDefault()
        e.currentTarget.classList.remove('over')
        if (!available) return
        if (dragging.id) move(dragging.id, slot)
        else insert(dragging.kind, slot)
        setDragging(undefined)
      }}>
      <button data-insert={lane ? lane.side : index} aria-label={label} title={label} onClick={() => choose(slot)}>
        {side && sides[side]}<Plus size={14} />
      </button>
    </div>
  }

  function card(node?: Step) {
    const kind = node?.kind ?? 'trigger'
    const id = node?.id ?? 0
    const blocked = !running && !ended && id === last?.id && status
    const detail = (kind === 'approval' && statuses.get(id)?.detail) || summary(node, flow)
    const visited = statuses.has(id)
    return <button className="wf-node" data-id={id} aria-pressed={selected === id}
      data-visited={visited} data-blocked={blocked || undefined} data-error={id === error} data-issue={!!issue && issue.id === id}
      data-playing={running && last?.id === id}
      title={labels[kind] + ' · ' + detail + (node ? '（Alt + ↑ / ↓ 移动，Ctrl + D 复制）' : '')}
      aria-keyshortcuts={node ? 'Alt+ArrowUp Alt+ArrowDown Control+d Meta+d Delete' : undefined}
      draggable={!!node} onDragStart={e => node && drag(e, node)}
      onClick={() => select(id)}
      onKeyDown={e => {
        if (!node || e.nativeEvent.isComposing) return
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
          e.preventDefault()
          if (!e.repeat) duplicate(id)
          return
        }
        if (e.key === 'Delete') {
          e.preventDefault()
          requestRemoval(id)
          return
        }
        if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        shift(node.id, e.key === 'ArrowUp' ? -1 : 1)
      }}>
      <NodeIcon kind={kind} />
      <span className="wf-caption"><strong>{labels[kind]}</strong><small>{detail}</small></span>
      {blocked === 'waiting' ? <Clock3 size={16} /> : blocked || id === error || (issue && issue.id === id) ? <AlertCircle size={16} /> : visited ?
        running && last?.id === id ? (paused ? <Pause size={16} /> : <LoaderCircle className="wf-spin" size={16} />) : <Check size={16} /> :
        node ? <GripVertical size={16} /> : <SlidersHorizontal size={15} />}
    </button>
  }

  function resize(value: number, top = false) {
    const current = stage.current!
    const center = (current.scrollTop + current.clientHeight / 2) / zoom
    setZoom(value)
    requestAnimationFrame(() => {
      const area = stage.current
      if (!area) return
      area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2
      area.scrollTop = top ? 0 : center * value - area.clientHeight / 2
    })
  }

  function fit() {
    const area = stage.current!
    const start = area.querySelector('.wf-node')!.getBoundingClientRect()
    const end = area.querySelector('.wf-end')!.getBoundingClientRect()
    const width = area.querySelector('.wf-fork')?.getBoundingClientRect().width ?? start.width
    const horizontal = area.clientWidth / (width * 100 / zoom + 32)
    const vertical = area.clientHeight / ((end.bottom - start.top) * 100 / zoom + 76)
    resize(Math.max(10, Math.floor(100 * Math.min(1, horizontal, vertical))), true)
  }

  return <>
    <aside className="wf-library" aria-label="节点库" onDragEnd={() => setDragging(undefined)}>
      <h2>节点库</h2>
      <NodePalette insert={insert} drag={drag} />
      <p>点击或拖到 ＋ 处添加节点。条件分支仅限主线。</p>
      <div className="wf-inputs">
        <h2>{last ? '本次输入' : '模拟输入'}<ToolIconButton label="编辑模拟输入" onClick={() => select(0)}><Pencil size={14} /></ToolIconButton></h2>
        <dl>{fields.map(key => <div key={key}><dt>{key}</dt>
          {key === '优先级' ? <dd className="wf-levels">
            {priorities.map(priority => <button key={priority} aria-pressed={flow.inputs.优先级 === priority}
              disabled={running} title={'设为' + priority + '优先级'} onClick={() => setPriority(priority)}>{priority}</button>)}
          </dd> : <dd title={flow.inputs[key]}>{flow.inputs[key] || '未填写'}</dd>}
        </div>)}</dl>
      </div>
    </aside>
    <section className="wf-canvas" aria-label="流程画布" onDragEnd={() => setDragging(undefined)}>
      <div className="wf-canvasbar">
        <button className="wf-quick-open" onClick={configure} disabled={running}>
          <ListPlus size={17} />快速配置
        </button>
        <button className="wf-outline-open" onClick={outline} aria-label="流程大纲" title="流程大纲">
          <ListTree size={16} /><span>大纲</span>
        </button>
        <ToolIconButton label="撤销结构操作" disabled={!recovery || recovery.redo}
          title={recovery && !recovery.redo ? '撤销' + recovery.label + ' (Ctrl + Z)' : '撤销结构操作'}
          onClick={restore}><Undo2 size={16} /></ToolIconButton>
        <ToolIconButton label="重做结构操作" disabled={!recovery?.redo}
          title={recovery?.redo ? '重做' + recovery.label + ' (Ctrl + Shift + Z)' : '重做结构操作'}
          onClick={restore}><Redo2 size={16} /></ToolIconButton>
        <div className="wf-zoom">
          <ToolIconButton label="缩小" disabled={zoom <= 10} onClick={() => resize(Math.max(10, zoom - 10))}><Minus size={15} /></ToolIconButton>
          <button className="wf-scale" aria-label="还原画布" title="还原画布" onClick={() => resize(100, true)}>{zoom}%</button>
          <ToolIconButton label="放大" disabled={zoom >= 140} onClick={() => resize(Math.min(140, zoom + 10))}><Plus size={15} /></ToolIconButton>
          <ToolIconButton label="适应画布" onClick={fit}><Maximize size={15} /></ToolIconButton>
        </div>
        <button className="wf-compare-open" disabled={running} onClick={compare} title="对比试跑" aria-label="对比试跑">
          <Columns3 size={15} /><span>对比试跑</span>
        </button>
        <ToolIconButton label="配置帮助" title="配置帮助 · 如何配置工作流" onClick={help}><CircleQuestionMark size={19} /></ToolIconButton>
      </div>
      <div className="wf-scroll" ref={stage}>
        <div className="wf-graph" style={{ zoom: zoom / 100 }}>
          {card()}
          {link({ index: 0 })}
          {flow.steps.map((step, index) => <Fragment key={step.id}>
            {card(step)}
            {step.kind === 'branch' && <div className="wf-fork" data-passed={statuses.has(step.id)}>
              {(['yes', 'no'] as const).map(side => {
                const lane = { parent: step.id, side }
                const chosen = statuses.get(step.id)?.side
                const preview = !last && !!step.value.trim() && !!flow.inputs[step.field].trim() && chooseSide(step, flow.inputs) === side
                const merged = flow.steps[index + 1] ? statuses.has(flow.steps[index + 1].id) : ended
                return <div className="wf-lane" key={side} data-taken={chosen && chosen === side} data-preview={preview}
                  data-merged={merged}
                  role="group" aria-label={sides[side]}>
                  {link({ index: 0, lane }, side)}
                  {step[side].map((action, i) => <Fragment key={action.id}>
                    {card(action)}
                    {link({ index: i + 1, lane })}
                  </Fragment>)}
                </div>
              })}
            </div>}
            {link({ index: index + 1 })}
          </Fragment>)}
          <div className="wf-end" data-passed={ended}><Flag size={13} />结束</div>
        </div>
      </div>
      {issue && <button className="wf-issue" onClick={() => select(issue.id)}>
        <AlertCircle size={15} /><span>{issue.message}</span>定位
      </button>}
    </section>
  </>
}
