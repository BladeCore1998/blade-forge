import { useRef, useState } from 'react'
import { ArrowRight, ArrowRightLeft, BookOpen, Check, ChevronRight, CircleAlert, Clock3, Eye, GitFork,
  ListChecks, ListOrdered, Plus, Send, SlidersHorizontal } from 'lucide-react'
import { labels, priorities, renderText, simulate, type Action, type Flow, type Inputs } from '../lib/workflow'
import type { Role, Target } from '../lib/workflow-api'
import { formLines, parseLines, type Setup } from '../lib/workflow-builder'
import { scenes, type Scene } from '../lib/workflow-tour'
import { NodeIcon } from './WorkflowCanvas'

type BuilderProps = {
  inputs: Inputs
  role: Role
  targets: Target[]
  cancel: () => void
  apply: (flow: Flow) => void
}

function PathPreview({ flow }: { flow: Flow }) {
  function row(action: Action, condition?: string) {
    const skipped = condition && condition !== flow.inputs.优先级
    const target = action.kind === 'delay' ? action.minutes + ' 分钟' : renderText(action.to, flow.inputs)
    const content = action.kind === 'message' ? action.text : action.kind === 'delay' ? '' : action.title
    return <li key={action.id} data-skipped={!!skipped}>
      <NodeIcon kind={action.kind} />
      <div>
        {condition && <small>仅{condition}优先级{skipped ? ' · 本次跳过' : ' · 本次执行'}</small>}
        <strong>{labels[action.kind]} · {target}</strong>
        {content && <p>{renderText(content, flow.inputs)}</p>}
        {action.kind === 'todo' && <small>{action.hours ? action.hours + ' 小时内完成' : '不限时'}</small>}
      </div>
    </li>
  }
  return <aside className="wf-quick-preview" aria-label="流程预览" tabIndex={-1}>
    <h3>流程预览<span>{flow.inputs.优先级}优先级</span></h3>
    <ol>
      <li><NodeIcon kind="trigger" /><div><strong>{flow.inputs.发起人} 发起</strong>
        <p>{flow.inputs.事项 || '请填写事项'}</p></div></li>
      {flow.steps.map(step => step.kind === 'branch' ? step.yes.map(action => row(action, step.value)) : row(step))}
    </ol>
  </aside>
}

