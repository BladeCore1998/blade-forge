import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Eye, EyeOff, Play, RotateCcw, Square, Undo2 } from 'lucide-react'
import { material } from '../lib/materials'
import { checkStroke, sampleStroke, type Point, type Stroke } from '../lib/kana-writing'
import './KanaWriting.css'

const { paths } = material('kana-strokes')
const pointList = (points: Point[]) => points.map(p => p.x + ',' + p.y).join(' ')

function position(event: PointerEvent<SVGSVGElement>): Point {
  const box = event.currentTarget.getBoundingClientRect()
  return { x: (event.clientX - box.left) * 109 / box.width, y: (event.clientY - box.top) * 109 / box.height }
}

type Demo = { first: number; last: number }

export default function KanaWriting({ letter }: { letter: string }) {
  const strokes = paths[letter]
  const svg = useRef<SVGSVGElement>(null)
  const active = useRef<number | null>(null)
  const [guides, setGuides] = useState<Stroke[]>([])
  const [accepted, setAccepted] = useState<Point[][]>([])
  const [trace, setTrace] = useState<Point[]>([])
  const [error, setError] = useState('')
  const [visible, setVisible] = useState(true)
  const [demo, setDemo] = useState<Demo>()
  const [frame, setFrame] = useState({ index: 0, fraction: 0 })
  const complete = accepted.length === strokes.length
  const number = demo ? frame.index : accepted.length
  const current = guides[number]
  const start = current?.points[0]
  const toward = current?.points[5]

  useEffect(() => {
    setGuides(Array.from(svg.current!.querySelectorAll<SVGPathElement>('.kana-template path'), sampleStroke))
  }, [letter])

  useEffect(() => {
    if (!demo) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let id: number
    let index = demo.first
    let startTime: number | undefined
    function draw(time: number) {
      // 从首个可绘制的帧开始计时，主线程忙时也要让学习者看到起笔。
      startTime ??= time
      const duration = reduced ? 650 : Math.min(1600, 380 + guides[index].length * 7)
      const elapsed = time - startTime
      if (elapsed >= duration + 380) {
        if (index === demo!.last) {
          setDemo(undefined)
          return
        }
        startTime = time
        index++
      }
      setFrame({ index, fraction: reduced ? 1 : Math.min(1, Math.max(0, (time - startTime) / duration)) })
      id = requestAnimationFrame(draw)
    }
    id = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(id)
  }, [demo, guides])

  function discardTrace() {
    active.current = null
    setTrace([])
    setError('')
  }

  function show(first: number, last: number) {
    if (!guides.length) return
    discardTrace()
    setFrame({ index: first, fraction: 0 })
    setDemo({ first, last })
  }

  function begin(event: PointerEvent<SVGSVGElement>) {
    if (!current || demo || active.current !== null || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    active.current = event.pointerId
    setError('')
    setTrace([position(event)])
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    if (active.current !== event.pointerId) return
    const point = position(event)
    setTrace(previous => {
      const last = previous[previous.length - 1]
      if (!last || Math.hypot(point.x - last.x, point.y - last.y) < .65) return previous
      return [...previous, point]
    })
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    if (active.current !== event.pointerId || !current) return
    active.current = null
    const ink = [...trace, position(event)]
    const message = checkStroke(ink, current)
    if (message) {
      setTrace(ink)
      setError(message)
    } else {
      setAccepted([...accepted, ink])
      setTrace([])
    }
  }

  function clear(undo: boolean) {
    setDemo(undefined)
    discardTrace()
    setAccepted(undo ? accepted.slice(0, -1) : [])
  }

  return <div className="kana-writing">
    <div className="kana-pen-tools">
      <button onClick={() => demo ? setDemo(undefined) : show(0, strokes.length - 1)}>
        {demo ? <><Square size={15} />停止演示</> : <><Play size={16} />演示笔顺</>}
      </button>
      <button disabled={!!demo} onClick={() => setVisible(!visible)}>
        {visible ? <><EyeOff size={16} />隐藏字帖</> : <><Eye size={16} />显示字帖</>}
      </button>
      <button aria-label="撤回一笔" title="撤回一笔" disabled={!accepted.length || !!demo} onClick={() => clear(true)}>
        <Undo2 size={17} />
      </button>
      <button onClick={() => clear(false)}><RotateCcw size={15} />重写</button>
    </div>
    <div className="kana-paper">
      <svg viewBox="0 0 109 109" ref={svg} className="kana-pad" role="img" aria-label={letter + ' 的描摹练习区'}
        onPointerDown={begin} onPointerMove={move} onPointerUp={finish}
        onLostPointerCapture={event => { if (active.current === event.pointerId) discardTrace() }}>
        <path className="kana-rules" d="M0 0L109 109M109 0L0 109M54.5 0V109M0 54.5H109" />
        <g className="kana-template" opacity={visible || demo ? 1 : 0}>
          {strokes.map((path, i) => <path key={i} d={path} className={i === number ? 'target' : ''} />)}
        </g>
        {demo ? <>
          {strokes.slice(0, number).map(path => <path key={path} d={path} className="kana-brush" />)}
          <path d={strokes[number]} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - frame.fraction}
            className="kana-brush demo" />
        </> : <>
          {accepted.map((points, i) => <polyline key={i} className="kana-brush" points={pointList(points)} />)}
          {visible && start && toward && <g transform={'translate(' + start.x + ' ' + start.y + ') rotate(' +
            Math.atan2(toward.y - start.y, toward.x - start.x) * 180 / Math.PI + ')'} className="kana-origin">
            <circle r="3.1" /><path d="M2 0h6.5M6-2.4 8.5 0 6 2.4" />
          </g>}
          {trace.length > 0 && <polyline className={'kana-brush ' + (error ? 'miss' : 'demo')} points={pointList(trace)} />}
        </>}
      </svg>
      <div className="kana-strokes" role="group" aria-label="分笔演示">
        {strokes.map((_, i) => <button key={i} aria-label={'演示第 ' + (i + 1) + ' 笔'}
          aria-current={number === i ? 'step' : undefined} onClick={() => show(i, i)}>
          <svg viewBox="0 0 109 109" aria-hidden="true">
            {strokes.map((path, j) => <path key={j} className={j === i ? 'now' : j < i ? 'prior' : ''} d={path} />)}
          </svg>
          <small>{i < accepted.length ? <Check size={13} /> : i + 1}</small>
        </button>)}
      </div>
    </div>
    <div className="kana-writing-status" role="status" data-error={!!error}>
      <b>{complete && !demo ? '完成' : '第 ' + (number + 1) + ' / ' + strokes.length + ' 笔'}</b>
      {demo ? '观察起笔、走向和收笔。' : complete ? '笔顺正确，试试另一个字形。' :
        error || (visible ? '从圆点起笔，沿箭头方向描写。' : '凭记忆写一笔，松手后检查。')}
    </div>
  </div>
}
