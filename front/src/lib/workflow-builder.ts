import type { Action, Step } from './workflow'
import type { Target } from './workflow-api'

export type Setup = {
  approver: string
  reviewer: string
  highOnly: boolean
  assignee: string
  hours: number
  notify: string
}

// 表单和文本共用一种步骤表示，切换到文本后可以接着编辑。
export function formLines(form: Setup) {
  const { approver, reviewer, highOnly, assignee, hours, notify } = form
  const recipient = (value: string) => value === '{{发起人}}' ? '发起人' : value
  return [
    approver && '审批 ' + approver + ' 审批「{{事项}}」',
    reviewer && (highOnly ? '高优先级 ' : '') + '审批 ' + reviewer + ' 复核「{{事项}}」',
    assignee && '待办 ' + recipient(assignee) + ' ' + hours + '小时 跟进「{{事项}}」',
    notify && '消息 ' + recipient(notify) + ' 「{{事项}}」' + (assignee ? '已安排跟进。' : approver ? '已通过审批。' : '请及时关注。'),
  ].filter(Boolean).join('\n')
}

function actionFor(line: string, id: number, targets: Target[]): Action | string {
  const wait = /^等待\s+(\d{1,5})(?:分钟)?$/.exec(line)
  if (wait && +wait[1] > 0 && +wait[1] <= 10080) return { kind: 'delay', id, minutes: String(+wait[1]) }
  if (/^等待(?:\s|$)/.test(line)) return '等待时间应为 1 至 10080 分钟，例如「等待 30」'
  const parts = /^(审批|消息|待办)\s+(\S+)\s+(.+)$/.exec(line)
  if (!parts) return '按「操作 对象 内容」填写，例如「消息 发起人 已收到」'
  const [, kind, name, body] = parts
  const target = targets.find(item => item.name === name || (item.id === 'actor' && name === '发起人'))
    ?? targets.find(item => !item.group && item.id !== 'actor' && item.title === name)
  if (!target) return '未找到「' + name + '」，请使用通讯录里的姓名、职务或群组'
  const to = target.name
  if (kind === '消息') {
    if (body.length > 4000) return '消息不能超过 4000 字'
    return { kind: 'message', id, to, text: body }
  }
  if (kind === '审批') {
    if (target.group || target.id === 'actor') return '请指定具体的审批人'
    if (body.length > 500) return '审批标题不能超过 500 字'
    return { kind: 'approval', id, to, title: body }
  }
  if (target.group) return '待办只能指派给个人'
  const todo = /^(\d{1,3})(?:小时)?\s+(.+)$/.exec(body)
  if (!todo || +todo[1] > 168) return '待办需要 0 至 168 小时和标题，例如「待办 发起人 4 核对清单」'
  if (todo[2].length > 500) return '待办标题不能超过 500 字'
  return { kind: 'todo', id, to, hours: Number(todo[1]), title: todo[2], text: '' }
}

export function parseLines(source: string, targets: Target[]): { steps: Step[]; error?: string } {
  const steps: Step[] = []
  let id = 0
  let hasAction = false
  for (const [index, raw] of source.split('\n').entries()) {
    const line = raw.trim()
    if (!line) continue
    const priority = /^([高中低])优先级\s+/.exec(line)
    const branchId = priority ? ++id : 0
    const action = actionFor(line.slice(priority?.[0].length ?? 0), ++id, targets)
    const row = '第 ' + (index + 1) + ' 行 · '
    if (typeof action === 'string') return { steps, error: row + action }
    if (id > 60) return { steps, error: row + '最多 60 个操作节点，条件分支也占一个节点' }
    if (action.kind !== 'delay') hasAction = true
    steps.push(priority ? { kind: 'branch', id: branchId, field: '优先级', operator: '等于', value: priority[1],
      yes: [action], no: [] } : action)
  }
  return hasAction ? { steps } : { steps, error: '请至少添加一项审批、待办或消息' }
}