export function WorkflowBuilder({ inputs, role, targets, apply, cancel }: BuilderProps) {
  const people = targets.filter(item => !item.group && item.id !== 'actor')
  const main = people.find(item => item.id === 'lead' && item.id !== role.id)
    ?? people.find(item => item.id !== role.id) ?? role
  const second = people.find(item => item.id === 'qa' && item.id !== main.id && item.id !== role.id)
  const [form, setForm] = useState<Setup>(() => ({
    approver: main.name, reviewer: second?.name ?? '', highOnly: true,
    assignee: people.find(item => item.id === 'design')?.name ?? role.name, hours: 24, notify: '{{发起人}}',
  }))
  const [name, setName] = useState('审批与跟进')
  const [subject, setSubject] = useState(inputs.事项)
  const [priority, setPriority] = useState(inputs.优先级)
  const [isText, setText] = useState(false)
  const [custom, setCustom] = useState<string>()
  const body = useRef<HTMLDivElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const generated = formLines(form)
  const source = isText && custom !== undefined ? custom : generated
  const { steps, error } = parseLines(source, targets)
  const flow = { name: name.trim(), inputs: { 事项: subject.trim(), 优先级: priority, 发起人: role.name }, steps }
  const issue = !flow.name ? '请填写流程名称' : !flow.inputs.事项 ? '请填写事项' : flow.inputs.事项.length > 500 ? '事项不能超过 500 字' :
    error ?? (simulate(flow, 0).error ? '当前优先级没有可执行的审批、消息或待办' : '')
  function switchMode(text: boolean) {
    setText(text)
    body.current?.scrollTo({ top: 0 })
  }
  function preview() {
    const pane = body.current?.querySelector('aside')
    pane?.focus({ preventScroll: true })
    pane?.scrollIntoView({ block: 'start' })
  }
  const examples = {
    审批: '审批 ' + main.name + ' 审批「{{事项}}」',
    待办: '待办 发起人 24 跟进「{{事项}}」',
    消息: '消息 发起人 「{{事项}}」已处理。',
    等待: '等待 30',
  }
  function append(line: string) {
    setCustom(source.trimEnd() + (source.trim() ? '\n' : '') + line)
    requestAnimationFrame(() => {
      const field = editor.current
      if (!field) return
      field.focus()
      field.setSelectionRange(field.value.length, field.value.length)
      field.scrollTop = field.scrollHeight
    })
  }
  function recipient(field: 'approver' | 'reviewer' | 'assignee' | 'notify', title: string, empty: string, options: Target[]) {
    return <label>{title}
      <select aria-label={title} value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })}>
        <option value="">{empty}</option>
        {options.map(item => <option key={item.id} value={item.name}>
          {item.id === 'actor' ? '发起人' : item.group ? item.name : item.name + ' · ' + item.title}
        </option>)}
      </select>
    </label>
  }
  return <>
    <div className="wf-quick-modes">
      <button aria-pressed={!isText} data-initial-focus onClick={() => switchMode(false)}><SlidersHorizontal size={15} />表单配置</button>
      <button aria-pressed={isText} onClick={() => switchMode(true)}><ListOrdered size={16} />文本编排</button>
    </div>
    <div className="wf-quick-body" ref={body}>
      <div className="wf-quick-fields">
        <div className="wf-quick-pair">
          <label>流程名称<input maxLength={50} value={name} onChange={e => setName(e.target.value)} /></label>
          <label>优先级<select value={priority} onChange={e => setPriority(e.target.value)}>
            {priorities.map(level => <option key={level}>{level}</option>)}
          </select></label>
        </div>
        <label>事项<input maxLength={500} value={subject} onChange={e => setSubject(e.target.value)} /></label>
        {isText ? <>
          <div className="wf-quick-text">
            <label htmlFor="wf-lines">每行一个步骤</label>
            {custom !== undefined && custom !== generated &&
              <button onClick={() => setCustom(undefined)}>恢复表单步骤</button>}
          </div>
          <textarea id="wf-lines" rows={6} ref={editor} spellCheck={false} placeholder="消息 发起人 已收到「{{事项}}」"
            value={source} onChange={e => setCustom(e.target.value)} />
          <div className="wf-quick-insert">
            {Object.entries(examples).map(([key, line]) => <button key={key} onClick={() => append(line)}
              title={line}><Plus size={13} />{key}</button>)}
          </div>
          <p>用空格分隔操作、姓名或职务和内容。待办标题前填小时数，0 表示不限时。等待按分钟计算。行首可加「高优先级」「中优先级」或「低优先级」限定条件。</p>
          <details><summary>查看可用对象和变量</summary>
            <p>{people.map(item => item.name + '（' + item.title + '）').join('、')}。消息和待办可填「发起人」。
              {targets.some(t => t.group) && '群消息可用' + targets.filter(t => t.group).map(t => t.name).join('、') + '。'}</p>
            <p>{'标题和正文支持 {{事项}}、{{发起人}}、{{优先级}}。'}</p>
          </details>
        </> : <>
          <div className="wf-quick-rule" />
          {recipient('approver', '审批人', '无需初审', people)}
          <div className="wf-quick-pair">
            {recipient('reviewer', '复核人', '无需复核', people)}
            <label>复核条件<select disabled={!form.reviewer} value={form.highOnly ? 'high' : 'all'}
              onChange={e => setForm({ ...form, highOnly: e.target.value === 'high' })}>
              <option value="high">仅高优先级</option><option value="all">所有优先级</option>
            </select></label>
          </div>
          <div className="wf-quick-pair">
            {recipient('assignee', '待办执行人', '不创建待办', targets.filter(item => !item.group))}
            <label>截止时间<select disabled={!form.assignee} value={form.hours}
              onChange={e => setForm({ ...form, hours: Number(e.target.value) })}>
              <option value={0}>不限时</option>
              {[1, 4, 12, 24, 48, 72].map(h => <option key={h} value={h}>{h} 小时内</option>)}
            </select></label>
          </div>
          {recipient('notify', '通知对象', '不发送通知', targets)}
          <p>{custom === undefined ? '切换到「文本编排」可继续编辑步骤、调整顺序或插入等待。' :
            '已保留单独编辑的文本。切换到「文本编排」后，可用「恢复表单步骤」同步当前设置。'}</p>
        </>}
      </div>
      <PathPreview flow={flow} />
    </div>
    <div className="wf-actions wf-quick-actions">
      {issue ? <p role="alert"><CircleAlert size={15} />{issue}</p> :
        <p>应用会替换当前画布，可撤销。请另行保存。</p>}
      <button onClick={cancel}>取消</button>
      <button className="wf-quick-jump" onClick={preview} disabled={!!issue}><Eye size={15} />预览</button>
      <button className="wf-primary" disabled={!!issue} onClick={() => apply(flow)}><Check size={15} />应用到画布</button>
    </div>
  </>
}

