import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { bounds, camera, type Composition, type Crop, type Layer, type Point } from '../lib/studios/elaina'

type Gesture = { anchor: Point; span: number; crop: Crop }

export function useElainaFraming(
  canvas: RefObject<HTMLCanvasElement | null>, picture: Composition, layer: Layer,
  ready: boolean, change: (crop: Crop) => void,
  reframe: (crop: Crop, delta: Point, zoom: number, anchor?: Point) => Crop,
) {
  const touches = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const crop = camera(picture)[layer]
  const frame = bounds(picture.format)

  function location(x: number, y: number) {
    const box = canvas.current!.getBoundingClientRect()
    return {
      x: ((x - box.left) / box.width * picture.format.width - frame.left) / frame.width,
      y: ((y - box.top) / box.height * picture.format.height - frame.top) / frame.height,
    }
  }

  function measure() {
    const [a, b] = touches.current.values()
    if (!a) return null
    if (!b) return { anchor: a, span: 0, crop }
    const node = canvas.current!
    return {
      anchor: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      span: Math.hypot((b.x - a.x) * node.width * frame.width / picture.format.width,
        (b.y - a.y) * node.height * frame.height / picture.format.height),
      crop,
    }
  }

  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!ready || e.button !== 0 || touches.current.size >= 2) return
    const p = location(e.clientX, e.clientY)
    if (p.x < 0 || p.y < 0 || p.x > 1 || p.y > 1) return
    e.currentTarget.setPointerCapture(e.pointerId)
    touches.current.set(e.pointerId, p)
    gesture.current = measure()
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    const from = gesture.current
    if (!from || !touches.current.has(e.pointerId)) return
    touches.current.set(e.pointerId, location(e.clientX, e.clientY))
    const to = measure()!
    const delta = { x: to.anchor.x - from.anchor.x, y: to.anchor.y - from.anchor.y }
    const scale = from.span ? to.span / from.span : 1
    change(reframe(from.crop, delta, from.crop.zoom * scale, from.anchor))
  }

  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (touches.current.delete(e.pointerId)) gesture.current = measure()
  }

  function key(e: KeyboardEvent<HTMLCanvasElement>) {
    if (!ready || e.metaKey || e.ctrlKey || e.altKey) return
    const step = e.shiftKey ? .06 : .015
    const delta = { x: 0, y: 0 }
    let zoom = crop.zoom
    if (e.key === 'ArrowLeft') delta.x = -step
    else if (e.key === 'ArrowRight') delta.x = step
    else if (e.key === 'ArrowUp') delta.y = -step
    else if (e.key === 'ArrowDown') delta.y = step
    else if (e.key === '+' || e.key === '=') zoom += 5
    else if (e.key === '-') zoom -= 5
    else return
    e.preventDefault()
    change(reframe(crop, delta, zoom))
  }

  useEffect(() => {
    const target = canvas.current!
    function wheel(e: WheelEvent) {
      if (!ready || e.ctrlKey || e.metaKey || !e.deltaY) return
      if (document.activeElement !== target && !target.closest('.expanded')) return
      const point = location(e.clientX, e.clientY)
      if (point.x < 0 || point.y < 0 || point.x > 1 || point.y > 1) return
      const next = reframe(crop, { x: 0, y: 0 }, crop.zoom - Math.sign(e.deltaY) * 5, point)
      if (next.zoom === crop.zoom) return
      e.preventDefault()
      change(next)
    }
    target.addEventListener('wheel', wheel, { passive: false })
    return () => target.removeEventListener('wheel', wheel)
  })

  return { onPointerDown: start, onPointerMove: move, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish, onKeyDown: key }
}
