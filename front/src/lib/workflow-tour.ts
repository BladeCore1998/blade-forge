import { labels, renderText, type Flow, type Step } from './workflow'
import type { Role, WorkflowRun } from './workflow-runtime'

export const scenes = {
  basic: {
    title: '基础审批', name: '申请审批与通知', sample: '春季活动页上线', minutes: 2,
    description: '从空白画布出发，提交一份上线申请，审批通过后自动通知发起人。',
    path: ['填写事项，选择审批人', '配置审批通过后的消息', '切换身份审批，查收通知'],
  },
  branch: {
    title: '条件分支', name: '按优先级分流通知', sample: '支付页面显示异常', minutes: 3,
    description: '紧急问题需要立即跟进，普通问题进入排期。用优先级决定发送哪条通知。',
    path: ['设置优先级判断条件', '为两条支路分别编写消息', '对比路径，选择一种优先级运行并查收'],
  },
  multi: {
    title: '多级审批', name: '两级发布审批', sample: '移动端版本发布', minutes: 3,
    description: '安排两位同事依次把关。只有初审和复核都通过，发起人才会收到发布通知。',
    path: ['指定不同的初审人和复核人', '配置最终通知，发起申请', '依次办理两级审批，核对结果'],
  },
  transfer: {
    title: '转交审批', name: '审批转交与通知', sample: '展会物料采购', minutes: 3,
    description: '原审批人暂时无法处理采购申请。将同一项审批转交给另一位同事接手。',
    path: ['设置审批人和通过通知', '发起申请，选择接手人并确认转交', '切换到接手人审批，回到收件箱'],
  },
  todo: {
    title: '创建待办', name: '交付检查待办', sample: '首页视觉稿交付', minutes: 2,
    description: '给同事分派一项有截止时间的检查任务，体验从创建到办结的全过程。',
    path: ['选择执行人，填写待办标题', '设置截止时间和检查说明', '运行流程，到任务中心完成待办'],
  },
} as const
export type Scene = keyof typeof scenes

export type TourStep = 'trigger' | 'subject' | 'addApproval' | 'approval' | 'reviewer' | 'addSecond' | 'second' |
  'secondReviewer' | 'addMessage' | 'message' | 'directory' | 'actor' | 'body' | 'addBranch' | 'branch' |
  'condition' | 'addOther' | 'otherMessage' | 'otherDirectory' | 'otherActor' | 'otherBody' | 'compare' |
  'choosePath' | 'addTodo' | 'todo' | 'todoDirectory' | 'assignee' | 'todoTitle' | 'deadline' | 'notes' |
  'run' | 'save' | 'handoff' | 'approve' | 'switchReviewer' | 'finalApprove' | 'transfer' | 'transferTo' |
  'confirmTransfer' | 'delivery' | 'read' | 'completeTodo' | 'done'

type Hint = {
  id: TourStep
  target: string
  title: string
  text: string
  node?: number
  sample?: string
  invalid?: string
  // 已添加节点对应的连线和菜单只走一次，回退时保留编辑过的节点。
  installed?: boolean
  menu?: boolean
  manual?: boolean
}

export type Guide = {
  hint: Hint
  steps: Hint[]
  next?: TourStep
  back?: TourStep
  panel: boolean
  scene: Scene
}

type Context = {
  scene: Scene
  stage: TourStep
  flow: Flow
  connected: boolean
  roles: Role[]
  viewer: string
  run?: WorkflowRun
  transfer?: string
  popup?: string | object
}

function required(text: string, field: string, limit = 500) {
  return !text.trim() ? '请先填写' + field : text.trim().length > limit ? field + '不能超过 ' + limit + ' 字' : undefined
}

function brief(text: string) {
  return text.length > 40 ? text.slice(0, 40) + '…' : text
}

