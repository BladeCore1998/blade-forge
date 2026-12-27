import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Pause, Play, RotateCcw, SlidersHorizontal } from 'lucide-react'
import type { Studio } from '../config/site'
import { skylineSettings as options } from '../lib/studios/settings'
import { createSkyline } from '../lib/studios/skyline'
import StudioScreen from './StudioScreen'

type Controls = {
  setError: (message: string) => void
  setValues: (values: number[]) => void
  setPalette: (index: number) => void
  setPlaying: (playing: boolean) => void
}

// 画布缓存和帧计时只归当前挂载的实验所有。
function createSession(
  canvas: HTMLCanvasElement,
  unit: Studio,
  { setError, setValues, setPalette, setPlaying }: Controls,
) {
  let values = options.sliders.map((s) => s[3])
  let palette = 0
  let playing = false
  const position = { x: 0.5, y: 0.5 }
  const skyline = createSkyline()
  let pointer: number | null = null
  let dragOrigin: { x: number; y: number } | null = null
  let seed = 1
  let time = 0
  let last = 0
  let frame = 0
  let visible = true

  function paint(target: HTMLCanvasElement) {
    const ctx = target.getContext('2d')
    if (!ctx) {
      setError('当前浏览器无法绘制画布')
      return false
    }
    ctx.save()
    ctx.scale(target.width / 1000, target.height / 600)
    skyline({ ctx, time, position, seed, values }, palette)
    // 竖屏铺满窗口时，可以平移到画面两侧。
    if (target === canvas) canvas.style.objectPosition = position.x * 100 + '% ' + position.y * 100 + '%'
    ctx.restore()
    return true
  }

  function invalidate() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    frame = 0
    if (!visible || document.hidden) return
    if (playing && last) time += Math.min(now - last, 100) / 1000
    last = playing ? now : 0
    if (paint(canvas) && playing) invalidate()
  }
  function reduce() {
    if (motion.matches) setPlaying(false)
  }
  function begin(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || pointer !== null) return
    pointer = event.pointerId
    canvas.setPointerCapture(pointer)
    if (canvas.closest('.expanded')) {
      // 轻点唤回工具栏时保持构图，拖动才移动视角。
      dragOrigin = {
        x: position.x + event.clientX / canvas.clientWidth,
        y: position.y + event.clientY / canvas.clientHeight,
      }
    }
    move(event)
  }
  function move(event: PointerEvent) {
    if (pointer !== event.pointerId) return
    const rect = canvas.getBoundingClientRect()
    const x = dragOrigin ? dragOrigin.x - event.clientX / rect.width : (event.clientX - rect.left) / rect.width
    const y = dragOrigin ? dragOrigin.y - event.clientY / rect.height : (event.clientY - rect.top) / rect.height
    position.x = Math.max(0, Math.min(1, x))
    position.y = Math.max(0, Math.min(1, y))
    invalidate()
  }
  function end(event: PointerEvent) {
    if (event.pointerId !== pointer) return
    pointer = null
    dragOrigin = null
  }
  function key(event: KeyboardEvent) {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    if (event.key === 'ArrowLeft') position.x -= 0.04
    if (event.key === 'ArrowRight') position.x += 0.04
    if (event.key === 'ArrowUp') position.y -= 0.04
    if (event.key === 'ArrowDown') position.y += 0.04
    position.x = Math.max(0, Math.min(1, position.x))
    position.y = Math.max(0, Math.min(1, position.y))
    invalidate()
  }
  function reset() {
    setValues(options.sliders.map((s) => s[3]))
    setPalette(0)
    position.x = position.y = 0.5
    seed = 1
    time = last = 0
    invalidate()
  }
  function shuffle() {
    seed++
    setValues(options.sliders.map(([, min, max]) => min + Math.floor(Math.random() * (max - min + 1))))
  }
  function save() {
    setError('')
    try {
      const image = document.createElement('canvas')
      image.width = 2000
      image.height = 1200
      if (!paint(image)) return
      const link = document.createElement('a')
      link.href = image.toDataURL('image/png')
      link.download = 'blade-forge-' + unit.id + '.png'
      link.click()
    } catch {
      setError('图片导出失败，请重试')
    }
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  setPlaying(!motion.matches)
  motion.addEventListener('change', reduce)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    last = 0
    invalidate()
  })
  observer.observe(canvas)
  document.addEventListener('visibilitychange', invalidate)
  invalidate()
  return {
    update(next: number[], color: number, animate: boolean) {
      values = next
      palette = color
      playing = animate
      invalidate()
    },
    begin,
    move,
    end,
    key,
    reset,
    shuffle,
    save,
    stop() {
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', reduce)
      observer.disconnect()
      document.removeEventListener('visibilitychange', invalidate)
    },
  }
}

export default function StudioCanvas({ unit }: { unit: Studio }) {
  const [values, setValues] = useState(() => options.sliders.map((s) => s[3]))
  const [palette, setPalette] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const session = useRef<ReturnType<typeof createSession> | null>(null)

  useEffect(() => {
    const current = createSession(canvas.current!, unit, { setValues, setPalette, setError, setPlaying })
    session.current = current
    return () => {
      current.stop()
      session.current = null
    }
  }, [unit])
  useEffect(() => {
    session.current?.update(values, palette, playing)
  }, [unit, values, palette, playing])

  const playLabel = playing ? '暂停' : '播放'
  return (
    <div className="studio">
      <StudioScreen
        title={unit.title}
        hint="拖动调整视角 · 空格键播放或暂停"
        action={
          <button aria-label={playLabel} title={playLabel} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
          </button>
        }
        shuffle={() => session.current?.shuffle()}
        save={() => session.current?.save()}
        size="2000 × 1200"
        error={error}
      >
        <canvas
          ref={canvas}
          width={2000}
          height={1200}
          tabIndex={0}
          aria-label={unit.title + '，' + options.gesture}
          title={options.gesture}
          onPointerDown={(e) => session.current?.begin(e)}
          onPointerMove={(e) => session.current?.move(e)}
          onPointerUp={(e) => session.current?.end(e)}
          onPointerCancel={(e) => session.current?.end(e)}
          onLostPointerCapture={(e) => session.current?.end(e)}
          onKeyDown={(e) => {
            if (e.key === ' ') {
              e.preventDefault()
              if (!e.repeat) setPlaying(!playing)
            } else session.current?.key(e)
          }}
        />
      </StudioScreen>
      <aside aria-label="画面参数">
        <div className="panel-head">
          <SlidersHorizontal />
          画面参数
          <button aria-label="重置实验" title="重置实验" onClick={() => session.current?.reset()}>
            <RotateCcw />
          </button>
        </div>
        {options.sliders.map(([name, min, max], index) => (
          <label key={name}>
            <span>{name}</span>
            <output>{values[index]}</output>
            <input
              type="range"
              aria-label={name}
              value={values[index]}
              min={min}
              max={max}
              onChange={(e) => setValues(values.map((v, i) => (i === index ? e.target.valueAsNumber : v)))}
            />
          </label>
        ))}
        <div className="palette">
          <span>配色</span>
          <output>{options.colors[palette]!.name}</output>
          <div className="swatches">
            {options.colors.map((choice, i) => (
              <button
                key={choice.name}
                aria-pressed={i === palette}
                aria-label={choice.name}
                title={choice.name}
                style={{ background: 'linear-gradient(165deg,' + [...choice.ink].reverse().join() + ')' }}
                onClick={() => setPalette(i)}
              >
                {!choice.ink.map((c) => (
                  <span key={c} style={{ background: c }} />
                ))}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  )
}
