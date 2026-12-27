export const fields = ['事项', '发起人', '优先级'] as const
export const priorities = ['高', '中', '低']
export const operators = ['等于', '不等于', '包含'] as const
export const sides = { yes: '满足条件', no: '其他情况' }
export const labels = {
  trigger: '手动触发', message: '发送消息', todo: '创建待办', approval: '人工审批', branch: '条件分支', delay: '延时等待',
}

type Field = typeof fields[number]
export type Inputs = Record<Field, string>
export type Action =
  | { id: number; kind: 'approval'; to: string; title: string; targetKey?: string }
  | { id: number; kind: 'message'; to: string; text: string; targetKey?: string }
  | { id: number; kind: 'todo'; to: string; title: string; text: string; hours: number; targetKey?: string }
  | { id: number; kind: 'delay'; minutes: string }
type Branch = {
  id: number
  kind: 'branch'
  field: Field
  operator: typeof operators[number]
  value: string
  yes: Action[]
  no: Action[]
}
export type Step = Action | Branch
export type Flow = { name: string; inputs: Inputs; steps: Step[] }
export type Side = keyof typeof sides
export type Slot = { index: number; lane?: { parent: number; side: Side } }

export function createStep(kind: Step['kind'], id: number): Step {
  switch (kind) {
    case 'message': return { id, kind, to: '', text: '' }
    case 'todo': return { id, kind, to: '', title: '', text: '', hours: 24 }
    case 'approval': return { id, kind, to: '裴照川', title: '审批「{{事项}}」' }
    case 'delay': return { id, kind, minutes: '30' }
    case 'branch': return { id, kind, field: '优先级', operator: '等于', value: '高', yes: [], no: [] }
  }
}

const inputs = { 事项: '新版首页设计评审', 发起人: '乔砚秋', 优先级: '高' }
export const templates: (Flow & { icon: keyof typeof labels; description: string })[] = [
  {
    name: '需求分派与通知',
    icon: 'branch',
    description: '先通知团队，再按优先级分派待办或发回执。',
    inputs,
    steps: [
      { id: 1, kind: 'message', to: '产品设计群', text: '{{发起人}} 提交了「{{事项}}」，优先级为{{优先级}}，请大家及时跟进。' },
      {
        id: 2, kind: 'branch', field: '优先级', operator: '等于', value: '高',
        yes: [{ id: 3, kind: 'todo', to: '闻叙白', title: '跟进「{{事项}}」', text: '请与 {{发起人}} 确认需求细节，安排评审。', hours: 24 }],
        no: [{ id: 4, kind: 'message', to: '{{发起人}}', text: '你的需求「{{事项}}」已收到，排期确认后会再通知你。' }],
      },
    ],
  },
  {
    name: '上线审批',
    icon: 'approval',
    description: '项目经理审批，高优先级加签测试复核。通过后分派待办并通知发起人。',
    inputs: { 事项: '新版首页上线', 发起人: '乔砚秋', 优先级: '中' },
    steps: [
      { id: 1, kind: 'approval', to: '裴照川', title: '确认「{{事项}}」上线计划' },
      { id: 2, kind: 'branch', field: '优先级', operator: '等于', value: '高',
        yes: [{ id: 3, kind: 'approval', to: '唐见微', title: '复核「{{事项}}」测试结果' }], no: [] },
      { id: 4, kind: 'todo', to: '闻叙白', title: '执行「{{事项}}」发布检查', text: '核对最终版本，完成后同步 {{发起人}}。', hours: 4 },
      { id: 5, kind: 'message', to: '{{发起人}}', text: '「{{事项}}」审批已通过，已安排发布检查。' },
    ],
  },
  {
    name: '会议提醒',
    icon: 'delay',
    description: '会前半小时和会议开始时各发一条提醒。',
    inputs: { 事项: '产品周会', 发起人: '裴照川', 优先级: '中' },
    steps: [
      { id: 1, kind: 'message', to: '项目组', text: '{{发起人}} 发起的「{{事项}}」将在 30 分钟后开始，请准备好进度简报。' },
      { id: 2, kind: 'delay', minutes: '30' },
      { id: 3, kind: 'message', to: '项目组', text: '「{{事项}}」现在开始，请大家进入会议室。' },
    ],
  },
  {
    name: '交付检查',
    icon: 'todo',
    description: '给发起人创建一项 4 小时内到期的待办。',
    inputs: { 事项: '移动端交付', 发起人: '唐见微', 优先级: '高' },
    steps: [
      { id: 1, kind: 'todo', to: '{{发起人}}', title: '核对{{事项}}清单', text: '检查设计稿与验收说明是否齐全。', hours: 4 },
    ],
  },
  { name: '空白工作流', icon: 'trigger', description: '从手动触发开始，自行添加节点。', inputs, steps: [] },
]

