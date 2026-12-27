import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Orbit,
  Plus,
  Minus,
  FolderOpen,
  Box,
  Play,
  Pause,
  Flame,
  Sword,
} from 'lucide-react'
import type { createViewer, ViewerState } from '../lib/forge-viewer'
import './BladeForgeScene.css'

function ForgeDial() {
  return (
    <div className="forge-dial" aria-hidden="true">
      <svg viewBox="-300 -220 600 440" fill="none" stroke="currentColor">
        <g className="rotor">
          <circle r="204" opacity=".2" />
          <circle r="199" opacity=".58" strokeDasharray="95 40 5 12 14 42.4" />
          <circle r="189" opacity=".6" pathLength="180" strokeDasharray=".1 .9" strokeWidth="6" />
          <circle r="187" pathLength="36" strokeDasharray=".04 .96" strokeWidth="11" />
          <circle r="177" opacity=".28" strokeDasharray="168 40 16 55" />
          <circle r="173" opacity=".8" strokeDasharray="42 229.75" strokeWidth="3" />
        </g>
        <circle r="152" opacity=".24" strokeDasharray="2 5" />
        <path opacity=".35" d="M-300 0H300M0 -220V220M-174 -174L174 174M-174 174L174 -174" strokeDasharray="2 6" />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M208 0H260M234 -5V5M213 -144h10m-5 -5v10M240 124h10m-5 -5v10" opacity=".7" />
            <path d="M220 -3L214 0L220 3Z" fill="currentColor" />
            <circle cx="144" cy="-144" r="3" fill="currentColor" stroke="none" />
            <circle cx="144" cy="-144" r="8" opacity=".45" />
          </g>
        ))}
      </svg>
    </div>
  )
}