// 每个场景由配置步骤和运行步骤组成。配置由实际控件推进，运行阶段由实例、审批记录和回执推进。
export function tourGuide(ctx: Context): Guide {
  const { scene, stage, flow, connected, roles, viewer, run, popup, transfer } = ctx
  const steps: Hint[] = []
  const { 事项: subject, 发起人: actor, 优先级: priority } = flow.inputs
  const branch = flow.steps[0]?.kind === 'branch' ? flow.steps[0] : undefined
  const person = (id?: string) => roles.find(item => item.id === id)?.name
  const initial = flow.steps[0]?.kind === 'approval' ? flow.steps[0].to : ''
  const second = flow.steps[1]?.kind === 'approval' ? flow.steps[1].to : ''
  const isTodo = scene === 'todo'
  const isBranch = scene === 'branch'
  const isMulti = scene === 'multi'
  const isTransfer = scene === 'transfer'

  function step(id: TourStep, target: string, title: string, text: string, options: Omit<Hint, 'id' | 'target' | 'title' | 'text'> = {}) {
    steps.push({ id, target, title, text, ...options })
  }

  function insert(add: TourStep, menu: TourStep, kind: Step['kind'], slot: number | 'yes' | 'no',
    title: string, text: string, explanation: string) {
    const installed = typeof slot === 'number' ? !!flow.steps[slot] : !!branch?.[slot].length
    step(add, '.wf-graph [data-insert="' + slot + '"]', title, text, { installed })
    step(menu, '.wf-dialog .wf-palette button[data-kind="' + kind + '"]', '选择' + labels[kind], explanation,
      { installed, menu: true })
  }

  function notification(other = false) {
    const index = isMulti ? 2 : 1
    const message = isBranch ? branch?.[other ? 'no' : 'yes'][0] : flow.steps[index]
    const node = message?.id
    const path = other ? '其他情况' : '满足条件'
    const sample = isBranch ? other ? '「{{事项}}」已登记，将按计划排期。' : '紧急提醒：「{{事项}}」请立即跟进。' :
      isMulti ? '「{{事项}}」初审和复核均已通过，可以发布。' : '「{{事项}}」审批已通过，请按计划执行。'
    insert(other ? 'addOther' : 'addMessage', other ? 'otherMessage' : 'message', 'message',
      isBranch ? other ? 'no' : 'yes' : index,
      isBranch ? '配置「' + path + '」支路' : '在审批之后添加通知',
      isBranch ? '点击「' + path + '」上的加号，为' + (other ? '中、低' : '高') + '优先级配置通知。' :
        '点击' + (isMulti ? '复核节点' : '「人工审批」') + '下方的加号。全部审批完成后才会发送这条通知。',
      isBranch ? '给「' + path + '」添加一条消息。每次只执行命中的支路。' : '点击「发送消息」，给申请人发一条审批结果通知。')
    step(other ? 'otherDirectory' : 'directory', '.wf-inspector .wf-address button', '打开通讯录',
      '点击「通讯录」，让消息自动发给本次申请的发起人。', { node })
    step(other ? 'otherActor' : 'actor', '.wf-directory [data-target="actor"]', '选择「发起人」',
      '这次会发给' + actor + '。换人发起时，接收人也会跟着改变。', { menu: true })
    const body = message?.kind === 'message' ? message.text : ''
    step(other ? 'otherBody' : 'body', '.wf-inspector textarea[name="text"]',
      isBranch ? other ? '写一条排期回执' : '写一条紧急通知' : '写一条通过通知',
      '输入消息或填入示例。运行时，{{事项}} 会替换成你填写的事项。',
      { node, manual: true, sample, invalid: required(body, '消息内容', 4000) })
  }

  step('trigger', '.wf-node[data-id="0"]', '先打开手动触发',
    '点击画布上的「手动触发」，设置' + actor + '要提交的事项。这里是每次运行的起点。')
  step('subject', '.wf-inspector [data-field="事项"]', '填写事项',
    '写一个具体的事项，或填入示例。后面的节点可以用 {{事项}} 引用它。',
    { node: 0, manual: true, sample: scenes[scene].sample, invalid: required(subject, '事项') })

  if (isTodo) {
    const todo = flow.steps[0]?.kind === 'todo' ? flow.steps[0] : undefined
    const node = todo?.id
    insert('addTodo', 'todo', 'todo', 0, '添加一项待办', '点击「手动触发」下面的加号。',
      '点击「创建待办」。流程会直接分派任务，无需等到任务办完才结束。')
    step('todoDirectory', '.wf-inspector .wf-address button', '打开通讯录', '选择一名具体的执行人，待办不能分派给群组。', { node })
    step('assignee', '.wf-directory', '选一位同事执行', '点击一位同事，稍后你将以对方的身份在任务中心处理待办。', { menu: true })
    step('todoTitle', '.wf-inspector input[name="title"]', '为待办命名', '标题会出现在「我的待办」列表中。写清楚要做什么。',
      { node, manual: true, sample: '检查「{{事项}}」交付清单', invalid: required(todo?.title ?? '', '待办标题') })
    step('deadline', '.wf-inspector [data-field="hours"]', '设置截止时间',
      '从下拉框选择完成时限，例如 4 小时。截止时间从任务创建时开始计算。',
      { node, manual: true, invalid: todo?.hours ? undefined : '请选择一个时限' })
    step('notes', '.wf-inspector textarea[name="text"]', '补充检查说明', '告诉执行人检查哪些内容、完成后与谁确认。',
      { node, manual: true, sample: '核对设计稿、标注和切图，确认后同步 {{发起人}}。', invalid: required(todo?.text ?? '', '待办说明', 4000) })
  } else if (isBranch) {
    insert('addBranch', 'branch', 'branch', 0, '添加分流规则', '点击「手动触发」下面的加号，在主线上加入判断。',
      '选择「条件分支」。满足条件和其他情况会进入不同路径，最后再汇合。')
    step('condition', '.wf-inspector [data-field="condition"]', '设为「优先级 等于 高」',
      '判断字段和比较方式已设好。把比较值选为「高」，让紧急问题单独处理。',
      { node: branch?.id, manual: true, invalid: branch?.value === '高' ? undefined : '请选择「高」' })
    notification()
    notification(true)
    step('compare', '.wf-compare-open', '对比两条路径', '点击「对比试跑」，先预览三种优先级。预览不会投递消息。')
    step('choosePath', '.wf-compare-tabs', '选择要验证的优先级',
      '高优先级走「满足条件」，中、低走「其他情况」。点击一种优先级，核对将发送的消息。', { menu: true })
  } else {
    insert('addApproval', 'approval', 'approval', 0, '插入第一个节点', '点击「手动触发」下方的加号。',
      '流程将在这个节点暂停，等待' + (isMulti ? '第一位审批人完成初审。' : '审批人处理。'))
    step('reviewer', '.wf-inspector [data-field="approver"]', isMulti ? '指定初审人' : '指定一位审批人',
      isTransfer ? '选择最先收到审批的同事。稍后由这位同事把审批转交给其他人。' : '选一位同事审批。审批标题会自动带上刚才的事项。',
      { node: flow.steps[0]?.id, manual: true, invalid: !initial ? '请选择审批人' : initial === actor ? '请选择发起人以外的同事' : undefined })
    if (isMulti) {
      insert('addSecond', 'second', 'approval', 1, '添加第二级审批', '点击初审节点下方的加号，让复核排在初审之后。',
        '再次选择「人工审批」。初审通过后才会生成复核任务。')
      step('secondReviewer', '.wf-inspector [data-field="approver"]', '指定复核人',
        '初审由' + initial + '负责，请选择另一位同事复核。',
        { node: flow.steps[1]?.id, manual: true, invalid: !second ? '请选择复核人' :
          [initial, actor].includes(second) ? '复核人应与初审人、发起人不同' : undefined })
    }
    notification()
  }

  const chosen = branch?.[priority === '高' ? 'yes' : 'no'][0]
  const preview = chosen?.kind === 'message' ? brief(renderText(chosen.text, flow.inputs)) : ''
  step('run', isBranch ? '.wf-scenarios [data-level="' + priority + '"] footer button' : '.wf-tools .wf-primary',
    isBranch ? '运行' + priority + '优先级' : isTodo ? '分派待办' : '发起这次申请',
    isBranch ? '这条路径将发送「' + preview + '」。点击高亮按钮运行，也可返回改选优先级。' :
      '点击「模拟运行」，以' + actor + '的身份' + (isTodo ? '创建待办。' : '发起审批。') +
      (connected ? '下一步可以选择是否保存。' : '本次为试跑，刷新后会清空。'))
  if (connected) step('save', '.wf-save-actions', '选择运行方式',
    '想先练习，点「不保存，仅试跑」。选「保存并运行」会保留配置和记录。请勿填写敏感信息。')

  const receiver = person(run?.pending?.assigneeId)
  const transferred = run?.decisions.find(d => d.action === 'transfer')
  const replacement = person(transferred?.toRoleId ?? transfer)
  if (!isTodo && !isBranch) {
    step('handoff', '.wf-review-jump .wf-primary', '切换到' + initial + '审批',
      '申请正在等待审批，通知还没发出。点击高亮按钮，以审批人身份打开这条任务。')
    if (isTransfer) {
      step('transfer', '[data-decision="transfer"]', '把这项审批转交出去',
        '现在你是' + initial + '。点击「转交」，让另一位同事接手当前审批。')
      step('transferTo', '.wf-decision-panel select', '选择接手人', '指定一位其他同事。确认后，原审批人将失去这项审批的处理权。',
        { manual: true, invalid: !replacement ? '请选择接手人' : replacement === actor ? '请选择发起人以外的同事' : undefined })
      step('confirmTransfer', '[data-decision="confirm"]', '确认转交给' + replacement,
        '核对接手人后点击「确认转交」。转交只改变处理人，流程仍会停在当前审批。')
    } else {
      step('approve', '[data-decision="approve"]', isMulti ? '通过第一级审批' : '通过这条申请',
        '以' + initial + '的身份确认「' + brief(subject) + '」。点击「通过」，' +
        (isMulti ? '申请将交给' + second + '复核，暂不发送消息。' : '流程会自动向' + actor + '发送模拟消息。'))
    }
    if (isTransfer || isMulti) {
      step('switchReviewer', '[data-decision="take"]', '切换到' + receiver + '的身份',
        (isTransfer ? '转交已记录。原审批人不能再处理这条申请。' : '初审已通过。现在需要第二位审批人复核。') + '点击高亮按钮接手。')
      step('finalApprove', '[data-decision="approve"]', isTransfer ? '由接手人完成审批' : '通过第二级审批',
        '现在你是' + receiver + '。核对申请并点击「通过」，向' + actor + '发送结果通知。')
    }
  }

  const event = run?.events.find(item => item.delivery)
  const receipt = run?.receipts.find(item => item.nodeId === event?.id)
  const route = run?.events.find(item => item.kind === 'branch')?.side === 'yes' ? '满足条件' : '其他情况'
  const result = isBranch ? priority + '优先级命中「' + route + '」' : isTodo ? event?.delivery?.to + '已完成待办' :
    isMulti ? initial + '初审、' + second + '复核均已通过' :
      isTransfer ? initial + '转交给' + replacement + '，接手人已通过' : initial + '已审批'
  step('delivery', '.wf-handoff button', isTodo ? '去任务中心办理' : '消息已发出，去收件箱看看',
    isTodo ? '流程已经结束，待办仍需处理。点击执行人，切换到' + event?.delivery?.to + '的「我的待办」。' :
      result + '。点击收件人，切回' + actor + '的身份查看通知。')
  if (isTodo) step('completeTodo', '.wf-tasks .wf-receipt button', '完成这项待办',
    '核对待办标题、说明和截止时间，确认已完成检查后，点击「完成待办」。')
  else step('read', '.wf-receipt button', '确认收到通知',
    '核对收件箱里的消息，点击「标为已读」。这一条回执只属于' + actor + '。')
  step('done', '.wf-receipt', isTodo ? '待办已办结' : isBranch ? '分支验证完成' : '审批通过，消息已送达',
    result + (isTodo ? '，完成时间已记录。' : '，' + actor + '已读。') + '可以保留这张画布，或回到之前的工作。')

  function current(): TourStep {
    if (run?.pending) {
      if (popup !== 'tasks') return 'handoff'
      if (viewer !== run.pending.assigneeId) return 'switchReviewer'
      if (run.decisions.length) return 'finalApprove'
      if (!isTransfer) return 'approve'
      if (transfer === undefined) return 'transfer'
      return stage === 'confirmTransfer' ? 'confirmTransfer' : 'transferTo'
    }
    if (run?.status === 'completed') {
      if (popup !== (isTodo ? 'tasks' : 'backend') || !receipt) return 'delivery'
      return receipt.handledAt ? 'done' : isTodo ? 'completeTodo' : 'read'
    }
    if (popup === 'save') return 'save'
    return stage
  }
  const id = current()
  const index = steps.findIndex(item => item.id === id)
  const hint = steps[index]
  const previous = steps.slice(0, index).reverse().find(item => !item.installed && !item.menu)
  const back = id === 'confirmTransfer' ? 'transferTo' : run ? undefined :
    id === 'run' && isBranch ? 'choosePath' : previous?.id
  const next = steps.slice(index + 1).find(item => !item.installed)?.id
  return { hint, steps, next, back, scene,
    panel: hint.node !== undefined || id === 'handoff' || id === 'delivery' }
}
