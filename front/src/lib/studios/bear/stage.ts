import { caption, type Reply } from './chat'
import { createScene, type Target } from './scene'
import { cushionHome } from './cushion'
import { createPlayer, duration, ease, pose, type Motion } from './motion'
import { createPlush } from './plush'
import { createSound, type Channel } from './sound'
import type { Room } from './room'
import { plate, type Point } from './treat'

export type Weather = 'day' | 'loading' | 'rain' | 'error'
export type Act = { motion: Motion; source?: Reply; step: number; line: string }
export type Perform = (name: Motion, source?: Reply, solo?: number) => void
type Events = {
  desk: (loaded: boolean) => void
  weather: (value: Weather) => void
  motion: (act: Act) => void
  hover: (name?: Target) => void
}
type Touch = { id: number; start: Point; action: Target; moved: boolean }

export function startStage(ctx: CanvasRenderingContext2D, events: Events) {
  const { canvas } = ctx
  let sound: ReturnType<typeof createSound> | undefined
  const { draw, pick } = createScene(ctx, createPlush())
  let source: Reply | undefined, line = ''
  const player = createPlayer((motion, step) => {
    sound?.start()
    if (motion === 'idle') source = undefined
    line = source ? caption(source, step) : ''
    events.motion({ motion, step, source, line })
  })
  const day = new Image(), rain = new Image()
  const room: Room = { day: null, rain: null, wet: 0 }
  let frame = 0, last = 0, clock = 0, fade = 0
  let visible = true, paused = false, raining = false
  let targetX = 0, targetY = 0
  let current = pose('idle', 0, clock, 0, 0)
  let touch: Touch | null = null, drag: Point | null = null, origin = plate
  let cushion: Point | undefined, returnTime = 0
  let rubbing = false

  function syncSound() {
    sound?.sync(visible && !document.hidden, raining && !!room.rain, paused)
  }

  function silence(channel: Channel) {
    sound?.disable(channel)
    if (sound?.empty) {
      sound.close()
      sound = undefined
    } else syncSound()
  }

  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick)
  }

  function tick(now: number) {
    frame = 0
    if (!visible || document.hidden) return
    const dt = last ? Math.min(.08, (now - last) / 1000) : 0
    last = now
    if (!paused) {
      clock += dt
      wake()
    }
    const night = raining && room.rain
    fade = paused ? (night ? 1 : 0) : Math.max(0, Math.min(1, fade + (night ? dt : -dt) * 1.6))
    room.wet = ease(fade)
    current = player.update(dt, clock, targetX, targetY, rubbing, !!cushion || origin !== plate)
    sound?.update(current.action, current.progress)
    if (line && !paused && !current.nap && !current.snack && !current.laugh) {
      const seconds = current.progress * duration[current.action]
      const speaking = ease((Math.min(2.7, .2 + line.length * .16) - seconds) * 5)
      const mouth = .5 + .36 * Math.sin(seconds * 28) + .14 * Math.sin(seconds * 17)
      const chatter = speaking * mouth * current.strength
      current.smile = Math.max(current.smile * (1 - speaking * .65), chatter)
    }
    if (cushion && touch?.action !== 'cushion') {
      // 空投时弹回原位。投进怀里时先从落点接住，松开时再送回桌面。
      if (paused || current.hug >= .999 || (current.action !== 'hug' && clock - returnTime >= .4)) cushion = undefined
      else if (current.action !== 'hug') {
        const t = 1 - Math.exp(-dt * 14)
        cushion = { x: cushion.x + t * (cushionHome.x - cushion.x), y: cushion.y + t * (cushionHome.y - cushion.y) }
      }
    }
    draw(room, current, clock, { cookie: drag, origin, cushion, carrying: touch?.action === 'cushion' && touch.moved })
    if (current.action !== 'snack' && !current.snack) origin = plate
  }

  function refresh() {
    last = 0
    syncSound()
    wake()
  }
  function load() {
    day.src = '/studios/bear/desk.webp'
  }
  day.onload = () => {
    room.day = day
    events.desk(true)
    wake()
  }
  day.onerror = () => events.desk(false)
  rain.onload = () => {
    room.rain = rain
    if (raining) events.weather('rain')
    syncSound()
    wake()
  }
  rain.onerror = () => {
    if (raining) events.weather('error')
    raining = false
  }
  load()
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  observer.observe(canvas)
  // 保持 5:3 的画布比例，按实际显示尺寸调整分辨率。
  const size = new ResizeObserver(() => {
    const unit = Math.min(canvas.clientWidth / 5, canvas.clientHeight / 3)
    const scale = Math.min(400, Math.max(160, Math.ceil(unit * Math.max(1.4, devicePixelRatio))))
    if (canvas.width === scale * 5) return
    canvas.width = scale * 5
    canvas.height = scale * 3
    wake()
  })
  size.observe(canvas)
  document.addEventListener('visibilitychange', refresh)
  wake()

  // 大图用 contain，去掉留白后统一换算到 1000 × 600 的场景坐标。
  function position(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect()
    const scale = Math.min(rect.width / 1000, rect.height / 600)
    return {
      x: (clientX - rect.left - rect.width / 2) / scale + 500,
      y: (clientY - rect.top - rect.height / 2) / scale + 300,
    }
  }
  function hit(point: Point) {
    return pick(point.x * canvas.width / 1000, point.y * canvas.height / 600)
  }
  function play(next: Motion, reply?: Reply, solo?: number) {
    if (next === 'snack') origin = plate
    source = reply
    player.play(next, solo === undefined ? reply?.then : [], solo)
    wake()
  }
  function release(id: number) {
    if (id !== touch?.id) return
    if (cushion) returnTime = clock
    touch = drag = null
    rubbing = false
    targetX = targetY = 0
    events.hover()
    canvas.style.cursor = ''
    wake()
  }
  return {
    load, play,
    weather(wet: boolean) {
      raining = wet
      if (wet && !room.rain) {
        events.weather('loading')
        rain.src = '/studios/bear/rain.webp'
      } else events.weather(wet ? 'rain' : 'day')
      syncSound()
      wake()
    },
    volume(level: number) { sound?.volume(level) },
    async audio(channel: Channel, value: boolean, level: number) {
      if (!value) return silence(channel)
      if (!sound) {
        sound = createSound(new AudioContext())
        sound.update(current.action, current.progress)
      }
      const device = sound
      try {
        const loading = device.enable(channel, level)
        syncSound()
        await loading
      } catch {
        if (sound !== device) return
        silence(channel)
        throw new Error('音效启动失败')
      }
    },
    down(id: number, clientX: number, clientY: number) {
      if (touch) return
      const start = position(clientX, clientY)
      const action = hit(start)
      if (!action) return
      touch = { id, start, action, moved: false }
      canvas.setPointerCapture(id)
    },
    move(id: number, clientX: number, clientY: number) {
      if (touch && touch.id !== id) return
      const point = position(clientX, clientY)
      if (touch && !touch.moved && Math.hypot(point.x - touch.start.x, point.y - touch.start.y) > 16) {
        touch.moved = true
        if (touch.action === 'shy' || touch.action === 'nod') {
          rubbing = true
          play('pet')
        }
      }
      if (touch?.moved && touch.action === 'snack') {
        drag = point
        wake()
      }
      if (touch?.moved && touch.action === 'cushion') {
        cushion = point
        wake()
      }
      targetX = Math.max(-1, Math.min(1, (point.x - 500) / (rubbing ? 130 : 263)))
      targetY = Math.max(-1, Math.min(1, (point.y - 228) / 214))
      const action = hit(point)
      events.hover(rubbing ? 'pet' : touch?.action ?? action)
      canvas.style.cursor = drag || rubbing || cushion ? 'grabbing' :
        action === 'snack' || action === 'cushion' ? 'grab' : action ? 'pointer' : ''
    },
    up(id: number, clientX: number, clientY: number) {
      if (touch?.id !== id) return
      const point = position(clientX, clientY)
      const part = hit(point)
      if (touch.moved && part && part !== 'snack' && part !== 'cushion') {
        if (touch.action === 'snack') {
          play('snack')
          origin = point
        }
        if (touch.action === 'cushion') play('hug')
      } else if (!touch.moved && part) play(touch.action === 'cushion' ? 'hug' : touch.action)
      release(id)
    },
    cancel: release,
    leave() {
      if (!touch) {
        targetX = targetY = 0
        events.hover()
      }
    },
    pause(value: boolean) {
      paused = value
      player.pause(value)
      refresh()
    },
    stop() {
      sound?.close()
      sound = undefined
      cancelAnimationFrame(frame)
      day.onload = day.onerror = rain.onload = rain.onerror = null
      size.disconnect()
      observer.disconnect()
      document.removeEventListener('visibilitychange', refresh)
    },
  }
}