export default function BladeForgeScene() {
  const target = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const view = useRef<ReturnType<typeof createViewer> | null>(null)
  const [ready, setReady] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [flags, setFlags] = useState<ViewerState>({ spin: false, live: false, active: null })

  useEffect(() => {
    if (!window.WebGL2RenderingContext) {
      setBlocked(true)
      return
    }
    let disposed = false
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    function reduce() {
      if (motion.matches) view.current?.configure({ spin: false, live: false })
    }
    motion.addEventListener('change', reduce)
    async function start() {
      try {
        const { createViewer } = await import('../lib/forge-viewer')
        if (disposed || !target.current) return
        const viewer = createViewer(target.current, setFlags)
        view.current = viewer
        viewer.configure({ live: !motion.matches })
        await viewer.load()
        if (!disposed) setReady(true)
      } catch {
        if (disposed) return
        view.current?.stop()
        view.current = null
        setBlocked(true)
      }
    }
    void start()
    return () => {
      disposed = true
      motion.removeEventListener('change', reduce)
      view.current?.stop()
      view.current = null
    }
  }, [])

  useEffect(() => {
    if (!expanded) return
    document.documentElement.classList.add('inspect')
    target.current?.focus({ preventScroll: true })
    return () => {
      document.documentElement.classList.remove('inspect')
      target.current?.focus({ preventScroll: true })
    }
  }, [expanded])

  function toggle() {
    setExpanded(!expanded)
    setError('')
  }
  function reset() {
    view.current?.configure({ spin: false })
    view.current?.reset()
  }
  function move(x: number, y = 0, scale = 1) {
    view.current?.configure({ spin: false })
    view.current?.orbit(x, y, scale)
  }
  function key(event: KeyboardEvent) {
    if (event.key === 'Escape' && expanded) return toggle()
    if (!ready || event.target !== target.current) return
    const commands: Record<string, () => void> = {
      ArrowUp: () => move(0, -0.14),
      ArrowDown: () => move(0, 0.14),
      ArrowLeft: () => move(-0.18),
      ArrowRight: () => move(0.18),
      '+': () => move(0, 0, 0.89),
      '=': () => move(0, 0, 0.89),
      '-': () => move(0, 0, 1.12),
      Home: reset,
    }
    if (Object.prototype.hasOwnProperty.call(commands, event.key)) {
      event.preventDefault()
      commands[event.key]!()
    }
  }

  async function show(file?: File) {
    const viewer = view.current
    if (!viewer) return
    setBusy(true)
    setError('')
    viewer.configure({ spin: false })
    try {
      await viewer.load(file)
      if (view.current !== viewer) return
      setName(file?.name ?? '')
      target.current?.focus({ preventScroll: true })
    } catch {
      setError('无法读取模型，请选择资源内嵌且未压缩的 GLB。')
    } finally {
      setBusy(false)
    }
  }
  const motionLabel = flags.live ? '暂停动效' : '播放动效'
  const expandLabel = expanded ? '退出大图' : '查看大图'
  return (
    <section
      className={'blade-forge-scene atelier' + (expanded ? ' expanded' : '')}
      data-resonance={flags.active ?? 'idle'}
      data-live={ready && flags.live && !name}
      role={expanded ? 'dialog' : 'region'}
      aria-modal={expanded || undefined}
      aria-label="铸剑台 3D 视图"
      onKeyDown={key}
    >
      {expanded && !name && <ForgeDial />}
      {expanded && (
        <div className="bar">
          <span>
            <Box size={18} /> {name || '钛金铸剑台'}
          </span>
          <button title="打开本地 GLB" disabled={busy} onClick={() => input.current?.click()}>
            <FolderOpen size={17} /> 打开 GLB
          </button>
          {name && (
            <button title="恢复铸剑台" disabled={busy} onClick={() => show()}>
              <Box size={17} /> 恢复
            </button>
          )}
          <input
            hidden
            ref={input}
            type="file"
            accept=".glb"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void show(file)
              e.target.value = ''
            }}
          />
        </div>
      )}
      <div
        ref={target}
        className="turn"
        tabIndex={ready ? 0 : -1}
        role="group"
        aria-label="模型视角，拖动旋转，滚轮或双指缩放，Home 复位"
      >
        {!ready && <img className="forge-fallback" src="/forge.png" alt="钛金铸剑台" />}
      </div>
      {ready && (
        <div className="orbit">
          {!name && (
            <>
              <button
                title="唤醒铸剑台"
                aria-label="唤醒铸剑台"
                className={flags.active === 'forge' ? 'heat lit' : 'heat'}
                onClick={() => view.current?.trigger('forge')}
              >
                <Flame size={19} />
                <span>唤醒铸剑台</span>
              </button>
              <button
                title="点亮剑身"
                aria-label="点亮剑身"
                className={flags.active === 'blade' ? 'radiance lit' : 'radiance'}
                onClick={() => view.current?.trigger('blade')}
              >
                <Sword size={19} />
                <span>点亮剑身</span>
              </button>
              <span className="divider" />
            </>
          )}
          <button
            title="自动旋转"
            aria-label="自动旋转"
            aria-pressed={flags.spin}
            onClick={() => view.current?.configure({ spin: !flags.spin })}
          >
            <Orbit size={18} />
          </button>
          <button title="缩小" aria-label="缩小" onClick={() => move(0, 0, 1.14)}>
            <Minus size={16} />
          </button>
          <button title="放大" aria-label="放大" onClick={() => move(0, 0, 1 / 1.14)}>
            <Plus size={16} />
          </button>
          <button title="视角复位" aria-label="视角复位" onClick={reset}>
            <RotateCcw size={16} />
          </button>
          {!name && (
            <button
              title={motionLabel}
              aria-label={motionLabel}
              onClick={() => view.current?.configure({ live: !flags.live })}
            >
              {flags.live ? <Pause size={15} /> : <Play size={15} />}
            </button>
          )}
          <button className="expand" title={expandLabel} aria-label={expandLabel} onClick={toggle}>
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      )}
      {(error || busy || blocked) && (
        <span role="status" className="alert">
          {blocked ? '静态预览' : error || '正在加载模型…'}
        </span>
      )}
    </section>
  )
}
