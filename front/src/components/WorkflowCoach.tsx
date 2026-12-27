import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, MousePointerClick, X } from 'lucide-react'
import { scenes, type Guide, type TourStep } from '../lib/workflow-tour'

type CoachProps = {
  root: RefObject<HTMLDivElement | null>
  guide: Guide
  go: (stage: TourStep) => void
  fill: (value: string) => void
  finish: (keep?: boolean, chooseAgain?: boolean) => void
  busy: boolean
  error: string
  saved: boolean
}

const controls = 'button:enabled, input:enabled, textarea:enabled, select:enabled'
const clamp = (n: number, start: number, end: number) => Math.max(start, Math.min(end, n))

// 提示卡优先排在目标两侧。窄屏或软键盘弹出时，改放在上下空间较大的一边。
function position(target: HTMLElement, frame: HTMLElement, card: HTMLElement) {
  const viewport = window.visualViewport
  const x = viewport?.offsetLeft ?? 0
  const y = viewport?.offsetTop ?? 0
  const w = viewport?.width ?? innerWidth
  const h = viewport?.height ?? innerHeight
  const area = target.getBoundingClientRect()
  const left = clamp(area.left - 6, x + 3, x + w - 3)
  const top = clamp(area.top - 6, y + 3, y + h - 3)
  const right = clamp(area.right + 6, left, x + w - 3)
  const bottom = clamp(area.bottom + 6, top, y + h - 3)
  Object.assign(frame.style, { left: left + 'px', top: top + 'px', width: right - left + 'px', height: bottom - top + 'px' })
  const gap = 17
  const pad = 12
  const width = Math.min(324, w - pad * 2)
  card.style.width = width + 'px'
  const room = { right: x + w - right, left: left - x, above: top - y, below: y + h - bottom }
  const side = room.right >= width + gap + pad ? 'right' : room.left >= width + gap + pad ? 'left' :
    room.below >= room.above ? 'below' : 'above'
  const horizontal = side === 'right' || side === 'left'
  const maxHeight = horizontal ? h - pad * 2 : Math.max(96, room[side] - gap - pad)
  card.style.maxHeight = maxHeight + 'px'
  const height = card.offsetHeight
  const cx = (left + right) / 2
  const cy = (top + bottom) / 2
  const px = side === 'right' ? right + gap : side === 'left' ? left - width - gap :
    clamp(cx - width / 2, x + pad, x + w - width - pad)
  const py = side === 'below' ? bottom + gap : side === 'above' ? top - height - gap :
    clamp(cy - height / 2, y + pad, y + h - height - pad)
  card.dataset.side = side
  card.style.left = px + 'px'
  card.style.top = clamp(py, y + pad, y + h - height - pad) + 'px'
  card.style.setProperty('--tip', clamp(horizontal ? cy - py : cx - px, 22, (horizontal ? height : width) - 22) + 'px')
}

export default function WorkflowCoach(props: CoachProps) {
  const [target, setTarget] = useState<HTMLElement>()
  const { root, guide: { hint } } = props
  useLayoutEffect(() => {
    const found = root.current?.querySelector<HTMLElement>(hint.target)
    if (found) setTarget(found)
  }, [root, hint.target])
  // 原生模态框位于浏览器顶层。把高亮和提示一起挂到对应弹窗中，保持键盘和指针可操作。
  if (!target) return null
  return createPortal(<Spotlight {...props} target={target} />, target.closest('dialog') ?? root.current!)
}

