import { useEffect, useRef, useState } from 'react'
import { fields, labels, priorities, type Action, type Flow } from './workflow'
import { statusLabels, type Decision, type Role, type WorkflowRun } from './workflow-runtime'

export type { Role, WorkflowRun as ServerRun } from './workflow-runtime'
export type Preset = Omit<Flow, 'inputs'> & {
  id: string
  icon: keyof typeof labels
  description: string
  savedAt?: number
  inputs: Omit<Flow['inputs'], '发起人'> & { 发起人?: string }
}
export type Session = {
  sessionId: string; templates: Preset[]; roles: Role[]; groups: Record<string, string>; runs: WorkflowRun[]
  activeConfigId?: string | null
  activeRunId?: string | null
}
export type Target = { id: string; name: string; title: string; members: Role[]; group?: boolean }
export type Choices = Record<string, string>
type Snapshot = Pick<Session, 'runs'>

export function directory(session: Pick<Session, 'groups' | 'roles'>, actor: Role): Target[] {
  const groups = Object.entries(session.groups ?? {}).map(([id, name]) => {
    const members = session.roles.filter(r => r.groups.includes(name))
    return { id, name, members, title: members.map(r => r.name).join('、'), group: true }
  })
  return [
    ...groups,
    { id: 'actor', name: '{{发起人}}', members: [actor], title: '跟随发起角色' },
    ...session.roles.map(role => ({ ...role, members: [role] })),
  ]
}

// 运行已有版本时只提交名册选项 ID。画布内容仅在主动保存配置时提交。
export function applyChoices(flow: Flow, targets: Target[], choices: Choices): Flow {
  if (!Object.keys(choices).length) return flow
  function assign(node: Action): Action {
    if (node.kind === 'delay' || !node.targetKey) return node
    const choice = choices[node.targetKey]
    const target = targets.find(item => item.id === choice)
    return target ? { ...node, to: target.name } : node
  }
  return { ...flow, steps: flow.steps.map(node => node.kind === 'branch'
    ? { ...node, yes: node.yes.map(assign), no: node.no.map(assign) } : assign(node)) }
}

export function instantiate(template: Preset, role: Role) {
  return { ...template, inputs: { 发起人: role.name, ...template.inputs } }
}

// 后端按不可变配置版本执行，编辑后的画布可先本地试跑。
export function matchingPreset(session: Session, flow: Flow, role: Role) {
  return session.templates.find(t => t.steps === flow.steps && t.name === flow.name &&
    t.inputs.事项 === flow.inputs.事项 && flow.inputs.发起人 === (t.inputs.发起人 ?? role.name) && priorities.includes(flow.inputs.优先级))
}

export function inbox(runs: WorkflowRun[], roleId: string) {
  return runs.flatMap(run => run.receipts.filter(r => r.roleId === roleId).map(receipt => ({
    run, receipt, event: run.events.find(event => event.id === receipt.nodeId)!,
  })))
}

type Operation =
  | { path: 'snapshot' }
  | ({ path: 'configs'; roleId: string; run: boolean } & Flow)
  | { path: 'runs'; roleId: string; templateId: string; priority: string; targets?: Choices }
  | { path: 'decisions'; roleId: string; runId: string; nodeId: number; version: number; action: Decision; toRoleId?: string }
  | { path: 'receipts'; roleId: string; runId: string; nodeId: number; handled: boolean }

class SessionExpired extends Error {}

// 按浏览器区分工作区。只在本机保留随机凭据和角色偏好，业务数据从工作流接口读取。
const workspaceKey = 'blade-forge.workflow.workspace.v1'
const viewerKey = 'blade-forge.workflow.role.v1'
function readKey(key: string) {
  try { return localStorage.getItem(key) ?? '' } catch { return '' }
}
export function rememberRole(roleId: string) {
  try { localStorage.setItem(viewerKey, roleId) } catch { /* 禁用存储时只在本页切换 */ }
}

