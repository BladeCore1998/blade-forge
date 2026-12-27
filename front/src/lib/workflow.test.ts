import { describe, expect, it } from 'vitest'
import { decideLocal, fallbackRoles, startLocal } from './workflow-runtime'
import { comparePriorities, createStep, duplicateStep, editSteps, locations, moveStep, renderText, simulate, templates, type Flow, type Step } from './workflow'

const flow = templates[0]
const start = Date.UTC(2026, 0, 1, 0, 30)
const remind: Step = { id: 6, kind: 'message', to: '{{发起人}}', text: '已登记 {{事项}}' }
const firstYes = { index: 0, lane: { parent: 2, side: 'yes' } } as const
const firstNo = { index: 0, lane: { parent: 2, side: 'no' } } as const

it('本地审批按发起时的分支续跑，转交后只有新审批人能处理，待办从通过时开始计时', () => {
  const steps = editSteps(flow.steps, firstYes, 0, { id: 8, kind: 'approval', title: '评审', to: '裴照川' })
  const plan = simulate({ ...flow, steps: [...steps, remind] }, start)
  const run = startLocal('LOCAL-1', flow, plan, fallbackRoles, 'product')
  expect(run.receipts.map(item => item.nodeId)).toEqual([1, 1])
  const transfer = decideLocal(run, fallbackRoles, 'lead', 'transfer', start + 60, 'qa')
  expect(transfer.pending?.assigneeId).toBe('qa')
  expect(decideLocal(transfer, fallbackRoles, 'lead', 'approve', start + 80)).toBe(transfer)
  expect(decideLocal(transfer, fallbackRoles, 'product', 'withdraw', start + 80).status).toBe('withdrawn')
  expect(decideLocal(transfer, fallbackRoles, 'qa', 'reject', start + 80).events).toHaveLength(4)
  const done = decideLocal(transfer, fallbackRoles, 'qa', 'approve', start + 120)
  expect(done.status).toBe('completed')
  expect(done.events.map(e => e.id)).toEqual([0, 1, 2, 8, 3, 6])
  expect(done.events[4].delivery?.due).toBe(start + 120 + 86400000)
  expect(done.receipts.map(item => item.nodeId)).toEqual([1, 1, 3, 6])
})

it('审批节点暂停支路，比较方案时也不会显示尚未执行的投递', () => {
  const steps = editSteps(flow.steps, firstYes, 0, { id: 8, kind: 'approval', title: '评审{{事项}}', to: '裴照川' })
  const approval = simulate({ ...flow, steps }, start)
  expect(approval.events.map(event => event.id)).toEqual([0, 1, 2, 8])
  expect(approval.events.at(-1)?.title).toBe('评审新版首页设计评审')
  expect(comparePriorities({ ...flow, steps })[0].todos).toBe(0)
  expect(simulate({ ...flow, steps: [createStep('approval', 3)] }, start).events).toHaveLength(2)
})

