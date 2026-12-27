import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Inbox, LayoutTemplate, ListChecks, Pencil, Play, Save, SlidersHorizontal, Square, UserRoundCheck, X } from 'lucide-react'
import ToolIconButton from '../components/ToolIconButton'
import ToolShell from '../components/ToolShell'
import WorkflowCanvas, { NodeIcon, NodePalette } from '../components/WorkflowCanvas'
import WorkflowDetails, { RolePicker } from '../components/WorkflowDetails'
import WorkflowTasks from '../components/WorkflowTasks'
import { decideLocal, fallbackRoles, startLocal, type Decision, type LocalRun, type WorkflowRun } from '../lib/workflow-runtime'
import { Directory } from '../components/WorkflowDirectory'
import { WorkflowComparison, WorkflowOutline } from '../components/WorkflowPreview'
import { WorkflowBuilder, WorkflowGuide } from '../components/WorkflowBuilder'
import WorkflowCoach from '../components/WorkflowCoach'
import { scenes, tourGuide, type Scene, type TourStep } from '../lib/workflow-tour'
import { applyChoices, directory, inbox, instantiate, matchingPreset, rememberRole, useWorkflowServer,
  type Choices, type Session, type Target } from '../lib/workflow-api'
import { WorkflowInspector, WorkflowResults } from '../components/WorkflowInspector'
import { createStep, duplicateStep, editSteps, labels, locations, moveStep, simulate, templates,
  type Flow, type Inputs, type Plan, type Slot, type Step } from '../lib/workflow'
import './WorkflowView.css'
import '../components/WorkflowDetails.css'
import '../components/WorkflowPreview.css'
import '../components/WorkflowTasks.css'
import '../components/WorkflowBuilder.css'
import '../components/WorkflowCoach.css'

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="wf-dialog" aria-label={title} onCancel={close}>
    <div className="wf-dialog-title"><h2>{title}</h2>
      <ToolIconButton label="关闭" onClick={close}><X size={17} /></ToolIconButton>
    </div>
    {children}
  </dialog>
}

type Popup = 'templates' | 'save' | 'remove' | 'backend' | 'tasks' | 'directory' | 'compare' | 'outline' | 'builder' | 'help' | Slot
type Recovery = { base: Flow; choices: Choices; selected: number; label: string; redo: boolean }
const narrow = '(max-width: 820px)'