async function request(path: string, body: object | undefined, isCurrent: () => boolean): Promise<Session | Snapshot> {
  const signal = AbortSignal.timeout(20000)
  const post = () => fetch('/api/v1/workflow/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
    body: body ? JSON.stringify(body) : undefined, signal,
  })
  let res = await post()
  // 回执设置的是目标状态，重复提交不会重复办理。启动流程和审批等操作不能重放。
  if (path === 'receipts' && res.status === 503) {
    await new Promise(resolve => setTimeout(resolve, 200))
    if (isCurrent() && !signal.aborted) res = await post()
  }
  if (res.status === 410) throw new SessionExpired('工作区会话已过期，重新连接将创建新工作区。')
  if (res.status === 403) throw new Error('当前角色无权处理，请切换角色。')
  if (res.status === 409) throw new Error('审批状态已更新，请刷新数据。')
  if (res.status === 422) {
    const detail = (await res.json()).detail
    throw new Error(typeof detail === 'string' ? detail : '请检查全部节点的必填项、输入长度和等待时间。')
  }
  if (!res.ok) throw new Error('工作流服务暂时不可用。')
  const data = await res.json()
  if (!Array.isArray(data?.runs) || (path === 'runs' && !data.runs.length) || !data.runs.every((run: WorkflowRun) =>
    run.id && fields.every(field => run.inputs?.[field]) && Array.isArray(run.events) && run.events.length &&
    statusLabels[run.status] && Array.isArray(run.decisions) && run.version === run.decisions.length &&
    (run.status === 'waiting' ? run.pending?.assigneeId && run.pending.nodeId === run.events.at(-1)?.id : !run.pending) &&
    Array.isArray(run.receipts) && run.receipts.every(r => run.events.some(e => e.id === r.nodeId && e.delivery)))) {
    throw new Error('运行数据无效。')
  }
  if ((path === 'sessions' || path === 'configs') && (!data.sessionId || !Array.isArray(data.roles) || !data.roles.length ||
      !data.roles.every((role: Role) => role.id && role.name && role.title && Array.isArray(role.groups)) ||
      !Array.isArray(data.templates) || !data.templates.length ||
      !data.templates.every((t: Preset) => t.id && t.inputs?.事项 && Array.isArray(t.steps) && labels[t.icon]))) {
    throw new Error('工作流配置无效。')
  }
  return data
}

export function useWorkflowServer() {
  const [session, setSession] = useState<Session>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [expired, setExpired] = useState(false)
  const [remembered, setRemembered] = useState(true)
  const [initialRole] = useState(() => readKey(viewerKey))
  const requestId = useRef(0)

  async function send(operation?: Operation) {
    const id = ++requestId.current
    setBusy(true)
    setError('')
    try {
      const { path, ...params } = operation ?? { path: 'sessions' }
      const saved = !operation && !expired && readKey(workspaceKey)
      const body = operation ? { sessionId: session!.sessionId, ...params }
        : saved && /^[0-9a-f]{32}$/.test(saved) ? { sessionId: saved } : undefined
      const data = await request(path, body, () => id === requestId.current)
      if (id !== requestId.current) return
      const next = 'sessionId' in data ? data : { ...session!, runs: data.runs }
      if (!operation) {
        try {
          localStorage.setItem(workspaceKey, next.sessionId)
          setRemembered(true)
        } catch { setRemembered(false) }
        if (!body) rememberRole(next.roles[0].id)
      }
      setExpired(false)
      setSession(next)
      return next
    } catch (e) {
      if (id === requestId.current) {
        if (e instanceof SessionExpired) setExpired(true)
        setError(e instanceof Error && e.name === 'Error' ? e.message :
          operation ? '连接中断，请重新连接并核对最新记录后再操作。' : '暂时无法打开工作区。')
      }
    } finally {
      if (id === requestId.current) setBusy(false)
    }
  }
  useEffect(() => {
    void send()
    return () => { requestId.current++ }
  }, [])
  return { session, busy, error, expired, initialRole, remembered, send }
}
