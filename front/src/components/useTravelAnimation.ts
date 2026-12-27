import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { createLandscape } from '../lib/studios/elaina/paint'
import type { TravelerOptions } from '../lib/studios/traveler/motion'
import type { Voyage } from '../lib/studios/elaina/voyage'

const reduced = '(prefers-reduced-motion: reduce)'

export function useTravelAnimation(
  canvas: RefObject<HTMLCanvasElement | null>, draw: ReturnType<typeof createLandscape>,
  blocked: boolean, actor?: TravelerOptions | Voyage,
) {
  const [playing, setPlaying] = useState(() => typeof window !== 'undefined' && !matchMedia(reduced).matches)
  const [speed, setSpeed] = useState(100)
  const time = useRef(0)

  useEffect(() => {
    const media = matchMedia(reduced)
    const changed = () => { if (media.matches) setPlaying(false) }
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])

  useLayoutEffect(() => {
    const node = canvas.current
    if (!node || !draw) return
    const ctx = node.getContext('2d')
    if (!ctx) return
    draw(ctx, time.current, actor)
    if (!playing || blocked) return

    let frame = 0, last = 0, visible = true
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (!last) last = now
      const elapsed = now - last
      if (elapsed < 31) return
      time.current += Math.min(elapsed, 100) * speed / 100000
      last = now
      draw(ctx, time.current, actor)
    }
    const refresh = () => {
      cancelAnimationFrame(frame)
      last = 0
      if (visible && !document.hidden) frame = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      refresh()
    })
    observer.observe(node)
    document.addEventListener('visibilitychange', refresh)
    refresh()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [canvas, draw, playing, blocked, speed, actor])

  function reset() {
    time.current = 0
    setSpeed(100)
    setPlaying(!matchMedia(reduced).matches)
  }

  return { playing, toggle: () => setPlaying(value => !value), speed, setSpeed, reset, currentTime: () => time.current }
}
