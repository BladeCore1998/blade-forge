import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowRightLeft, Check, Clock3, Inbox, RefreshCw, Undo2, X } from 'lucide-react'
import { labels } from '../lib/workflow'
import { inbox } from '../lib/workflow-api'
import { canDecide, decisionLabels, hasApproval, statusLabels,
  type Decision, type Role, type WorkflowRun } from '../lib/workflow-runtime'
import ToolIconButton from './ToolIconButton'
import { RolePicker, stamp } from './WorkflowDetails'
import { Avatar } from './WorkflowDirectory'
import { NodeIcon } from './WorkflowCanvas'

type TaskProps = {
  runs: WorkflowRun[]
  roles: Role[]
  role: Role
  busy: boolean
  initial?: { runId: string; nodeId?: number }
  refresh?: () => void
  onTransfer?: (id: string) => void
  switchRole: (id: string) => void
  inspect: (id: string) => void
  decide: (run: WorkflowRun, action: Decision, toRoleId?: string) => void
  handle: (run: WorkflowRun, nodeId: number, handled: boolean) => void
}
const views = { pending: '待我审批', started: '我发起的', processed: '我处理的', todo: '我的待办', all: '全部审批' }
type View = keyof typeof views
const tabs = Object.keys(views) as View[]

function category(run: WorkflowRun, id: string): View {
  if (run.pending?.assigneeId === id) return 'pending'
  if (run.actorId === id) return 'started'
  if (run.decisions.some(d => d.roleId === id)) return 'processed'
  return 'all'
}

export default function WorkflowTasks(props: TaskProps) {
  const { runs, roles, role, busy, initial, refresh, switchRole } = props
  const approvals = runs.filter(hasApproval)
  const mine = approvals.filter(run => run.pending?.assigneeId === role.id)
  const todos = inbox(runs, role.id).filter(row => row.event.kind === 'todo')
  const first = approvals.find(run => run.id === initial?.runId)
  const [view, setView] = useState<View>(() => initial?.nodeId ? 'todo' : first ? category(first, role.id) : mine.length ? 'pending' :
    approvals.some(run => run.actorId === role.id) ? 'started' : 'all')
  const [chosen, setChosen] = useState(initial?.nodeId ? initial.runId + '-' + initial.nodeId : initial?.runId)
  const rows = {
    pending: mine,
    started: approvals.filter(run => run.actorId === role.id),
    processed: approvals.filter(run => run.decisions.some(d => d.roleId === role.id && d.action !== 'withdraw')),
    all: approvals,
  }
  // 操作后跟随当前实例进入相应列表，保留上下文，避免误操作下一条。
  const focused = approvals.find(run => run.id === chosen)
  const tab = view !== 'todo' && focused && !rows[view].includes(focused) ? category(focused, role.id) : view
  const items = tab === 'todo'
    ? todos.map(({ run, event, receipt }) => ({ run, key: run.id + '-' + event.id, event, receipt }))
    : rows[tab].map(run => ({ run, key: run.id, event: undefined, receipt: undefined }))
  const selected = items.find(item => item.key === chosen) ?? items[0]
  const list = useRef<HTMLDivElement>(null)
  const person = (id: string) => roles.find(item => item.id === id)?.name
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [selected?.key, tab])
  function changeRole(id: string, keep = false) {
    const current = selected?.run
    const follow = current && (keep || current.pending?.assigneeId === id || current.actorId === id)
    setView(follow && hasApproval(current) ? category(current, id) : 'pending')
    setChosen(follow ? current.id : undefined)
    switchRole(id)
  }

  return <div className="wf-backend wf-tasks">
    <div className="wf-summary">
      <RolePicker session={{ roles }} role={role} busy={busy} switchRole={changeRole} />
      <span className="wf-groups">切换角色体验审批流转</span>
      <span>待审批 <b>{mine.length}</b></span>
      <span>待办 <b>{todos.filter(row => !row.receipt.handledAt).length}</b></span>
      {refresh && <ToolIconButton label="刷新任务" disabled={busy} onClick={refresh}>
        <RefreshCw size={16} className={busy ? 'wf-spin' : ''} /></ToolIconButton>}
    </div>
    <div className="wf-task-tabs">
      {tabs.map(key => <button key={key} aria-pressed={tab === key} onClick={() => {
        setView(key)
        setChosen(undefined)
      }}>{views[key]}</button>)}
    </div>
    <div className="wf-browser">
      <aside>
        <div className="wf-task-count">{views[tab]} · {items.length}</div>
        <div className="wf-mail" ref={list}>
          {items.map(item => {
            const { run, event, receipt } = item
            const state = receipt ? (receipt.handledAt ? 'completed' : 'todo') : run.status
            return <button key={item.key} aria-pressed={item === selected} onClick={() => setChosen(item.key)}>
              <NodeIcon kind={event ? 'todo' : 'approval'} />
              <span>
                <strong>{event?.delivery?.title || run.inputs.事项}</strong>
                <small>{person(run.actorId)} 发起 · {stamp(event?.time ?? run.events[0].time)}</small>
                <small><em data-state={state}>{state === 'todo' ? '待处理' : statusLabels[state]}</em>
                  {run.inputs.优先级}优先级 · {run.id.slice(-5)}</small>
              </span>
            </button>
          })}
        </div>
      </aside>
      {!selected ? <div className="wf-empty"><Inbox size={32} />
        <h2>{tab === 'pending' ? '没有待你审批的任务' : '暂无相关任务'}</h2>
        <p>从模板库选择「上线审批」，点击「模拟运行」发起申请。</p>
        {tab !== 'all' && <button onClick={() => setView('all')}>查看全部审批</button>}
      </div> :
        <article key={selected.key} aria-label="任务详情">
          <div className="wf-run-id">{selected.run.id}
            {selected.run.templateId ? <button onClick={() => props.inspect(selected.run.id)}>
              查看流程详情<ArrowRight size={13} />
            </button> : <span>仅本次有效</span>}
          </div>
          <h2>{selected.run.inputs.事项}<span className="wf-priority" data-value={selected.run.inputs.优先级}>
            {selected.run.inputs.优先级}优先级</span></h2>
          <p>{selected.run.name} · {person(selected.run.actorId)} 发起 · {stamp(selected.run.events[0].time)}</p>
          {selected.event ? <div className="wf-receipt">
            <strong>{selected.event.delivery?.title}</strong>
            <p>{selected.event.delivery?.text}</p>
            {selected.event.delivery?.due && <small>截止于 {stamp(selected.event.delivery.due)}</small>}
            {selected.receipt.handledAt && <small>已完成 · {stamp(selected.receipt.handledAt)}</small>}
            <button disabled={busy} onClick={() => props.handle(selected.run, selected.event!.id, !selected.receipt?.handledAt)}>
              <Check size={15} />{selected.receipt.handledAt ? '重新打开' : '完成待办'}
            </button>
          </div> : <DecisionPanel key={role.id + '-' + selected.run.version} {...props} run={selected.run}
            switchRole={id => changeRole(id, true)}
            decide={(run, action, target) => { setChosen(run.id); props.decide(run, action, target) }} />}
          <h3>流转记录</h3>
          <ol>{selected.run.events.map(event => <li key={event.id}>
            <div><NodeIcon kind={event.kind} /><strong>{labels[event.kind]}</strong><time>{stamp(event.time)}</time></div>
            <p>{event.title ?? event.detail}</p>
            {event.kind === 'approval' && selected.run.decisions.filter(d => d.nodeId === event.id).map((d, index) =>
              <p className="wf-decision" key={index}>{person(d.roleId)} {d.toRoleId ?
                '转交给 ' + person(d.toRoleId) : '已' + decisionLabels[d.action]}<time>{stamp(d.time)}</time></p>)}
            {event.id === selected.run.pending?.nodeId && <p className="wf-waiting">{event.detail}</p>}
            {event.delivery && <p>{event.delivery.title || event.delivery.text}</p>}
          </li>)}</ol>
        </article>}
    </div>
  </div>
}

