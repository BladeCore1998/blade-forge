import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUp, Braces, CalendarClock, Check, CircleCheck, Clock3, Eye, ListChecks, UsersRound,
  ChevronLeft, ChevronRight, Copy, LoaderCircle, Pause, Play, RotateCcw, Trash2, UserRound } from 'lucide-react'
import { chooseSide, fields, labels, operators, priorities, renderText, sides,
  type Inputs, type RunEvent, type Step } from '../lib/workflow'
import ToolIconButton from './ToolIconButton'
import { NodeIcon } from './WorkflowCanvas'
import type { Role, Target } from '../lib/workflow-api'
import { hasApproval, statusLabels, type WorkflowRun } from '../lib/workflow-runtime'
import { Avatar } from './WorkflowDirectory'

type InspectorProps = {
  inputs: Inputs
  updateInputs: (inputs: Inputs) => void
  active?: { node: Step; slot: { index: number }; length: number }
  update: (next: Step) => void
  shift: (id: number, direction: number) => void
  remove: () => void
  duplicate: () => void
  targets: Target[]
  pick: (target: Target) => void
  openDirectory: () => void
  error?: string
}

function DeliveryFields({ node, inputs, update, targets, openDirectory }: {
  node: Extract<Step, { kind: 'message' | 'todo' }>
  inputs: Inputs
  update: InspectorProps['update']
  targets: Target[]
  openDirectory: () => void
}) {
  const message = node.kind === 'message'
  const text = useRef<HTMLTextAreaElement>(null)
  const focused = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  function binding(name: 'to' | 'title' | 'text') {
    return {
      name,
      value: name === 'title' ? (node.kind === 'todo' ? node.title : '') : node[name],
      onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { focused.current = e.currentTarget },
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update({ ...node, [name]: e.target.value }),
    }
  }
  function insert(key: string) {
    const field = focused.current ?? text.current!
    field.setRangeText('{{' + key + '}}', field.selectionStart!, field.selectionEnd!, 'end')
    update({ ...node, [field.name]: field.value })
    field.focus()
  }
  const body = renderText(node.text, inputs)
  const recipient = targets.find(item => item.name === node.to)
  return <>
    <div className="wf-address">
      <label>{message ? '接收人' : '执行人'}
        <span className="wf-recipient"><UserRound size={15} />
          <input {...binding('to')} placeholder={message ? '输入姓名或群组' : '输入执行人姓名'} />
        </span>
      </label>
      {!!targets.length && <button type="button" onClick={openDirectory} aria-label="打开通讯录">
        <UsersRound size={15} />通讯录
      </button>}
      {recipient && <div className="wf-members">
        {recipient.members.map(role => <Avatar key={role.id} role={role} />)}
        <span>{recipient.group ? recipient.members.map(role => role.name).join('、') :
          recipient.members[0].name + ' · ' + recipient.members[0].title}</span>
      </div>}
    </div>
    {node.kind === 'todo' && <>
      <label>待办标题<input {...binding('title')} placeholder="输入待办标题" /></label>
      <label>截止时间<select data-field="hours" value={node.hours} onChange={e => update({ ...node, hours: Number(e.target.value) })}>
        <option value={0}>不设截止时间</option>
        {Array.from(new Set([1, 4, 12, 24, 48, 72, node.hours])).filter(Boolean).sort((a, b) => a - b)
          .map(hours => <option value={hours} key={hours}>创建后 {hours} 小时</option>)}
      </select></label>
    </>}
    <label>{message ? '消息内容' : '待办说明（选填）'}
      <textarea ref={text} rows={message ? 4 : 2} {...binding('text')} placeholder={message ? '输入要发送的消息' : '补充任务说明'} />
    </label>
    <div className="wf-vars"><span>插入变量</span>
      {fields.map(key => <button key={key} title={'在光标处插入 {{' + key + '}}'} onClick={() => insert(key)}>
        <Braces size={13} />{key}</button>)}
    </div>
    <div className="wf-preview">
      <h3><Eye size={15} />{message ? '消息预览' : '待办预览'}</h3>
      {node.kind === 'todo' && <strong>{renderText(node.title, inputs) || '未填写标题'}</strong>}
      {(body || message) && <p>{body || '填写内容后可预览消息'}</p>}
    </div>
  </>
}

