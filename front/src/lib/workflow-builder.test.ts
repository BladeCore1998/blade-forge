import { expect, it } from 'vitest'
import { directory } from './workflow-api'
import { fallbackRoles as roles } from './workflow-runtime'
import { locations, simulate, templates } from './workflow'
import { formLines, parseLines } from './workflow-builder'

const targets = directory({ roles, groups: { team: '项目组' } }, roles[0])

it('表单能转成可编辑的步骤，高优先级才复核，审批后分派并通知', () => {
  const source = formLines({ approver: '裴照川', reviewer: '唐见微', highOnly: true,
    assignee: '闻叙白', hours: 24, notify: '{{发起人}}' })
  const { steps, error } = parseLines(source, targets)
  expect(error).toBeUndefined()
  expect(locations(steps).map(item => item.node.id)).toEqual([1, 2, 3, 4, 5])
  const high = simulate({ ...templates[0], steps }, 0)
  expect(high.events.at(-1)?.approver).toBe('裴照川')
  expect(high.remaining?.map(event => event.kind)).toEqual(['branch', 'approval', 'todo', 'message'])
  expect(high.remaining?.at(-1)?.delivery?.to).toBe('乔砚秋')
  const mid = simulate({ ...templates[1], steps }, 0)
  expect(mid.remaining?.map(event => event.kind)).toEqual(['branch', 'todo', 'message'])
})

it('文本编排支持姓名、职务、群组、发起人、时间单位与正文中的空格', () => {
  const { steps, error } = parseLines('消息 项目组 请看 {{事项}}\n等待 30分钟\n待办 设计师 8小时 复查\n审批 项目经理 验收\n消息 发起人 完成', targets)
  expect(error).toBeUndefined()
  expect(steps).toMatchObject([
    { kind: 'message', to: '项目组', text: '请看 {{事项}}' }, { kind: 'delay', minutes: '30' },
    { kind: 'todo', to: '闻叙白', hours: 8 }, { kind: 'approval', to: '裴照川' }, { kind: 'message', to: '{{发起人}}' },
  ])
})

it.each(['审批 项目组 检查', '审批 发起人 反馈', '待办 项目组 4 检查', '消息 未知姓名 通知',
  '等待 10081', '等待 0', '待办 产品经理 169 反馈', '待办 设计师 1.5 评审', '消息 发起人', '通知'])
('标出错误行并阻止应用无效的文本步骤 %s', line => {
  expect(parseLines('消息 项目组 开始\n\n' + line, targets).error).toContain('第 3 行')
})

it('限制总节点数，并拦截仅等待的流程', () => {
  expect(parseLines('高优先级 消息 项目组 变更\n'.repeat(31), targets).error).toContain('60')
  expect(parseLines('等待 30', targets).error).toBeTruthy()
})