function DecisionPanel({ run, role, roles, switchRole, busy, decide, onTransfer }: TaskProps & { run: WorkflowRun }) {
  const [confirm, setConfirm] = useState<Decision>()
  const [target, setTarget] = useState('')
  const assignee = roles.find(person => person.id === run.pending?.assigneeId)
  if (!run.pending || !assignee) return <div className="wf-terminal" data-state={run.status} role="status">
    <strong>{statusLabels[run.status]}</strong>
    {run.status === 'completed' ? '全部审批已通过，流程执行完毕。' : '流程已终止，未执行的节点不会继续。'}
  </div>
  const mine = canDecide(run, role.id, 'approve')
  return <section className="wf-decision-panel" aria-label="当前审批">
    <div><Avatar role={assignee} />
      <div><strong>{run.pending.title}</strong><p>{assignee.name} · {assignee.title}</p></div>
      <span><Clock3 size={13} />待审批</span>
    </div>
    {confirm === 'transfer' && <label>转交给<select autoFocus value={target} onChange={e => {
      setTarget(e.target.value)
      onTransfer?.(e.target.value)
    }}>
      <option value="">选择新的审批人</option>
      {roles.filter(item => item.id !== role.id).map(item =>
        <option key={item.id} value={item.id}>{item.name} · {item.title}</option>)}
    </select></label>}
    {confirm && confirm !== 'transfer' && <p>{decisionLabels[confirm]}后流程会终止，已投递的内容会保留。</p>}
    <footer>{confirm ? <>
      <button disabled={busy} onClick={() => { setConfirm(undefined); setTarget('') }}>取消</button>
      <button data-decision="confirm" className={confirm === 'transfer' ? 'wf-primary' : 'wf-delete'}
        disabled={busy || (confirm === 'transfer' && !target)} onClick={() => decide(run, confirm, target || undefined)}>
        确认{decisionLabels[confirm]}</button>
    </> : <>
      {mine ? <>
        <button data-decision="approve" className="wf-primary" disabled={busy} onClick={() => decide(run, 'approve')}><Check size={15} />通过</button>
        <button data-decision="transfer" disabled={busy} onClick={() => { setConfirm('transfer'); onTransfer?.('') }}><ArrowRightLeft size={15} />转交</button>
        <button disabled={busy} onClick={() => setConfirm('reject')}><X size={15} />驳回</button>
      </> : <button data-decision="take" className="wf-primary" disabled={busy} onClick={() => switchRole(assignee.id)}>
        以{assignee.name}身份审批<ArrowRight size={14} /></button>}
      {canDecide(run, role.id, 'withdraw') && <button disabled={busy} onClick={() => setConfirm('withdraw')}>
        <Undo2 size={14} />撤回</button>}
    </>}</footer>
  </section>
}
