import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Inbox, ListChecks, ListTree, RefreshCw, Search, X } from 'lucide-react'
import { labels } from '../lib/workflow'
import { hasApproval, statusLabels } from '../lib/workflow-runtime'
import { inbox, type Role, type ServerRun, type Session } from '../lib/workflow-api'
import { NodeIcon } from './WorkflowCanvas'
import ToolIconButton from './ToolIconButton'
import { Avatar } from './WorkflowDirectory'

type RoleProps = { session: Pick<Session, 'roles'>; role: Role; switchRole: (id: string) => void; busy: boolean }

export function RolePicker({ session, role, switchRole, busy }: RoleProps) {
  return <label className="wf-role" title="切换角色">
    <Avatar role={role} />
    <span>{role.name}<small>{role.title}</small></span><ChevronDown size={14} />
    <select aria-label="切换角色" value={role.id} disabled={busy} onChange={e => switchRole(e.target.value)}>
      {session.roles.map(item => <option key={item.id} value={item.id}>{item.name} · {item.title}</option>)}
    </select>
  </label>
}

export function stamp(time: number) {
  return new Date(time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}

type DetailsProps = RoleProps & {
  session: Pick<Session, 'roles' | 'runs'>
  initial?: { runId: string; nodeId?: number }
  refresh: () => void
  tasks: (id: string) => void
  handle: (runId: string, nodeId: number, handled: boolean) => void
}

export default function WorkflowDetails(props: DetailsProps) {
  const { session, role, busy, refresh, initial } = props
  const [all, setAll] = useState(!!initial && !initial.nodeId)
  const [chosen, setChosen] = useState(initial && initial.runId + '-' + (initial.nodeId ?? 0))
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'unread' | 'todo'>('all')
  const list = useRef<HTMLDivElement>(null)
  const mail = inbox(session.runs, role.id)
  const pending = mail.filter(item => !item.receipt.handledAt)
  const entries = all ? session.runs.map(run => ({ run, event: run.events[0], receipt: undefined })) :
    filter === 'all' ? mail : pending.filter(item => item.event.kind === (filter === 'todo' ? 'todo' : 'message'))
  const search = query.trim().toLowerCase()
  const items = entries.filter(({ run, event }) => {
    if (!search) return true
    const deliveries = all ? run.events : [event]
    return [run.id, run.inputs.事项, run.name, run.inputs.发起人, ...deliveries.flatMap(e =>
      [e.title, e.detail, e.delivery?.to, e.delivery?.title, e.delivery?.text])].some(text => text?.toLowerCase().includes(search))
  }).map(item => ({ ...item, key: item.run.id + '-' + item.event.id }))
  const selected = items.find(item => item.key === chosen) ?? items[0]
  const run = selected?.run
  const person = (id: string) => session.roles.find(item => item.id === id)?.name
  function view(next: boolean) {
    setAll(next)
    setFilter('all')
    setQuery('')
    setChosen(undefined)
  }
  useEffect(() => {
    // 父级 dialog 打开前没有布局，等它显示后再把横向列表对准本次投递。
    const frame = requestAnimationFrame(() => {
      list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [selected?.key, all])
  return <div className="wf-backend">
    <div className="wf-summary">
      <RolePicker {...props} switchRole={id => { props.switchRole(id); view(false) }} />
      <span className="wf-groups">{role.groups.join(' · ')}</span>
      <span>未读 <b>{pending.filter(item => item.event.kind === 'message').length}</b></span>
      <span>待办 <b>{pending.filter(item => item.event.kind === 'todo').length}</b></span>
      <ToolIconButton label="刷新流程记录" disabled={busy} onClick={refresh}>
        <RefreshCw size={16} className={busy ? 'wf-spin' : ''} />
      </ToolIconButton>
    </div>
    <div className="wf-browser">
      <aside>
        <div className="wf-filter">
          <button aria-pressed={!all} onClick={() => view(false)}><Inbox size={15} />收件箱</button>
          <button aria-pressed={all} onClick={() => view(true)}><ListTree size={16} />全部流程</button>
        </div>
        <div className="wf-search">
          <Search size={14} />
          <input type="text" aria-label="搜索流程" placeholder="搜索事项、发起人或编号" value={query}
            onChange={e => { setQuery(e.target.value); setChosen(undefined) }} />
          {query && <ToolIconButton label="清空搜索" onClick={() => setQuery('')}><X size={14} /></ToolIconButton>}
        </div>
        {!all && <div className="wf-mail-types">
          {(['all', 'unread', 'todo'] as const).map(type => <button key={type} aria-pressed={filter === type}
            onClick={() => { setFilter(type); setChosen(undefined) }}>{type === 'all' ? '全部' : type === 'unread' ? '未读消息' : '待办事项'}</button>)}
        </div>}
        <div className="wf-mail" ref={list} key={role.id + (all ? 'all' : 'inbox')}>
          {items.map(item => {
            const { event, receipt, run: row } = item
            return <button key={item.key} aria-pressed={selected === item} onClick={() => setChosen(item.key)}>
              <NodeIcon kind={receipt ? event.kind : hasApproval(row) ? 'approval' : 'trigger'} />
              <span>
                <strong>{event.delivery?.title || row.inputs.事项}</strong>
                <small>{row.sample ? '示例 · ' : ''}{receipt ? person(row.actorId) : row.name} · {stamp(event.time)}</small>
              </span>
              {receipt && !receipt.handledAt && <i data-kind={event.kind} aria-label={event.kind === 'message' ? '未读' : '待办'} />}
            </button>
          })}
        </div>
      </aside>
      {!run && <div className="wf-empty">
        <Inbox size={32} />
        <h2>{search ? '没有找到匹配的流程' : filter === 'todo' ? '没有待处理事项' :
          filter === 'unread' ? '消息已全部读完' : '暂无投递'}</h2>
        <button onClick={() => view(all)}>查看全部</button>
      </div>}
      {run && <article key={selected.key} aria-label="流程详情">
        <div className="wf-run-id">{run.id}<span data-state={run.status}>{statusLabels[run.status]}</span></div>
        <h2>{run.inputs.事项}</h2>
        <p>{run.name} · {run.inputs.发起人} 发起 <span className="wf-priority" data-value={run.inputs.优先级}>
          {run.inputs.优先级}优先级</span></p>
        {hasApproval(run) && <button className="wf-go-task" onClick={() => props.tasks(run.id)}>
          {run.pending && '等待 ' + person(run.pending.assigneeId) + ' 审批 · '}进入任务中心
        </button>}
        {!all && <Delivery run={run} nodeId={selected.event.id} {...props} />}
        <h3>执行路径</h3>
        <ol>{run.events.map(event => <li key={event.id} data-current={!all && event.id === selected.event.id}>
          <div><NodeIcon kind={event.kind} /><strong>{labels[event.kind]}</strong><time>{stamp(event.time)}</time></div>
          <p>{event.title && event.title + ' · '}{event.detail}</p>
          {all && event.delivery && <Delivery run={run} nodeId={event.id} {...props} />}
        </li>)}</ol>
        <details><summary><ListChecks size={15} />查看原始记录</summary>
          <pre>{JSON.stringify(run, null, 2)}</pre>
        </details>
      </article>}
    </div>
  </div>
}

function Delivery({ run, nodeId, session, role, busy, handle }: DetailsProps & { run: ServerRun; nodeId: number }) {
  const { delivery, kind } = run.events.find(event => event.id === nodeId)!
  const receipts = run.receipts.filter(item => item.nodeId === nodeId)
  const mine = receipts.find(item => item.roleId === role.id)
  const todo = kind === 'todo'
  const action = todo ? (mine?.handledAt ? '重新打开' : '完成待办') : (mine?.handledAt ? '标为未读' : '标为已读')
  return <div className="wf-receipt">
    <strong>{delivery!.title || '发送至 ' + delivery!.to}</strong>
    <p>{delivery!.text}</p>
    {delivery!.due && <small>截止于 {stamp(delivery!.due)}</small>}
    <div>{receipts.map(r => {
      const recipient = session.roles.find(person => person.id === r.roleId)
      if (!recipient) return null
      return <span key={r.roleId} data-done={!!r.handledAt}>
        <Avatar role={recipient} />
        {recipient.name} · {todo ? (r.handledAt ? '已完成' : '待处理') : (r.handledAt ? '已读' : '未读')}
        {r.handledAt && <time>{stamp(r.handledAt)}</time>}
      </span>
    })}</div>
    {mine && <button disabled={busy} onClick={() => handle(run.id, nodeId, !mine.handledAt)}>
      {!mine.handledAt && <Check size={14} />}{action}
    </button>}
  </div>
}
