import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Download, Maximize2, Minimize2, Shuffle } from 'lucide-react'
import './StudioCanvas.css'

type Props = {
  title: string
  hint: string
  children: ReactNode
  action: ReactNode
  shuffle?: () => void
  shuffleLabel?: string
  exportLabel?: string
  onExpandedResize?: (size: { width: number; height: number } | null) => void
  error: string
} & (
  | { save: () => void; size: string; disabled?: boolean }
  | { save?: never; size?: never; disabled?: never }
)

export default function StudioScreen({
  title, hint, children, action, shuffle, shuffleLabel = '随机生成', exportLabel = '导出 PNG',
  onExpandedResize, save, size, disabled, error,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const container = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!expanded || !onExpandedResize) return
    const screen = container.current!
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = screen
      if (width && height) onExpandedResize({ width, height })
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(screen)
    return () => {
      observer.disconnect()
      onExpandedResize(null)
    }
  }, [expanded, onExpandedResize])

  useEffect(() => {
    if (!expanded) return
    const screen = container.current!
    let timer: number
    function showControls() {
      screen.removeAttribute('data-idle')
      clearTimeout(timer)
      timer = window.setTimeout(() => screen.setAttribute('data-idle', ''), 2000)
    }
    showControls()
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin']
    events.forEach(event => screen.addEventListener(event, showControls))
    return () => {
      clearTimeout(timer)
      screen.removeAttribute('data-idle')
      events.forEach(event => screen.removeEventListener(event, showControls))
    }
  }, [expanded])

  function cycleFocus(event: KeyboardEvent) {
    if (!expanded) return
    const controls = (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
      'canvas[tabindex="0"], button:enabled',
    )
    const first = controls[0]
    const lastControl = controls[controls.length - 1]
    if (event.shiftKey && event.target === first) {
      event.preventDefault()
      lastControl?.focus()
    } else if (!event.shiftKey && event.target === lastControl) {
      event.preventDefault()
      first?.focus()
    }
  }

  const expandLabel = expanded ? '退出大图' : '查看大图'
  return (
    <div
      ref={container}
      className={expanded ? 'screen expanded' : 'screen'}
      role={expanded ? 'dialog' : 'region'}
      aria-modal={expanded || undefined}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setExpanded(false)
        if (e.key === 'Tab') cycleFocus(e)
      }}
    >
      {children}
      <div className="toolbar">
        {action}
        {shuffle && <button aria-label={shuffleLabel} title={shuffleLabel} onClick={shuffle}>
          <Shuffle />
        </button>}
        <button className="expand" aria-label={expandLabel} title={expandLabel} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 /> : <Maximize2 />}
          {!expanded && expandLabel}
        </button>
        {!expanded && hint && <span className="hint">{hint}</span>}
        {save && <button
          className="save"
          aria-label={exportLabel}
          title={exportLabel + ' · ' + size}
          onClick={save}
          disabled={disabled}
        >
          <Download />
          {!expanded && <span>{exportLabel}</span>}
        </button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