export function locations(steps: Step[]) {
  const items: { node: Step; slot: Slot; length: number }[] = []
  steps.forEach((node, index) => {
    items.push({ node, slot: { index }, length: steps.length })
    if (node.kind !== 'branch') return
    for (const side of ['yes', 'no'] as const) {
      const lane = { parent: node.id, side }
      node[side].forEach((action, i) => items.push({ node: action, slot: { index: i, lane }, length: node[side].length }))
    }
  })
  return items
}

// 主线上的条件可以串联。两条支路只容纳操作，执行后回到主线。
export function editSteps(steps: Step[], { index, lane }: Slot, remove: number, insert?: Step): Step[] {
  if (!lane) return [...steps.slice(0, index), ...(insert ? [insert] : []), ...steps.slice(index + remove)]
  if (insert?.kind === 'branch') return steps
  return steps.map(node => {
    if (node.id !== lane.parent || node.kind !== 'branch') return node
    const list = node[lane.side]
    return { ...node, [lane.side]: [...list.slice(0, index), ...(insert ? [insert] : []), ...list.slice(index + remove)] }
  })
}

export function moveStep(steps: Step[], id: number, target: Slot) {
  const source = locations(steps).find(item => item.node.id === id)
  if (!source || (source.node.kind === 'branch' && target.lane)) return steps
  const { index, lane } = source.slot
  const sameLane = lane?.parent === target.lane?.parent && lane?.side === target.lane?.side
  if (sameLane && (target.index === index || target.index === index + 1)) return steps
  const offset = sameLane && index < target.index ? 1 : 0
  return editSteps(editSteps(steps, source.slot, 1), { ...target, index: target.index - offset }, 0, source.node)
}

// 复制后的节点属于本地画布。模板的投递位置只能对应原来的节点。
export function duplicateStep(steps: Step[], id: number) {
  const nodes = locations(steps)
  const source = nodes.find(item => item.node.id === id)
  if (!source) return
  let next = nodes.reduce((max, item) => Math.max(max, item.node.id), 0) + 1
  function copy(action: Action): Action {
    const cloned = { ...action, id: next++ }
    if ('targetKey' in cloned) delete cloned.targetKey
    return cloned
  }
  const { node, slot } = source
  const cloned = node.kind === 'branch'
    ? { ...node, id: next++, yes: node.yes.map(copy), no: node.no.map(copy) } : copy(node)
  return { steps: editSteps(steps, { ...slot, index: slot.index + 1 }, 0, cloned), id: cloned.id }
}

export function renderText(value: string, data: Inputs) {
  return value.replace(/\{\{(事项|发起人|优先级)\}\}/g, (_, key: Field) => data[key].trim()).trim()
}

export function chooseSide(node: Branch, data: Inputs): Side {
  const value = data[node.field].trim()
  const test = node.value.trim()
  const match = node.operator === '包含' ? value.includes(test) :
    node.operator === '等于' ? value === test : value !== test
  return match ? 'yes' : 'no'
}