type GuideProps = {
  start: (scene: Scene) => void
  completed: Scene[]
  configure: () => void
  templates: () => void
  trigger: () => void
  compare: () => void
  tasks: () => void
  busy: boolean
  connected: boolean
}

const lessonIcons = { basic: Send, branch: GitFork, multi: ListOrdered, transfer: ArrowRightLeft, todo: ListChecks }

const lessonIds = Object.keys(scenes) as Scene[]

export function WorkflowGuide({ start, completed, configure, templates, trigger, compare, tasks, busy, connected }: GuideProps) {
  const [chosen, setChosen] = useState<Scene>(() => lessonIds.find(id => !completed.includes(id)) ?? 'basic')
  const lesson = scenes[chosen]
  return <div className="wf-guide">
    <div className="wf-guide-intro"><p>选择实操场景，跟随高亮提示从零配置。退出引导可回到原画布。</p>
      {!!completed.length && <span>本次已完成 {completed.length} / {lessonIds.length}</span>}</div>
    <div className="wf-lessons">
      <div className="wf-lesson-nav" role="group" aria-label="选择实操场景">
        {lessonIds.map(id => {
          const Icon = lessonIcons[id]
          return <button key={id} data-initial-focus={id === chosen || undefined} data-scene={id} aria-label={scenes[id].title}
            title={completed.includes(id) ? scenes[id].title + ' · 已完成，可再次练习' : scenes[id].title}
            aria-pressed={chosen === id} onClick={() => setChosen(id)}>
            <span><Icon size={17} /></span>{scenes[id].title}
            {completed.includes(id) ? <Check className="wf-lesson-check" size={15} /> : chosen === id && <ChevronRight size={15} />}
          </button>
        })}
      </div>
      <section className="wf-lesson-detail" aria-label="场景预览" aria-live="polite">
        <div><h3>{lesson.name}</h3><span><Clock3 size={13} />约 {lesson.minutes} 分钟</span></div>
        <p>{lesson.description}</p>
        <ol>{lesson.path.map((item, index) => <li key={item}><b>{index + 1}</b>{item}</li>)}</ol>
        <button className="wf-primary" onClick={() => start(chosen)} disabled={busy}>开始交互引导<ArrowRight size={15} /></button>
      </section>
    </div>
    <div className="wf-guide-shortcuts"><button onClick={configure} disabled={busy}>打开快速配置<ChevronRight size={15} /></button>
      <button onClick={templates} disabled={busy}>从模板开始<ChevronRight size={15} /></button></div>
    <details className="wf-manual">
    <summary><BookOpen size={15} />配置手册与快捷键<ChevronRight size={15} /></summary>
    <ol>
      <li><NodeIcon kind="trigger" /><div><h3>1. 设置发起人和事项</h3>
        <p>在顶部切换角色，点击「手动触发」填写事项和优先级。把变量插入消息或标题，运行时会自动填入对应内容。</p>
        <button onClick={trigger} disabled={busy}>编辑模拟输入<ChevronRight size={14} /></button></div></li>
      <li><NodeIcon kind="branch" /><div><h3>2. 用加号串起节点</h3>
        <p>点连线上的「+」添加审批、消息、待办或等待。选中节点就能修改详情。想让紧急事项多一次复核？在主线上加条件分支，设为「优先级 等于 高」，在「满足条件」下添加人工审批。</p>
      </div></li>
      <li><NodeIcon kind="message" /><div><h3>3. 验证路径，再保存运行</h3>
        <p>「对比试跑」预览三种优先级，不会投递消息。{connected ?
          '确认后点「保存」再选「保存并运行」，刷新后也能继续审批。仅试跑的草稿刷新后会清空。' :
          '当前可以编辑和试跑。请在刷新前重新连接并保存，避免丢失草稿。'}</p>
        <button onClick={compare} disabled={busy}>对比当前流程<ChevronRight size={14} /></button></div></li>
      <li><NodeIcon kind="approval" /><div><h3>4. 切换角色办理审批</h3>
        <p>流程会停在人工审批节点。到任务中心切换为审批人，通过后继续执行，也可驳回或转交。发起人可在待审时撤回。普通待办不会暂停流程。</p>
        <button onClick={tasks} disabled={busy}>进入任务中心<ChevronRight size={14} /></button></div></li>
    </ol>
    <p>选中节点后，用 Alt + ↑ / ↓ 移动，Ctrl + D 复制，Ctrl + Z 撤销上一次结构调整。</p>
    </details>
  </div>
}
