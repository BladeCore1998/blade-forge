import { untilApproval, type Flow, type Plan, type RunEvent } from './workflow'

export type Role = { id: string; name: string; title: string; groups: string[] }
export const fallbackRoles: Role[] = [
  { id: 'product', name: '乔砚秋', title: '产品经理', groups: ['项目组', '产品设计群'] },
  { id: 'design', name: '闻叙白', title: '设计师', groups: ['项目组', '产品设计群'] },
  { id: 'lead', name: '裴照川', title: '项目经理', groups: ['项目组'] },
  { id: 'qa', name: '唐见微', title: '测试工程师', groups: ['项目组'] },
]
export const statusLabels = { waiting: '待审批', completed: '已完成', rejected: '已驳回', withdrawn: '已撤回' }
export const decisionLabels = { approve: '通过', reject: '驳回', transfer: '转交', withdraw: '撤回' }
export type Decision = keyof typeof decisionLabels
export type Receipt = { roleId: string; nodeId: number; handledAt: number | null }
export type WorkflowRun = {
  id: string
  templateId: string
  choices?: Record<string, string>
  name: string
  actorId: string
  sample: boolean
  inputs: Flow['inputs']
  events: RunEvent[]
  receipts: Receipt[]
  status: keyof typeof statusLabels
  version: number
  pending: { nodeId: number; assigneeId: string; title: string } | null
  decisions: { nodeId: number; action: Decision; roleId: string; toRoleId?: string; time: number }[]
}
export type LocalRun = WorkflowRun & { remaining: RunEvent[] }

export function hasApproval(run: WorkflowRun) {
  return !!run.pending || run.decisions.length > 0
}

export function canDecide(run: WorkflowRun, roleId: string, action: Decision) {
  return !!run.pending && roleId === (action === 'withdraw' ? run.actorId : run.pending.assigneeId)
}

// 本地实例只消费发起时已校验的路径。画布或当前角色的后续变更不影响该实例。
function advance(run: LocalRun, plan: Plan, roles: Role[]): LocalRun {
  const last = plan.events.at(-1)
  const approver = last?.kind === 'approval' && roles.find(role => role.name === last.approver)
  const pending = approver ? { nodeId: last.id, assigneeId: approver.id, title: last.title! } : null
  const receipts = plan.events.flatMap(({ id, kind, delivery }) => !delivery ? [] : roles
    .filter(role => role.name === delivery.to || (kind === 'message' && role.groups.includes(delivery.to)))
    .map(role => ({ nodeId: id, roleId: role.id, handledAt: null })))
  return {
    ...run, pending, status: pending ? 'waiting' : 'completed', remaining: plan.remaining ?? [],
    events: [...run.events, ...plan.events], receipts: [...run.receipts, ...receipts],
  }
}

export function startLocal(id: string, flow: Flow, plan: Plan, roles: Role[], actorId: string) {
  return advance({
    id, actorId, templateId: '', name: flow.name, sample: false, inputs: flow.inputs,
    status: 'waiting', version: 0, pending: null, events: [], decisions: [], receipts: [], remaining: [],
  }, plan, roles)
}

export function decideLocal(run: LocalRun, roles: Role[], roleId: string, action: Decision,
  now: number, toRoleId?: string): LocalRun {
  const actor = roles.find(person => person.id === roleId)
  const target = roles.find(person => person.id === toRoleId)
  if (!actor || !run.pending || !canDecide(run, roleId, action)) return run
  if (action === 'transfer' ? !target || target === actor : toRoleId !== undefined) return run
  const last = run.events.at(-1)!
  const time = Math.max(now, last.time, run.decisions.at(-1)?.time ?? 0)
  const decision = { nodeId: last.id, roleId, action, time, toRoleId }
  const detail = target ? '等待 ' + target.name + ' 审批' : actor.name + ' 已' + decisionLabels[action]
  const next = {
    ...run, version: run.version + 1, decisions: [...run.decisions, decision],
    events: [...run.events.slice(0, -1), { ...last, detail }],
  }
  if (target) return { ...next, pending: { ...run.pending, assigneeId: target.id } }
  if (action === 'approve') return advance(next, untilApproval(run.remaining, time - last.time), roles)
  return { ...next, pending: null, remaining: [], status: action === 'reject' ? 'rejected' : 'withdrawn' }
}