export function condition(node: Branch) {
  return [node.field, node.operator, node.value.trim() || '…'].join(' ')
}

export type RunEvent = {
  id: number
  kind: keyof typeof labels
  time: number
  detail: string
  title?: string
  approver?: string
  side?: Side
  delivery?: { to: string; text: string; title?: string; due?: number }
}
export type Plan = { events: RunEvent[]; remaining?: RunEvent[]; error?: { id: number; message: string } }

// 先校验整条命中路径，未执行的步骤单独保存，不生成回执。通过后用实际等待时长校准虚拟时间。
export function untilApproval(steps: RunEvent[], offset = 0): Plan {
  const index = steps.findIndex(step => step.kind === 'approval')
  const events = !offset ? steps : steps.map(step => {
    const delivery = step.delivery
    return { ...step, time: step.time + offset,
      delivery: delivery?.due ? { ...delivery, due: delivery.due + offset } : delivery }
  })
  return index < 0 ? { events } : { events: events.slice(0, index + 1), remaining: events.slice(index + 1) }
}

// 三条路径使用同一个虚拟起点，比较时不投递、不更新运行记录。
export function comparePriorities(flow: Flow) {
  return priorities.map(priority => {
    const inputs = { ...flow.inputs, 优先级: priority }
    const { events, error } = simulate({ ...flow, inputs }, 0)
    return {
      priority, events, error,
      messages: events.filter(event => event.kind === 'message').length,
      todos: events.filter(event => event.kind === 'todo').length,
      minutes: (events.at(-1)?.time ?? 0) / 60000,
    }
  })
}

export function simulate(flow: Flow, start: number): Plan {
  const { inputs, steps } = flow
  const fail = (id: number, message: string) => ({ events: [], error: { id, message } })
  for (const field of fields) {
    if (!inputs[field].trim()) return fail(0, '请填写' + field)
  }
  let time = start
  const events: RunEvent[] = [{ id: 0, kind: 'trigger', detail: inputs.事项.trim(), time }]
  function runAction(node: Action) {
    const { kind, id } = node
    if (kind === 'delay') {
      const minutes = Number(node.minutes)
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) return '等待时间应为 1 到 10080 的整数'
      time += minutes * 60000
      events.push({ id, kind, time, detail: '快进 ' + minutes + ' 分钟' })
      return
    }
    const to = renderText(node.to, inputs)
    if (kind === 'approval') {
      const title = renderText(node.title, inputs)
      if (!to) return '请选择审批人'
      if (!title) return '请填写审批标题'
      events.push({ id, kind, time, title, approver: to, detail: '等待 ' + to + ' 审批' })
      return
    }
    const text = renderText(node.text, inputs)
    if (kind === 'message') {
      if (!to) return '请填写接收人'
      if (!text) return '请填写消息内容'
      events.push({ id, kind, time, detail: '发送至 ' + to, delivery: { to, text } })
    } else {
      const title = renderText(node.title, inputs)
      if (!to) return '请填写执行人'
      if (!title) return '请填写待办标题'
      const due = node.hours ? time + node.hours * 3600000 : undefined
      events.push({ id, kind, time, detail: '指派给 ' + to, delivery: { to, title, text, due } })
    }
  }
  for (const node of steps) {
    if (node.kind === 'branch') {
      if (!node.value.trim()) return fail(node.id, '请填写比较值')
      const side = chooseSide(node, inputs)
      events.push({ id: node.id, kind: node.kind, time, detail: condition(node) + ' · ' + sides[side], side })
      for (const child of node[side]) {
        const error = runAction(child)
        if (error) return fail(child.id, error)
      }
    } else {
      const error = runAction(node)
      if (error) return fail(node.id, error)
    }
  }
  if (!events.some(event => event.delivery || event.kind === 'approval')) return fail(0, '当前路径没有消息或待办，也没有审批，请添加操作或调整输入。')
  return untilApproval(events)
}