export function WorkflowInspector({ inputs, updateInputs, active, update, shift, remove, duplicate, error, targets, pick, openDirectory }: InspectorProps) {
  const node = active?.node
  const kind = node?.kind ?? 'trigger'
  return <div className="wf-inspector" key={kind + (node?.id ?? 0)}>
    <div className="wf-title">
      <NodeIcon kind={kind} /><h2>{labels[kind]}</h2>
      {active && <div className="wf-edit">
        <ToolIconButton disabled={active.slot.index === 0} label="上移节点" onClick={() => shift(active.node.id, -1)}>
          <ArrowUp size={16} /></ToolIconButton>
        <ToolIconButton disabled={active.slot.index === active.length - 1} label="下移节点" onClick={() => shift(active.node.id, 1)}>
          <ArrowDown size={16} /></ToolIconButton>
        <ToolIconButton label="复制节点" onClick={duplicate}><Copy size={15} /></ToolIconButton>
        <ToolIconButton label="删除节点" onClick={remove}><Trash2 size={15} /></ToolIconButton>
      </div>}
    </div>
    {error && <p className="wf-error" role="alert">{error}</p>}
    {!node && <>
      <p>点击「模拟运行」时使用以下输入。修改输入可以测试不同分支。</p>
      {fields.map(field => <label key={field}>{field}
        {field === '优先级' ?
          <select value={inputs[field]} onChange={e => updateInputs({ ...inputs, [field]: e.target.value })}>
            {priorities.map(value => <option key={value}>{value}</option>)}
          </select> :
          <input data-field={field} value={inputs[field]} onChange={e => updateInputs({ ...inputs, [field]: e.target.value })} />}
      </label>)}
    </>}
    {node?.kind === 'branch' && <>
      <label>判断字段<select value={node.field}
        onChange={e => update({ ...node, field: e.target.value as keyof Inputs, value: e.target.value === '优先级' ? '高' : '' })}>
        {fields.map(key => <option key={key}>{key}</option>)}
      </select></label>
      <label>比较方式<select value={node.operator} onChange={e => update({ ...node, operator: e.target.value as typeof node.operator })}>
        {operators.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>比较值{node.field === '优先级' ?
        <select data-field="condition" value={node.value} onChange={e => update({ ...node, value: e.target.value })}>
          {!node.value && <option disabled value="">请选择优先级</option>}
          {priorities.map(value => <option key={value}>{value}</option>)}
        </select> :
        <input value={node.value} onChange={e => update({ ...node, value: e.target.value })} />}</label>
      <div className="wf-preview"><h3><Eye size={15} />分支预览</h3>
        <p>{node.value.trim() ? '当前输入将走「' + sides[chooseSide(node, inputs)] + '」分支。' : '请填写比较值。'}</p>
      </div>
    </>}
    {node?.kind === 'approval' && <>
      <label>审批人<select data-field="approver" value={node.to} onChange={e => pick(targets.find(t => t.name === e.target.value)!)}>
        {!node.to && <option disabled value="">请选择审批人</option>}
        {targets.filter(t => !t.group && t.id !== 'actor').map(person =>
          <option key={person.id} value={person.name}>{person.name} · {person.title}</option>)}
      </select></label>
      <label>审批标题<input value={node.title} placeholder="例如 审批「{{事项}}」"
        onChange={e => update({ ...node, title: e.target.value })} /></label>
      <div className="wf-vars"><span>插入变量</span>
        {fields.map(key => <button key={key} onClick={() => update({ ...node, title: node.title + '{{' + key + '}}' })}>
          <Braces size={13} />{key}</button>)}
      </div>
      <div className="wf-preview"><h3><Clock3 size={15} />等待 {node.to} 审批</h3>
        <strong>{renderText(node.title, inputs) || '未填写标题'}</strong>
      </div>
      <p>运行到这里会暂停。在任务中心切换到审批人，可以通过、驳回或转交。通过后执行下一步，驳回或发起人撤回后结束流程。</p>
    </>}
    {node?.kind === 'delay' && <>
      <label>等待时间（分钟）<input type="number" min="1" max="10080" value={node.minutes}
        onChange={e => update({ ...node, minutes: e.target.value })} /></label>
      <p>模拟时钟会直接快进，后续操作和待办截止时间会相应顺延。最多可等待 7 天。</p>
    </>}
    {(node?.kind === 'message' || node?.kind === 'todo') &&
      <DeliveryFields node={node} inputs={inputs} update={update} targets={targets} openDirectory={openDirectory} />}
  </div>
}

function timeLabel(time: number) {
  return new Date(time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}

export function WorkflowResults({ events, total, paused, seek, completed, toggle, instance, inspect, roles, busy, tasks, roleId, tour }: {
  tour?: boolean
  instance?: WorkflowRun
  tasks: (id: string, asRole?: string, nodeId?: number) => void
  roleId: string
  inspect: (id: string, nodeId?: number, asRole?: string) => void
  roles: Role[]
  busy: boolean
  events: RunEvent[]
  total: number
  paused: boolean
  seek: (step: number, play?: boolean) => void
  completed: number[]
  toggle: (id: number) => void
}) {
  const list = useRef<HTMLOListElement>(null)
  const current = events.length
  const finished = current === total
  const remote = instance?.templateId ? instance : undefined
  const blocked = finished && instance && instance.status !== 'completed' && instance.status
  const assignee = roles.find(person => person.id === instance?.pending?.assigneeId)
  useEffect(() => {
    const area = list.current
    if (area) area.scrollTop = area.scrollHeight
  }, [events.length])
  if (!events.length) return <div className="wf-empty"><ListChecks size={32} />
    <h2>还没有运行结果</h2><p>点击「模拟运行」，查看执行路径、审批、消息和待办。</p>
  </div>
  return <div className="wf-results" data-blocked={blocked || undefined}>
    <div className="wf-playback">
      <h2 role="status">{blocked ? <Clock3 size={17} /> : finished ? <CircleCheck size={17} /> : paused ?
        <Pause size={16} /> : <LoaderCircle size={17} className="wf-spin" />}
        {blocked ? statusLabels[blocked] : finished ? '模拟完成' : paused ? '已暂停' : '正在模拟'}</h2>
      <ToolIconButton label="上一步" disabled={current <= 1} onClick={() => seek(current - 1)}>
        <ChevronLeft size={15} /></ToolIconButton>
      <span>{current} / {total}</span>
      <ToolIconButton label="下一步" disabled={finished} onClick={() => seek(current + 1)}>
        <ChevronRight size={15} /></ToolIconButton>
      <ToolIconButton label={finished ? '回放本次运行' : paused ? '继续回放' : '暂停回放'}
        onClick={() => seek(finished ? 1 : current, finished || paused)}>
        {finished ? <RotateCcw size={15} /> : paused ? <Play size={15} /> : <Pause size={15} />}
      </ToolIconButton>
    </div>
    <div className="wf-progress"><span style={{ width: (current / total * 100) + '%' }} /></div>
    <p>{instance && instance.inputs.发起人 + ' 发起 · '}消息 {events.filter(e => e.kind === 'message').length} 条 · 待办 {events.filter(e => e.kind === 'todo').length} 项{!remote && ' · 试跑记录将在刷新后清空'}</p>
    {finished && instance && hasApproval(instance) && <div className="wf-review-jump">
      {assignee && <button className="wf-primary" disabled={busy} onClick={() => tasks(instance.id, assignee.id)}>
        <Avatar role={assignee} />{assignee.id === roleId ? '处理审批' : '以' + assignee.name + '身份审批'}
      </button>}
      <button disabled={busy} onClick={() => tasks(instance.id)}>
        {assignee && instance.actorId === roleId ? '查看或撤回' : '查看审批记录'}</button>
    </div>}
    {remote && <button className="wf-trace" disabled={busy} onClick={() => inspect(remote.id)}>
      <span>{remote.id}</span>查看流程详情
    </button>}
    <ol ref={list} aria-label="执行记录">{events.map(({ id, kind, detail, title, time, delivery }) =>
      <li key={id}>
        <div><NodeIcon kind={kind} /><strong>{labels[kind]}</strong><time>{timeLabel(time)}</time></div>
        <p>{title && title + ' · '}{detail}</p>
        {delivery && <div className="wf-delivery">
          {instance && delivery.title && <strong>{delivery.title}</strong>}
          {!instance && delivery.title && <label>
            <input type="checkbox" checked={completed.includes(id)} onChange={() => toggle(id)} />
            <span>{delivery.title}</span>
          </label>}
          {delivery.text && <p>{delivery.text}</p>}
          {delivery.due && <small><CalendarClock size={13} />截止于 {timeLabel(delivery.due)}</small>}
          {instance && <div className="wf-handoff">
            {instance.receipts.filter(r => r.nodeId === id && (remote || tour || kind === 'todo')).map(receipt => {
              const person = roles.find(item => item.id === receipt.roleId)
              if (!person) return null
              const state = kind === 'todo' ? (receipt.handledAt ? '已完成' : '待处理') :
                (receipt.handledAt ? '已读' : '未读')
              const label = '以' + person.name + '身份查看' + (kind === 'todo' ? '待办' : '消息')
              return <button key={person.id} disabled={busy} title={label} aria-label={label}
                data-done={!!receipt.handledAt} onClick={() => (remote && !tour) || kind === 'message' ? inspect(instance.id, id, person.id)
                  : tasks(instance.id, person.id, id)}>
                <Avatar role={person} />{person.name}<span>{state}</span>
              </button>
            })}
          </div>}
          {completed.includes(id) && <small><Check size={13} />已完成</small>}
        </div>}
      </li>)}</ol>
  </div>
}