function Spotlight({ guide, target, go, fill, finish, busy, error, saved }: CoachProps & { target: HTMLElement }) {
  const card = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const { hint, steps, scene, back } = guide
  const done = hint.id === 'done'
  const next = hint.manual ? guide.next : undefined
  const index = steps.indexOf(hint) + 1
  const section = scenes[scene].title + (done ? ' · 引导完成' : '')

  useLayoutEffect(() => {
    const panel = card.current!
    const cut = frame.current!
    // 查收时连正文一起照亮，避免提示卡遮住实际投递的内容。
    const anchor = target.closest<HTMLElement>('.wf-receipt') ?? target
    function align() { position(anchor, cut, panel) }
    target.dataset.spotlight = 'true'
    anchor.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    const control = target.matches(controls) ? target : target.querySelector<HTMLElement>(controls)
    const focus = done ? panel.querySelector<HTMLElement>('.wf-primary') : control
    focus?.setAttribute('aria-describedby', 'wf-coach-tip')
    focus?.focus({ preventScroll: true })
    align()
    const resize = new ResizeObserver(align)
    for (let el: HTMLElement | null = anchor; el; el = el.parentElement) {
      resize.observe(el)
      if (el.matches('dialog,.wf')) break
    }
    resize.observe(panel)
    const raf = requestAnimationFrame(align)
    window.addEventListener('resize', align)
    window.addEventListener('scroll', align, true)
    window.visualViewport?.addEventListener('resize', align)
    window.visualViewport?.addEventListener('scroll', align)
    return () => {
      delete target.dataset.spotlight
      focus?.removeAttribute('aria-describedby')
      cancelAnimationFrame(raf)
      resize.disconnect()
      window.removeEventListener('resize', align)
      window.removeEventListener('scroll', align, true)
      window.visualViewport?.removeEventListener('resize', align)
      window.visualViewport?.removeEventListener('scroll', align)
    }
  }, [target, done])

  useLayoutEffect(() => {
    const panel = card.current!
    function allowed(el: EventTarget | null) {
      return el instanceof Node && (panel.contains(el) || (!done && target.contains(el)))
    }
    function guard(e: Event) {
      if (allowed(e.target) && e.type !== 'dragstart') return
      e.preventDefault()
      e.stopPropagation()
    }
    function keyboard(e: KeyboardEvent) {
      if (e.isComposing) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        if (!busy) finish()
        return
      }
      if (e.key === 'Tab') {
        const items = [...(done ? [] : target.matches(controls) ? [target] : target.querySelectorAll<HTMLElement>(controls)),
          ...panel.querySelectorAll<HTMLElement>(controls)]
        const current = items.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        items[(current + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus()
        return
      }
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && next && !hint.invalid) {
        e.preventDefault()
        go(next)
        return
      }
      if (!allowed(e.target) || (e.target instanceof HTMLButtonElement && (e.key === 'Delete' || e.altKey || e.metaKey || e.ctrlKey))) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener('keydown', keyboard, true)
    const types = ['pointerdown', 'click', 'dragstart', 'cancel']
    for (const type of types) document.addEventListener(type, guard, true)
    return () => {
      document.removeEventListener('keydown', keyboard, true)
      for (const type of types) document.removeEventListener(type, guard, true)
    }
  }, [target, done, busy, finish, go, hint, next])

  return <div className="wf-coach">
    <div ref={frame} className="wf-coach-frame" aria-hidden="true" />
    <div className="wf-coach-card" ref={card} role="region" aria-label="交互引导">
      <div className="wf-coach-inner">
        <header>
          {done ? <CheckCircle2 size={17} /> : <span>{index} / {steps.length}</span>}
          <strong>{section}</strong>
          {done && <button className="wf-coach-again" onClick={() => finish(false, true)}>换个场景</button>}
          <button aria-label="退出引导" title="退出引导（Esc）" disabled={busy} onClick={() => finish()}>
            {!done && '退出'}<X size={14} /></button>
        </header>
        <div className="wf-coach-meter" aria-hidden="true">{steps.map((item, i) =>
          <i key={item.id} data-on={i < index} />)}</div>
        <div id="wf-coach-tip" aria-live="polite">
          <h3>{hint.title}</h3>
          <p>{hint.text}</p>
          {done && <small>{saved ? '已保存到「我的配置」，本次运行记录已保留。' : '本次为试跑。保留后可继续编辑，配置需另行保存。'}</small>}
          {hint.invalid && <small>{hint.invalid}</small>}
          {error && <small role="alert">{error}</small>}
        </div>
        <footer>
          {done ? <>
            <button onClick={() => finish()}>回到原画布</button>
            <button className="wf-primary" onClick={() => finish(true)}>保留此流程</button>
          </> : <>
            {back && <button disabled={busy} onClick={() => go(back)}><ArrowLeft size={13} />上一步</button>}
            {hint.sample && <button className="wf-coach-sample" onClick={() => {
              fill(hint.sample!)
              target.focus({ preventScroll: true })
            }}>填入示例</button>}
            {next ? <button className="wf-primary" disabled={!!hint.invalid} onClick={() => go(next)}>
              下一步<ArrowRight size={13} /></button> :
              <span><MousePointerClick size={14} />{busy ? '正在处理…' : '点击高亮处继续'}</span>}
          </>}
        </footer>
      </div>
    </div>
  </div>
}