export default function WorkflowView() {
  const { session, busy, error, expired, initialRole, remembered, send } = useWorkflowServer()
  const [viewer, setViewer] = useState(initialRole)
  const [detail, setDetail] = useState<{ runId: string; nodeId?: number }>()
  const [runId, setRunId] = useState<string>()
  const [draft, setFlow] = useState<Flow>()
  const [choices, setChoices] = useState<Choices>({})
  const [recovery, setRecovery] = useState<Recovery>()
  const [localRuns, setLocalRuns] = useState<LocalRun[]>([])
  const sequence = useRef(0)
  const roles = session?.roles ?? fallbackRoles
  const role = roles.find(item => item.id === viewer) ?? roles[0]
  const offline = templates.map(item => ({ ...item, inputs: { ...item.inputs, 发起人: role.name } }))
  const library = session ? [...session.templates.map(item => instantiate(item, role)), offline[offline.length - 1]] : offline
  const targets = directory(session ?? { roles, groups: { 'design-team': '产品设计群', 'project-team': '项目组' } }, role)
  const base = draft ?? library[0]
  const preset = session && matchingPreset(session, base, role)
  const modified = preset && (base.inputs.优先级 !== preset.inputs.优先级 || Object.keys(choices).length > 0)
  const flow = applyChoices(base, targets, choices)
  const runs: WorkflowRun[] = [...localRuns, ...(session?.runs ?? [])].sort((a, b) => b.events[0].time - a.events[0].time)
  const instance = runs.find(item => item.id === runId)
  const approvals = runs.filter(run => run.pending?.assigneeId === role.id).length
  const pending = session ? inbox(session.runs, role.id).filter(item => !item.receipt.handledAt).length : 0
  const version = useRef(0)
  const [selected, setSelected] = useState(flow.steps[0]?.id ?? 0)
  const [renaming, setRenaming] = useState(false)
  const [popup, setPopup] = useState<Popup>()
  const [template, setTemplate] = useState(0)
  const [saveName, setSaveName] = useState('')
  const [savedTab, setSavedTab] = useState(false)
  const [notice, setNotice] = useState('')
  const saved = session?.templates.filter(item => item.savedAt) ?? []
  const entries = library.map((item, index) => ({ item, index, savedAt: session?.templates[index]?.savedAt }))
    .filter(entry => !!entry.savedAt === savedTab)
  if (savedTab) entries.reverse()
  const [compact, setCompact] = useState(() => matchMedia(narrow).matches)
  const [showPanel, setShowPanel] = useState(false)
  const [results, setResults] = useState(false)
  const [preview, setPlan] = useState<Plan>({ events: [] })
  const plan = instance ?? preview
  const [problem, setProblem] = useState<string>()
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [completed, setCompleted] = useState<number[]>([])
  const [scene, setScene] = useState<Scene>('basic')
  const [finishedScenes, setFinishedScenes] = useState<Scene[]>([])
  const [tour, setTour] = useState<TourStep>()
  const [transfer, setTransfer] = useState<string>()
  const original = useRef<{
    draft?: Flow; presetId?: string; selected: number; choices: Choices; recovery?: Recovery; viewer: string
    template: number; runId?: string; preview: Plan; progress: number; completed: number[]; results: boolean
    problem?: string; scrollTop: number; scrollLeft: number
  }>(undefined)
  const nodes = locations(flow.steps)
  const active = nodes.find(item => item.node.id === selected)
  const delivery = active && 'to' in active.node ? active.node : undefined
  const root = useRef<HTMLDivElement>(null)
  const running = !tour && progress < plan.events.length
  const events = tour ? plan.events : plan.events.slice(0, progress)
  const guide = tour && tourGuide({ scene, stage: tour, flow, connected: !!session, roles, viewer: role.id,
    run: instance, transfer, popup })
  const step = guide?.hint.id
  const mailbox = tour && instance ? { roles, runs: [instance] } : session
  const practice = tour && instance && !instance.templateId
  function activate(data: Session, fromRefresh: boolean) {
    const index = data.templates.findIndex(item => item.id === data.activeConfigId)
    if (index < 0) return
    const config = data.templates[index]
    const activeRun = data.runs.find(item => item.id === data.activeRunId && item.templateId === config.id)
    const next = instantiate(config, data.roles.find(item => item.id === viewer) ?? data.roles[0])
    if (activeRun) next.inputs.优先级 = activeRun.inputs.优先级
    clearRun()
    setFlow(next)
    setTemplate(index)
    setRecovery(undefined)
    setSelected(next.steps[0]?.id ?? 0)
    setChoices(activeRun?.choices ?? {})
    if (activeRun) {
      setRunId(activeRun.id)
      setProgress(activeRun.events.length)
      setResults(true)
      setShowPanel(!fromRefresh)
    }
    setNotice(fromRefresh ? '已恢复' + (activeRun ? '上次运行 · ' + activeRun.id : '上次保存的配置') :
      activeRun ? '配置已保存，已发起流程' : '配置已保存，可在模板库的「我的配置」中打开')
  }
  useEffect(() => {
    // 只在首次恢复工作区时加载上次版本，迟到的连接不能覆盖已开始编辑的画布。
    if (session?.activeConfigId && version.current === 0) activate(session, true)
  }, [session?.sessionId])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    if (!instance?.version) return
    setProgress(instance.events.length)
    setPaused(false)
  }, [instance?.id, instance?.version])
  useLayoutEffect(() => {
    if (tour && scene !== 'todo' && popup === 'tasks' && instance?.status === 'completed') setPopup(undefined)
  }, [tour, scene, popup, instance?.status])

  useEffect(() => {
    const media = matchMedia(narrow)
    function resize() { setCompact(media.matches); setShowPanel(false) }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  useEffect(() => {
    if (!running || paused) return
    const timer = window.setTimeout(() => setProgress(progress + 1), 500)
    return () => window.clearTimeout(timer)
  }, [progress, running, paused])

  function seek(step: number, play = false) {
    setProgress(step)
    setPaused(!play && step < plan.events.length)
  }

  function clearRun() {
    version.current++
    setNotice('')
    setRunId(undefined)
    setPlan({ events: [] })
    setProblem(undefined)
    setProgress(0)
    setPaused(false)
    setCompleted([])
    setResults(false)
  }
  // 只为最近的结构操作保留一份可逆状态。输入、改派或切换会话后立即释放。
  function change(next: Flow, label?: string) {
    setRecovery(label ? { base, choices, selected, label, redo: false } : undefined)
    setChoices({})
    setFlow(next)
    clearRun()
  }
  function updateInputs(inputs: Inputs) {
    if (inputs.优先级 === flow.inputs.优先级 && inputs.事项 === flow.inputs.事项 && inputs.发起人 === flow.inputs.发起人) return
    setRecovery(undefined)
    if (preset && inputs.事项 === flow.inputs.事项 && inputs.发起人 === flow.inputs.发起人) {
      setFlow({ ...base, inputs })
      clearRun()
    } else change({ ...flow, inputs })
  }
  function pick(target: Target) {
    if (!delivery || !active) return
    setPopup(undefined)
    if (guide && delivery.kind !== 'approval') setTour(guide.next)
    if (target.name === delivery.to) return
    setRecovery(undefined)
    if (preset && delivery.targetKey) {
      setChoices({ ...choices, [delivery.targetKey]: target.id })
      clearRun()
    } else {
      change({ ...flow, steps: editSteps(flow.steps, active.slot, 1, { ...delivery, to: target.name }) })
    }
  }
  function show(id: number, focus = false, panel = true) {
    setProblem(undefined)
    setSelected(id)
    setResults(false)
    setShowPanel(panel)
    requestAnimationFrame(() => {
      const button = root.current?.querySelector<HTMLButtonElement>('.wf-node[data-id="' + id + '"]')
      button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (!tour && focus && (!compact || !panel)) button?.focus({ preventScroll: true })
    })
  }
  function locate(id: number, message?: string) {
    setPopup(undefined)
    show(id, true)
    setProblem(message)
  }
  function restore() {
    if (!recovery) return
    setRecovery({ base, choices, selected, label: recovery.label, redo: !recovery.redo })
    setFlow(recovery.base)
    setChoices(recovery.choices)
    clearRun()
    show(recovery.selected, true, false)
  }
  function duplicate(id: number) {
    const copy = duplicateStep(flow.steps, id)
    if (!copy) return
    change({ ...flow, steps: copy.steps }, '复制节点')
    show(copy.id, true)
  }
  function insert(kind: Step['kind'], target?: Slot) {
    const lane = active?.slot.lane
    const after = kind === 'branch' && lane ? nodes.find(item => item.node.id === lane.parent) : active
    const slot = target ?? { index: after ? after.slot.index + 1 : 0, lane: after?.slot.lane }
    const node = createStep(kind, nodes.reduce((max, item) => Math.max(max, item.node.id), 0) + 1)
    if (node.kind === 'approval' && !roles.some(person => person.name === node.to)) {
      node.to = (roles.find(person => person.id !== role.id) ?? role).name
    }
    if (guide) {
      if (node.kind === 'approval') {
        node.to = ''
        if (scene === 'multi') node.title = (slot.index ? '复核' : '初审') + '「{{事项}}」'
      }
      if (node.kind === 'branch') node.value = ''
      if (node.kind === 'todo') node.hours = 0
      setTour(guide.next)
    }
    change({ ...flow, steps: editSteps(flow.steps, slot, 0, node) }, '添加节点')
    setPopup(undefined)
    show(node.id, true)
  }
  function move(id: number, target: Slot) {
    const steps = moveStep(flow.steps, id, target)
    if (steps === flow.steps) return
    change({ ...flow, steps }, '移动节点')
    show(id, true)
  }
  function shift(id: number, direction: number) {
    const current = nodes.find(item => item.node.id === id)
    if (!current || current.slot.index + direction < 0 || current.slot.index + direction >= current.length) return
    move(id, { ...current.slot, index: current.slot.index + (direction < 0 ? -1 : 2) })
  }
  function remove() {
    if (!active) return
    const { slot } = active
    const steps = editSteps(flow.steps, slot, 1)
    change({ ...flow, steps }, '删除节点')
    show(slot.lane?.parent ?? steps[Math.min(slot.index, steps.length - 1)]?.id ?? 0, true)
    setPopup(undefined)
  }
  function switchRole(id: string) {
    if (tour) {
      setViewer(id)
      return
    }
    const next = roles.find(item => item.id === id)
    if (next && next.id !== role.id) setRecovery(undefined)
    if (next && !preset?.inputs.发起人 && base.inputs.发起人 === role.name) setFlow({ ...base, inputs: { ...base.inputs, 发起人: next.name } })
    if (session) rememberRole(id)
    setViewer(id)
  }
  function inspect(id?: string, nodeId?: number, asRole?: string) {
    if (asRole) switchRole(asRole)
    setDetail(id ? { runId: id, nodeId } : undefined)
    setPopup('backend')
  }
  function tasks(id?: string, asRole?: string, nodeId?: number) {
    if (asRole) switchRole(asRole)
    setDetail(id ? { runId: id, nodeId } : undefined)
    setPopup('tasks')
  }
  function decide(run: WorkflowRun, action: Decision, toRoleId?: string) {
    if (!run.pending || busy) return
    if (!run.templateId) {
      const now = Date.now()
      setLocalRuns(items => items.map(item => item.id === run.id && item.version === run.version
        ? decideLocal(item, roles, role.id, action, now, toRoleId) : item))
      return
    }
    void send({ path: 'decisions', runId: run.id, nodeId: run.pending.nodeId, version: run.version,
      roleId: role.id, action, toRoleId })
  }
  function handle(run: WorkflowRun, nodeId: number, handled: boolean) {
    if (run.templateId) {
      void send({ path: 'receipts', roleId: role.id, runId: run.id, nodeId, handled })
      return
    }
    const time = Math.max(Date.now(), run.events.find(event => event.id === nodeId)!.time)
    setLocalRuns(items => items.map(item => item.id !== run.id ? item : { ...item,
      receipts: item.receipts.map(r => r.nodeId === nodeId && r.roleId === role.id
        ? { ...r, handledAt: handled ? time : null } : r) }))
  }
  async function reconnect() {
    if (session && !expired) {
      await send({ path: 'snapshot' })
      return
    }
    const ticket = version.current
    const next = await send()
    if (!next) return
    setRecovery(undefined)
    setViewer(expired ? '' : initialRole)
    setDetail(undefined)
    setTemplate(0)
    if (version.current === ticket && (preset || !draft) && !next.activeConfigId) {
      const restored = next.templates.find(t => t.id === preset?.id)
      const nextFlow = instantiate(restored ?? next.templates[0], next.roles[0])
      if (restored) {
        nextFlow.inputs.优先级 = base.inputs.优先级
        const supported = new Set(directory(next, next.roles[0]).map(target => target.id))
        const valid: Choices = {}
        for (const { node } of locations(restored.steps)) {
          if (!('to' in node)) continue
          const key = node.targetKey
          if (key && supported.has(choices[key])) valid[key] = choices[key]
        }
        setChoices(valid)
        setTemplate(next.templates.indexOf(restored))
      } else setChoices({})
      setFlow(nextFlow)
      setSelected(nextFlow.steps[0]?.id ?? 0)
      clearRun()
    }
  }
  function openSave() {
    setSaveName(flow.name)
    setPopup('save')
  }
  function startTour(selectedScene: Scene) {
    const area = root.current?.querySelector('.wf-scroll')
    original.current = { draft, presetId: preset?.id, selected, choices, recovery, viewer, template, runId,
      preview, progress, completed, results, problem, scrollTop: area?.scrollTop ?? 0, scrollLeft: area?.scrollLeft ?? 0 }
    setScene(selectedScene)
    setTransfer(undefined)
    change({ name: scenes[selectedScene].name, inputs: { 发起人: role.name, 事项: '', 优先级: '中' }, steps: [] })
    setSelected(0)
    setShowPanel(false)
    setPopup(undefined)
    setTour('trigger')
  }
  function goToStage(stage: TourStep) {
    setTour(stage)
    if (stage === 'transferTo' || stage === 'confirmTransfer') return
    setPopup(scene === 'branch' && (stage === 'choosePath' || stage === 'run') ? 'compare' : undefined)
    setSelected(guide?.steps.find(item => item.id === stage)?.node ?? 0)
  }
  function openTourPopup(next: Popup) {
    if (guide) setTour(guide.next)
    setPopup(next)
  }
  function fillExample(value: string) {
    if (step === 'subject') updateInputs({ ...flow.inputs, 事项: value })
    if (active && (active.node.kind === 'message' || active.node.kind === 'todo')) {
      const node = step === 'todoTitle' && active.node.kind === 'todo' ? { ...active.node, title: value } :
        { ...active.node, text: value }
      change({ ...flow, steps: editSteps(flow.steps, active.slot, 1, node) })
    }
  }
  function finishTour(keep = false, chooseAgain = false) {
    const before = original.current
    if (!before || busy) return
    if (step === 'done' && !finishedScenes.includes(scene)) setFinishedScenes([...finishedScenes, scene])
    original.current = undefined
    setTour(undefined)
    setPopup(chooseAgain ? 'help' : undefined)
    setShowPanel(false)
    setViewer(before.viewer)
    setNotice('')
    if (practice) setLocalRuns(items => items.filter(item => item.id !== instance.id))
    if (keep) {
      if (practice) {
        clearRun()
        setNotice(session ? '已保留练习配置，点击「保存」可在下次继续使用' : '已保留练习配置，请在刷新前重新连接并保存')
      }
      setRecovery({ base: before.draft ?? library[0], choices: before.choices, selected: before.selected,
        label: '使用练习流程', redo: false })
    } else {
      // 保存练习会重新加载配置列表。还原时重新关联原版本，保留当时的输入和改派。
      const config = session?.templates.find(item => item.id === before.presetId)
      setFlow(before.draft && config ? { ...before.draft, steps: config.steps } : before.draft)
      setRecovery(before.recovery)
      setChoices(before.choices)
      setSelected(before.selected)
      setTemplate(before.template)
      setRunId(before.runId)
      setPlan(before.preview)
      setProgress(before.progress)
      setCompleted(before.completed)
      setResults(before.results)
      setProblem(before.problem)
    }
    requestAnimationFrame(() => {
      const area = root.current?.querySelector('.wf-scroll')
      area?.scrollTo({ top: keep ? 0 : before.scrollTop, left: keep ? 0 : before.scrollLeft })
      if (!chooseAgain) root.current?.querySelector<HTMLButtonElement>('.wf-canvasbar [aria-label="配置帮助"]')?.focus()
    })
  }
  function openTemplates() {
    setSavedTab(!!session?.templates[template]?.savedAt)
    setPopup('templates')
  }
  function applyFlow(next: Flow, label: string) {
    change(next, label)
    setSelected(next.steps[0]?.id ?? 0)
    setPopup(undefined)
    requestAnimationFrame(() => {
      const scroll = root.current?.querySelector('.wf-scroll')
      scroll?.scrollTo({ top: 0, left: (scroll.scrollWidth - scroll.clientWidth) / 2 })
    })
  }
  async function save(andRun: boolean) {
    const ticket = version.current
    const response = await send({ path: 'configs', roleId: role.id, name: saveName.trim(),
      inputs: flow.inputs, steps: flow.steps, run: andRun })
    if (!response || ticket !== version.current) return
    setPopup(undefined)
    activate(response, false)
  }
  async function run(priority = flow.inputs.优先级, local = false) {
    if (running && instance) {
      seek(plan.events.length)
      setResults(true)
      setShowPanel(true)
      return
    }
    const inputs = { ...flow.inputs, 优先级: priority }
    if (!running && !local && session && !preset && (tour || nodes.some(item => item.node.kind === 'approval'))) {
      if (priority !== flow.inputs.优先级) updateInputs(inputs)
      openSave()
      return
    }
    if (priority === flow.inputs.优先级) clearRun()
    else updateInputs(inputs)
    if (running) return
    let next: Plan
    if (preset) {
      const ticket = version.current
      const response = await send({ path: 'runs', templateId: preset.id, roleId: role.id,
        priority, targets: Object.keys(choices).length ? choices : undefined })
      if (!response || ticket !== version.current) return
      const latest = response.runs[0]
      setRunId(latest.id)
      next = { events: latest.events }
    } else {
      next = simulate({ ...flow, inputs }, Date.now())
      if (next.remaining || (tour && !next.error)) {
        const invalid = [...next.events, ...(next.remaining ?? [])].find(e => e.kind === 'approval' &&
          !roles.some(person => person.name === e.approver))
        if (invalid) next = { events: [], error: { id: invalid.id, message: '请重新选择审批人' } }
        else {
          const local = startLocal('WF-' + String(++sequence.current).padStart(5, '0'), { ...flow, inputs }, next, roles, role.id)
          setLocalRuns(items => [local, ...items.filter(item => tour || item.pending ||
            item.receipts.some(r => !r.handledAt && item.events.some(e => e.id === r.nodeId && e.kind === 'todo')))])
          setRunId(local.id)
        }
      }
    }
    setPlan({ events: next.events, error: next.error })
    if (next.error) {
      show(next.error.id, true)
      return
    }
    setProgress(tour || matchMedia('(prefers-reduced-motion: reduce)').matches ? next.events.length : 1)
    setResults(true)
    setShowPanel(true)
  }

  const failure = error && <div className="wf-failure" role="alert">
    <span>{error}{!session && '仍可编辑和试跑，刷新后将清空未保存的内容。'}</span>
    <button disabled={busy} onClick={reconnect}>重新连接</button>
  </div>
  const runLabel = running ? (instance ? '跳到结果' : '停止模拟') : '模拟运行'
  const panel = <div className="wf-panel">
    {compact && showPanel && failure}
    <div className="wf-tabs">
      <button aria-pressed={!results} onClick={() => setResults(false)}><SlidersHorizontal size={15} />节点配置</button>
      <button aria-pressed={results} onClick={() => setResults(true)}><ListChecks size={17} />运行结果</button>
    </div>
    {results ?
      <WorkflowResults events={events} total={plan.events.length} paused={paused} seek={seek} tour={!!tour}
        completed={completed} instance={instance} inspect={inspect} roles={roles} busy={busy} tasks={tasks} roleId={role.id}
        toggle={id => setCompleted(completed.includes(id) ? completed.filter(n => n !== id) : [...completed, id])} /> :
      <WorkflowInspector active={active} inputs={flow.inputs} updateInputs={updateInputs}
        targets={targets} pick={pick} openDirectory={() => openTourPopup('directory')}
        update={node => change({ ...flow, steps: editSteps(flow.steps, active!.slot, 1, node) })}
        shift={shift} duplicate={() => duplicate(selected)} remove={() => setPopup('remove')}
        error={problem ?? (preview.error?.id === selected ? preview.error.message : undefined)} />}
  </div>

  return <ToolShell unit="workflow">
    <div className="wf" ref={root} data-tour={step} onKeyDown={e => {
      if (tour || !recovery || popup || e.nativeEvent.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey ||
        (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      if (recovery.redo !== (key === 'y' || e.shiftKey)) return
      e.preventDefault()
      if (!e.repeat) restore()
    }}>
      <div className="wf-toolbar">
        {renaming ? <input autoFocus aria-label="工作流名称" maxLength={50} defaultValue={flow.name}
          onFocus={e => e.target.select()}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') setRenaming(false)
          }}
          onBlur={e => {
            const name = e.target.value.trim()
            if (name && name !== flow.name) change({ ...flow, name })
            setRenaming(false)
          }} /> :
          <button className="wf-name" title="重命名工作流" onClick={() => setRenaming(true)}>
            <span>{flow.name}</span><Pencil size={14} />
          </button>}
        <span className="wf-count">{nodes.length + 1} 个节点</span>
        <div className="wf-connection">
          <span data-saved={!!preset?.savedAt && !modified}
            title={busy && !session ? '正在打开工作区' : !preset ? '保存配置后，刷新页面也能继续审批' :
              modified ? '运行记录会自动保留，可将当前配置另存为新版本' : '运行和审批记录会自动保留'}>
            {busy && !session ? '加载中…' : !preset ? '草稿' : modified ? '已修改' : preset.savedAt ? '已保存' : '内置模板'}
          </span>
          <RolePicker session={{ roles }} role={role} switchRole={switchRole} busy={busy} />
          <button className="wf-open wf-task-open" aria-label="任务中心" disabled={busy}
            onClick={() => tasks(instance?.pending && [instance.actorId, instance.pending.assigneeId].includes(role.id)
              ? instance.id : undefined)}>
            <UserRoundCheck size={16} />任务中心{approvals > 0 && <b>{approvals}</b>}
          </button>
          {session &&
            <button className="wf-open wf-inbox-open" aria-label="收件箱" title="收件箱与流程记录" disabled={busy} onClick={() => inspect()}>
              <Inbox size={16} /><span>收件箱</span>{pending > 0 && <b>{pending}</b>}
            </button>
          }
        </div>
        <div className="wf-tools">
          {session && <button className="wf-save" aria-label="保存配置" title="保存配置" disabled={busy || running}
            onClick={openSave}><Save size={16} /><span>保存</span></button>}
          <button className="wf-templates" title="模板库" aria-label="模板库" onClick={openTemplates}>
            <LayoutTemplate size={16} /><span>模板库</span>
          </button>
          {compact && <ToolIconButton label="查看运行结果" onClick={() => { setResults(true); setShowPanel(true) }}>
            <ListChecks size={18} /></ToolIconButton>}
          <button className="wf-primary" disabled={busy} onClick={() => run()}>
            {running ? <Square size={13} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            {runLabel}
          </button>
        </div>
      </div>
      {!popup && !(compact && showPanel) && failure}
      {!remembered && <div className="wf-failure">浏览器存储不可用，刷新后无法自动找回这个工作区。</div>}
      <div className="wf-body">
        <WorkflowCanvas guided={!!tour} flow={results && instance ? { ...flow, inputs: instance.inputs } : flow}
          selected={selected} error={preview.error?.id} events={results ? events : []} status={instance?.status} running={running} paused={paused}
          recovery={recovery} restore={restore} duplicate={duplicate}
          requestRemoval={id => { setSelected(id); setPopup('remove') }}
          configure={() => setPopup('builder')} help={() => setPopup('help')}
          outline={() => setPopup('outline')} compare={() => openTourPopup('compare')}
          setPriority={priority => updateInputs({ ...flow.inputs, 优先级: priority })}
          select={tour ? () => goToStage('subject') : show} choose={openTourPopup} insert={insert} move={move} shift={shift} />
        {!compact ? panel : (guide ? !popup && guide.panel : showPanel) && <Dialog title="工作流详情" close={() => setShowPanel(false)}>
          {panel}
          <div className="wf-actions">
            <button onClick={() => setShowPanel(false)}>返回画布</button>
            <button className="wf-primary" disabled={busy} onClick={() => run()}>{runLabel}</button>
          </div>
        </Dialog>}
      </div>
      {notice && !popup && !tour && <div className="wf-saved-notice" aria-live="polite"><Check size={15} />{notice}</div>}
      {popup === 'help' && <Dialog title="配置帮助" close={() => setPopup(undefined)}>
        <WorkflowGuide start={startTour} completed={finishedScenes} configure={() => setPopup('builder')} templates={openTemplates} trigger={() => locate(0)}
          compare={() => setPopup('compare')} tasks={() => tasks()} busy={busy || running} connected={!!session} />
      </Dialog>}
      {popup === 'builder' && <Dialog key="builder" title="快速配置" close={() => setPopup(undefined)}>
        <WorkflowBuilder role={role} targets={targets} inputs={flow.inputs}
          cancel={() => setPopup(undefined)} apply={next => applyFlow(next, '快速配置')} />
      </Dialog>}
      {popup === 'save' && <Dialog title="保存工作流" close={() => setPopup(undefined)}>
        <div className="wf-save-body">
          <label>配置名称<input data-initial-focus maxLength={50} value={saveName}
            onChange={e => setSaveName(e.target.value)} /></label>
          <div className="wf-save-summary">
            <Save size={18} /><strong>保存为新版本</strong>
            <p>名称、模拟输入和 {nodes.length + 1} 个节点将保存到「模板库 · 我的配置」。已发起的流程继续使用原版本。</p>
            <p>保存后可在此浏览器继续办理。请勿填写敏感信息。</p>
          </div>
          {failure}
        </div>
        <div className="wf-actions wf-save-actions">
          {!preset && <button disabled={busy} onClick={() => {
            setPopup(undefined)
            void run(flow.inputs.优先级, true)
          }}>不保存，仅试跑</button>}
          {!tour && <button disabled={busy || !saveName.trim()} onClick={() => save(false)}>仅保存</button>}
          <button className="wf-primary" disabled={busy || !saveName.trim()} onClick={() => save(true)}>
            {busy ? '保存中…' : '保存并运行'}</button>
        </div>
      </Dialog>}
      {popup === 'outline' && <Dialog title="流程大纲" close={() => setPopup(undefined)}>
        <WorkflowOutline flow={flow} selected={selected} locate={locate} />
      </Dialog>}
      {popup === 'compare' && <Dialog title="对比试跑" close={() => setPopup(undefined)}>
        <WorkflowComparison flow={flow} busy={busy} locate={locate}
          selectPath={tour ? priority => {
            updateInputs({ ...flow.inputs, 优先级: priority })
            setTour('run')
          } : undefined}
          run={priority => { setPopup(undefined); void run(priority) }} />
      </Dialog>}
      {popup === 'directory' && delivery && <Dialog title={delivery.kind === 'todo' ? '选择执行人' : '选择接收人'}
        close={() => setPopup(undefined)}>
        <Directory targets={step === 'assignee' ? targets.filter(t => t.id !== 'actor' && t.id !== role.id) : targets}
          pick={pick} todo={delivery.kind === 'todo'} current={delivery.to} />
      </Dialog>}
      {popup === 'tasks' && <Dialog title="任务中心" close={() => setPopup(undefined)}>
        {session && failure}
        <WorkflowTasks runs={tour && instance ? [instance] : runs} roles={roles} role={role} busy={busy} initial={detail}
          onTransfer={tour && scene === 'transfer' ? setTransfer : undefined}
          inspect={inspect} decide={decide} handle={handle} switchRole={switchRole}
          refresh={session ? () => send({ path: 'snapshot' }) : undefined} />
      </Dialog>}
      {popup === 'backend' && mailbox && <Dialog title="流程记录" close={() => setPopup(undefined)}>
        {failure}
        <WorkflowDetails key={session?.sessionId} session={mailbox} role={role} busy={busy} initial={detail}
          switchRole={switchRole} tasks={tasks} refresh={() => send({ path: 'snapshot' })}
          handle={(runId, nodeId, handled) => tour && instance ? handle(instance, nodeId, handled)
            : send({ path: 'receipts', roleId: role.id, runId, nodeId, handled })} />
      </Dialog>}
      {popup === 'templates' && <Dialog title="模板库" close={() => setPopup(undefined)}>
        {saved.length > 0 && <div className="wf-tabs wf-library-tabs">
          <button aria-pressed={!savedTab} onClick={() => { setSavedTab(false); setTemplate(0) }}>内置模板</button>
          <button aria-pressed={savedTab} onClick={() => {
            setSavedTab(true)
            setTemplate(session!.templates.length - 1)
          }}>我的配置 · {saved.length}</button>
        </div>}
        <div className="wf-options">
          {entries.map(({ item, index: i, savedAt }) => <button key={i} aria-label={item.name} aria-pressed={template === i} onClick={() => setTemplate(i)}>
            <NodeIcon kind={item.icon} />
            <span><strong>{item.name}</strong><small>{item.description}</small>
              {savedAt && <small>{new Date(savedAt).toLocaleString('zh-CN')} · {session!.templates[i].id.slice(-6)}</small>}
            </span>
            {template === i && <Check size={17} />}
          </button>)}
        </div>
        <p>应用模板将替换当前流程、模拟输入和运行结果。</p>
        <div className="wf-actions">
          <button onClick={() => setPopup(undefined)}>取消</button>
          <button className="wf-primary" onClick={() => applyFlow(library[template], '应用模板')}>应用模板</button>
        </div>
      </Dialog>}
      {popup === 'remove' && active && <Dialog title={'删除「' + labels[active.node.kind] + '」？'} close={() => setPopup(undefined)}>
        <p>{active.node.kind === 'branch' ? '两条分支中的节点也会一并删除。' : '删除后，前后节点会自动连接。'}</p>
        <div className="wf-actions">
          <button onClick={() => setPopup(undefined)}>取消</button>
          <button className="wf-delete" onClick={remove}>确认删除</button>
        </div>
      </Dialog>}
      {typeof popup === 'object' && <Dialog title="添加节点" close={() => setPopup(undefined)}>
        <NodePalette lane={popup.lane} insert={kind => insert(kind, popup)} />
      </Dialog>}
      {guide && <WorkflowCoach key={guide.hint.id + String(compact) + String(popup)} root={root} guide={guide}
        go={goToStage} fill={fillExample} finish={finishTour} busy={busy}
        error={session && !practice && (instance || popup === 'save') ? error : ''}
        saved={!!instance?.templateId} />}
    </div>
  </ToolShell>
}
