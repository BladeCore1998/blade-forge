'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react'
import type { Studio } from '../config/site'
import { settings } from '../lib/studios/settings'
import { sky, type Frame } from '../lib/studios/paint'
import { createGalaxy } from '../lib/studios/galaxy'
import { aurora } from '../lib/studios/aurora'
import { brushPoint, kaleidoscope, type Stroke } from '../lib/studios/kaleidoscope'
import './StudioCanvas.css'

type Controls = {
  setError: (message: string) => void
  setValues: (values: number[]) => void
  setPalette: (index: number) => void
  setPlaying: (playing: boolean) => void
  setHasInk: (hasInk: boolean) => void
}

// 画布缓存、笔迹、帧计时只归当前挂载的实验所有。
function createSession(
  canvas: HTMLCanvasElement,
  unit: Studio,
  { setError, setValues, setPalette, setPlaying, setHasInk }: Controls,
) {
  const options = settings[unit.id]
  const drawing = unit.id === 'kaleidoscope'
  let values = options.sliders.map((s) => s[3])
  let palette = 0
  let playing = false
  const position = { x: 0.5, y: 0.5 }
  const strokes: Stroke[] = []
  const galaxy = createGalaxy()
  let background: HTMLCanvasElement | undefined
  let backgroundKey = ''
  let pattern = true
  let pointer: number | null = null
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
    const data: Frame = {
      ctx,
      width: 1000,
      height: 600,
      ink: options.colors[palette]!.ink,
      time,
      position,
      seed,
      values: values,
    }
    ctx.save()
    ctx.scale(target.width / data.width, target.height / data.height)
    if (drawing) {
      // 手绘时保留底纹，只重画笔迹。缓存属于当前实验，导出时按目标分辨率重建。
      const key = [seed, pattern, palette, ...values, target.width].join()
      if (!background || backgroundKey !== key) {
        sky(data)
        if (pattern) kaleidoscope(data, [], true)
        background = document.createElement('canvas')
        background.width = target.width
        background.height = target.height
        background.getContext('2d')!.drawImage(target, 0, 0)
        backgroundKey = key
        ctx.restore()
        ctx.save()
        ctx.scale(target.width / data.width, target.height / data.height)
      } else ctx.drawImage(background, 0, 0, data.width, data.height)
      ctx.globalCompositeOperation = 'lighter'
      if (strokes.length) kaleidoscope(data, strokes, false)
    } else {
      sky(data)
      if (unit.id === 'galaxy') galaxy(data)
      else aurora(data)
    }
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
    if (drawing) {
      strokes.push([])
      setHasInk(true)
    }
    move(event)
  }
  function move(event: PointerEvent) {
    if (pointer !== event.pointerId) return
    const rect = canvas.getBoundingClientRect()
    position.x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    position.y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    if (drawing) {
      strokes[strokes.length - 1]?.push(brushPoint(position.x * 1000, position.y * 600, 1000, 600, values[2]!))
    }
    invalidate()
  }
  function end(event: PointerEvent) {
    if (event.pointerId === pointer) pointer = null
  }
  function key(event: KeyboardEvent) {
    if (drawing || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    if (event.key === 'ArrowLeft') position.x -= 0.04
    if (event.key === 'ArrowRight') position.x += 0.04
    if (event.key === 'ArrowUp') position.y -= 0.04
    if (event.key === 'ArrowDown') position.y += 0.04
    position.x = Math.max(0, Math.min(1, position.x))
    position.y = Math.max(0, Math.min(1, position.y))
    invalidate()
  }
  function clear() {
    strokes.length = 0
    pattern = false
    setHasInk(false)
    invalidate()
  }
  function undo() {
    strokes.pop()
    setHasInk(strokes.length > 0)
    invalidate()
  }
  function reset() {
    clear()
    pattern = true
    setValues(options.sliders.map((s) => s[3]))
    setPalette(0)
    position.x = position.y = 0.5
    seed = 1
    time = last = 0
  }
  function shuffle() {
    seed++
    pattern = true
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
  setPlaying(!drawing && !motion.matches)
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
    clear,
    undo,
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
  const drawing = unit.id === 'kaleidoscope'
  const options = settings[unit.id]
  const [values, setValues] = useState(() => options.sliders.map((s) => s[3]))
  const [palette, setPalette] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [hasInk, setHasInk] = useState(false)
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const session = useRef<ReturnType<typeof createSession> | null>(null)

  useEffect(() => {
    const current = createSession(canvas.current!, unit, { setValues, setPalette, setError, setPlaying, setHasInk })
    session.current = current
    return () => {
      current.stop()
      session.current = null
    }
  }, [unit])
  useEffect(() => {
    session.current?.update(values, palette, playing)
  }, [unit, values, palette, playing])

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
  const playLabel = playing ? '暂停' : '播放'
  return (
    <div className="studio">
      <div
        className={expanded ? 'screen expanded' : 'screen'}
        role={expanded ? 'dialog' : 'region'}
        aria-modal={expanded || undefined}
        aria-label={unit.title}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setExpanded(false)
          if (e.key === 'Tab') cycleFocus(e)
        }}
      >
        <canvas
          ref={canvas}
          width="1200"
          height="720"
          tabIndex={drawing ? -1 : 0}
          className={drawing ? 'drawing' : ''}
          aria-label={unit.title + '，' + options.gesture}
          title={options.gesture}
          onPointerDown={(e) => session.current?.begin(e)}
          onPointerMove={(e) => session.current?.move(e)}
          onPointerUp={(e) => session.current?.end(e)}
          onPointerCancel={(e) => session.current?.end(e)}
          onLostPointerCapture={(e) => session.current?.end(e)}
          onKeyDown={(e) => session.current?.key(e)}
        />
        <div className="toolbar">
          {drawing ? (
            <>
              <button aria-label="撤销一笔" title="撤销一笔" disabled={!hasInk} onClick={() => session.current?.undo()}>
                <Undo2 />
              </button>
              <button aria-label="清空画布" title="清空画布" onClick={() => session.current?.clear()}>
                <Trash2 />
              </button>
            </>
          ) : (
            <button aria-label={playLabel} title={playLabel} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause /> : <Play />}
            </button>
          )}
          <button aria-label="随机生成" title="随机生成" onClick={() => session.current?.shuffle()}>
            <Shuffle />
          </button>
          <button aria-label={expandLabel} title={expandLabel} onClick={() => setExpanded(!expanded)}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button
            className="save"
            aria-label="导出 PNG"
            title="导出 PNG · 2000 × 1200"
            onClick={() => session.current?.save()}
          >
            <Download />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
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
            <output>
              {values[index]}
              {name === '旋转角度' ? '°' : ''}
            </output>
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
                onClick={() => setPalette(i)}
              >
                {choice.ink.map((c) => (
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
