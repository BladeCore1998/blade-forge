import { expect, it } from 'vitest'
import { simulate, type Flow, type Step } from './workflow'
import { decideLocal, fallbackRoles as roles, startLocal } from './workflow-runtime'
import { scenes, tourGuide, type Scene, type TourStep } from './workflow-tour'

const actor = roles[3]
const inputs = { 事项: '验收报告', 发起人: actor.name, 优先级: '中' }
const message: Step = { id: 8, kind: 'message', to: '{{发起人}}', text: '收到 {{事项}}' }
const ctx = { roles, viewer: actor.id, connected: false }

it('每个场景从当前发起人开始，离线不显示保存步骤，步骤标识唯一', () => {
  for (const scene of Object.keys(scenes) as Scene[]) {
    const options = { ...ctx, scene, stage: 'trigger' as const, flow: { name: '', inputs, steps: [] } }
    const { steps, hint } = tourGuide(options)
    const ids = steps.map(item => item.id)
    expect(hint.text).toContain(actor.name)
    expect(ids.at(-1)).toBe('done')
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).not.toContain('save')
    const connected = tourGuide({ ...options, connected: true, stage: 'run' })
    expect(connected.next).toBe('save')
  }
})

it('退回条件设置后沿用两条消息，重新选优先级时同步预览和运行目标', () => {
  const flow: Flow = { name: '', inputs, steps: [
    { id: 5, kind: 'branch', field: '优先级', operator: '等于', value: '高',
      yes: [{ ...message, id: 7, text: '加急 {{事项}}' }], no: [message] },
  ] }
  const guide = (stage: TourStep) => tourGuide({ ...ctx, scene: 'branch', flow, stage })
  expect(guide('condition').next).toBe('directory')
  expect(guide('body').next).toBe('otherDirectory')
  expect(guide('otherDirectory').hint.node).toBe(8)
  expect(guide('run').back).toBe('choosePath')
  expect(guide('run').hint.text).toContain('收到 验收报告')
  flow.inputs = { ...inputs, 优先级: '高' }
  expect(guide('run').hint.text).toContain('加急 验收报告')
  expect(guide('run').hint.target).toContain('data-level="高"')
})

it('转交按实际处理人推进，收到本次通知的已读回执才完成', () => {
  const [first, last] = roles
  const flow: Flow = { name: '', inputs, steps: [
    { id: 3, kind: 'approval', title: '审核', to: first.name }, message,
  ] }
  let run = startLocal('lesson', flow, simulate(flow, 100), roles, actor.id)
  const guide = (viewer: string, popup = 'tasks') => tourGuide({
    ...ctx, scene: 'transfer', stage: 'run', flow, run, viewer, popup,
  }).hint
  expect(guide(first.id).id).toBe('transfer')
  run = decideLocal(run, roles, first.id, 'transfer', 101, last.id)
  expect(guide(first.id).id).toBe('switchReviewer')
  expect(guide(last.id).id).toBe('finalApprove')
  run = decideLocal(run, roles, last.id, 'approve', 102)
  expect(guide(last.id).id).toBe('delivery')
  expect(guide(actor.id, 'backend').id).toBe('read')
  run.receipts[0].handledAt = 103
  const done = guide(actor.id, 'backend')
  expect(done.id).toBe('done')
  expect(done.text).toContain(actor.name + '已读')
})