describe('流程编排', () => {
  it('复制分支为每个子节点分配独立编号，副本可单独修改', () => {
    const result = duplicateStep(flow.steps, 2)!
    const items = locations(result.steps)
    expect(items.map(item => item.node.id)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(result.id).toBe(5)
    expect(items[5].slot.lane).toEqual({ parent: 5, side: 'yes' })
    expect(items[5].node).not.toBe(items[2].node)
    const edited = editSteps(result.steps, items[5].slot, 1, remind)
    expect(simulate({ ...flow, steps: edited }, 0).events.map(e => e.kind)).toEqual(
      ['trigger', 'message', 'branch', 'todo', 'branch', 'message'])
    expect(duplicateStep(flow.steps, 0)).toBeUndefined()
    expect(locations(flow.steps)).toHaveLength(4)
  })

  it('在支路里复制消息不会带上后端投递键，也不会移动到主线', () => {
    const steps = editSteps(flow.steps, firstNo, 0, { ...remind, targetKey: 'reply' })
    const result = duplicateStep(steps, remind.id)!
    const added = locations(result.steps).find(item => item.node.id === result.id)!
    expect(added.slot).toEqual({ ...firstNo, index: 1 })
    expect(added.node).toEqual({ ...remind, id: result.id })
  })
  it('可以在支路增删和移动节点，保留另一条支路与原模板', () => {
    const steps = editSteps(flow.steps, firstYes, 0, remind)
    const moved = moveStep(steps, 3, firstNo)
    expect(locations(moved).map(item => item.node.id)).toEqual([1, 2, 6, 3, 4])
    expect(simulate({ ...flow, steps: moved }, start).events.map(e => e.id)).toEqual([0, 1, 2, 6])
    expect(simulate({ ...flow, steps: editSteps(moved, firstYes, 1) }, start).events.map(e => e.id)).toEqual([0, 1, 2])
    expect(locations(flow.steps).map(item => item.node.id)).toEqual([1, 2, 3, 4])
  })

  it('同一条线向下拖动时按移除前的插入位置排序，条件不能嵌套', () => {
    expect(moveStep(flow.steps, 1, { index: 0 })).toBe(flow.steps)
    expect(moveStep(flow.steps, 1, { index: 1 })).toBe(flow.steps)
    const moved = moveStep(flow.steps, 1, { index: 2 })
    expect(moved.map(item => item.id)).toEqual([2, 1])
    expect(moveStep(moved, 1, { index: 0 })).toEqual(flow.steps)
    expect(moveStep(moved, 2, firstNo)).toBe(moved)
    expect(editSteps(moved, firstYes, 0, createStep('branch', 7))).toBe(moved)
  })
})

describe('工作流模拟', () => {
  it('对比优先级时分别校验路径，共用虚拟起点，保持原始输入', () => {
    const steps = editSteps(flow.steps, firstYes, 0, createStep('delay', 9))
    const comparison = comparePriorities({ ...flow, steps })
    expect(comparison.map(p => [p.priority, p.messages, p.todos, p.minutes])).toEqual([
      ['高', 1, 1, 30], ['中', 2, 0, 0], ['低', 2, 0, 0],
    ])
    expect(comparison[0].events.at(-1)?.delivery?.due).toBe(24.5 * 3600000)
    const invalid = editSteps(steps, firstNo, 0, createStep('message', 10))
    const report = comparePriorities({ ...flow, steps: invalid })
    expect(report.map(item => item.error?.id)).toEqual([undefined, 10, 10])
    expect(flow.inputs.优先级).toBe('高')
  })
  it('替换变量一次，保留输入中的模板标记和特殊字符', () => {
    const inputs = { ...flow.inputs, 发起人: '  {{事项}} $& ' }
    expect(renderText('{{发起人}} / {{优先级}} / {{发起人}}', inputs)).toBe('{{事项}} $& / 高 / {{事项}} $&')
  })

  it('分支只执行命中路径并汇合到主线，消息和待办内容均可预览', () => {
    const steps = [...flow.steps, remind]
    const high = simulate({ ...flow, steps }, start)
    expect(high.events.map(event => event.id)).toEqual([0, 1, 2, 3, 6])
    expect(high.events[1].delivery?.text).toContain('乔砚秋 提交了「新版首页设计评审」')
    expect(high.events[3].delivery).toMatchObject({ to: '闻叙白', title: '跟进「新版首页设计评审」', due: start + 86400000 })
    const low = simulate({ ...flow, steps, inputs: { ...flow.inputs, 优先级: '低' } }, start)
    expect(low.events.map(event => event.id)).toEqual([0, 1, 2, 4, 6])
    expect(low.events[3].delivery?.to).toBe('乔砚秋')
  })

  it('延时推进虚拟时钟，多次模拟各自从传入时间开始', () => {
    const delayed: Flow = { ...flow, steps: [createStep('delay', 9), ...flow.steps] }
    const later = start + 30 * 60000
    expect(simulate(delayed, start).events.at(-1)?.delivery?.due).toBe(later + 86400000)
    expect(simulate(flow, start).events[1].time).toBe(start)
  })

  it('在执行前定位命中路径上的空白字段，失败不产生部分结果', () => {
    const steps = editSteps(flow.steps, firstYes, 0, { ...remind, text: '  ' })
    expect(simulate({ ...flow, steps }, start)).toEqual({ events: [], error: { id: 6, message: '请填写消息内容' } })
    expect(simulate({ ...flow, steps, inputs: { ...flow.inputs, 优先级: '中' } }, start).error).toBeUndefined()
    expect(simulate({ ...flow, steps: [createStep('todo', 1)] }, start).error?.message).toBe('请填写执行人')
    expect(simulate({ ...flow, steps: [] }, start).error?.message).toContain('当前路径没有消息或待办')
    expect(simulate({ ...flow, steps: [{ id: 7, kind: 'delay', minutes: '-1' }] }, start).error?.id).toBe(7)
  })
})
