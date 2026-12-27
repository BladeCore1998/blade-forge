// 以用户在本地图像上选取的双眼为基准，按瞳距计算头颈和发束的近似分区。
export type Point = { x: number; y: number }
export type MotionOptions = {
  breath: number; wind: number; follow: number
  eyeWidth: number; eyeHeight: number
  blink: boolean; wink: 'both' | 'left' | 'right'
}
export const defaults: MotionOptions = {
  breath: 45, wind: 48, follow: 60, eyeWidth: 45, eyeHeight: 50, blink: true, wink: 'both',
}
export const loopSeconds = 6

type Context = CanvasRenderingContext2D
type Backdrop = HTMLImageElement | HTMLCanvasElement

export function geometry(first: Point, second: Point) {
  const [a, b] = first.x < second.x ? [first, second] : [second, first]
  const d = Math.hypot(a.x - b.x, a.y - b.y)
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d, angle }
}

export function pose(time: number, settings: MotionOptions) {
  const phase = time * Math.PI * 2 / loopSeconds
  const breath = settings.breath / 100
  const wind = settings.wind / 100
  const pulse = (at: number, hold = 0) => {
    const delta = time % loopSeconds - at
    const t = Math.max(0, 1 - (delta < 0 ? -delta / .095 : Math.max(0, delta - hold) / .15))
    return t * t * (3 - 2 * t)
  }
  const sway = (lag: number) => wind * (.026 * Math.sin(phase * 2 - lag) + .009 * Math.sin(phase * 3 - lag * 2))
  const delay = .016 * settings.follow
  const first = settings.blink ? pulse(1.33, settings.wink === 'both' ? 0 : .18) : 0
  const second = settings.blink ? pulse(4.74) : 0
  const wink = !settings.blink || settings.wink === 'both' ? 0 : settings.wink === 'left' ? -1 : 1
  return {
    lift: breath * (.048 * Math.sin(phase * 2) + .012 * Math.sin(phase)),
    tilt: breath * (.019 * Math.sin(phase - .6) + .028 * wink * pulse(1.34, .15)),
    left: sway(.4), right: sway(1.3),
    leftTip: sway(.4 + delay), rightTip: sway(1.3 + delay),
    leftClosed: Math.max(wink === 1 ? 0 : first, second),
    rightClosed: Math.max(wink === -1 ? 0 : first, second),
  }
}

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error()
  return ctx
}

export async function readCutout(file: File) {
  if (!['image/png', 'image/webp'].includes(file.type) || file.size > 25 * 1024 * 1024) throw new Error()
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight))
    const w = Math.floor(image.naturalWidth * scale / 2) * 2
    const h = Math.floor(image.naturalHeight * scale / 2) * 2
    if (Math.min(w, h) < 100) throw new Error()
    const ctx = surface(w, h)
    ctx.drawImage(image, 0, 0, w, h)
    const rgba = ctx.getImageData(0, 0, w, h).data
    let clear = 0, solid = 0
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 4) clear++
      if (rgba[i] > 220) solid++
    }
    if (Math.min(clear, solid) < w * h * .005) throw new Error()
    return ctx.canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function scenery(width: number, height: number, image?: Backdrop | null) {
  const ctx = surface(width, height)
  if (image) {
    const scale = Math.max(width / image.width, height / image.height)
    const w = image.width * scale, h = image.height * scale
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
  } else {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, '#d6dfe9')
    gradient.addColorStop(1, '#eac6c2')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  }
  return ctx.canvas
}

function around(ctx: Context, pivot: Point, angle: number, draw: () => void) {
  ctx.save()
  ctx.translate(pivot.x, pivot.y)
  ctx.rotate(angle)
  ctx.translate(-pivot.x, -pivot.y)
  draw()
  ctx.restore()
}

export function rigPortrait(source: HTMLCanvasElement, first: Point, second: Point) {
  const { width, height } = source
  const { x, y, d, angle } = geometry(first, second)
  const dx = Math.cos(angle), dy = Math.sin(angle)
  const base = source.getContext('2d')!.getImageData(0, 0, width, height)
  const parts = Array.from({ length: 4 }, () => surface(width, height))
  const layers = parts.map(ctx => ctx.createImageData(width, height))
  const buffers = layers.map(pixels => new Uint32Array(pixels.data.buffer))
  const rgba = new Uint32Array(base.data.buffer)

  // 头颈交界和发根留出小幅重叠，轻微转动时不露出背景。
  for (let i = 0; i < rgba.length; i++) {
    if (!rgba[i]) continue
    const u = (i % width - x) / d, v = (Math.floor(i / width) - y) / d
    const side = u * dx + v * dy
    const down = v * dx - u * dy
    const chin = .94 - .38 * Math.min(1, side ** 2)
    const edge = Math.abs(side) - 1.24 - Math.max(0, down - .8) * .52
    if (down < chin + .036) buffers[1][i] = rgba[i]
    if (down >= chin - .036) {
      if (edge < .06) buffers[0][i] = rgba[i]
      if (edge >= -.06) buffers[side < 0 ? 2 : 3][i] = rgba[i]
    }
  }
  parts.forEach((ctx, i) => ctx.putImageData(layers[i], 0, 0))
  const [body, head, left, right] = parts.map(ctx => ctx.canvas)

  function skin(p: Point) {
    const samples: number[][] = []
    for (const offset of [.23, .26, .29, .32]) {
      const row = Math.round(p.y + offset * d * dx), col = Math.round(p.x - offset * d * dy)
      const i = (row * width + col) * 4
      if (row >= height || col < 0 || col >= width || base.data[i + 3] < 210) continue
      samples.push(Array.from(base.data.slice(i, i + 3)))
    }
    const rgb = samples.sort((a, b) => b[0] - a[0])[1] ?? [251, 222, 207]
    return 'rgb(' + rgb.join(',') + ')'
  }
  const eyes = [first, second].map(p => ({ ...p, color: skin(p) }))

  function eyelids(ctx: Context, motion: ReturnType<typeof pose>, settings: MotionOptions) {
    for (const eye of eyes) {
      const closed = eye.x < x ? motion.leftClosed : motion.rightClosed
      if (!closed) continue
      ctx.save()
      ctx.translate(eye.x, eye.y)
      ctx.rotate(angle)
      ctx.scale(d * (.14 + .0032 * settings.eyeWidth), d * (.09 + .0024 * settings.eyeHeight))
      // 眼角固定，闭合时上下眼睑在瞳孔下方相遇。
      const upper = -1.4 + 1.86 * closed
      const lower = 1.4 - .94 * closed
      function lid(edge: number, seam: number) {
        ctx.beginPath()
        ctx.moveTo(-1, 0)
        ctx.bezierCurveTo(-.78, edge, .78, edge, 1, 0)
        ctx.bezierCurveTo(.78, seam, -.78, seam, -1, 0)
        ctx.fill()
      }
      ctx.fillStyle = eye.color
      ctx.globalAlpha = Math.min(1, closed * 4)
      lid(-1.4, upper)
      lid(1.4, lower)
      ctx.fillStyle = '#49303f'
      const tip = eye.x < x ? -1 : 1
      ctx.scale(tip, 1)
      ctx.beginPath()
      ctx.moveTo(-1, 0)
      ctx.bezierCurveTo(-.78, upper - .06, .78, upper - .16, 1, 0)
      ctx.lineTo(1.14, -.12)
      ctx.bezierCurveTo(.8, upper + .21, -.7, upper + .06, -1, 0)
      ctx.fill()
      ctx.restore()
    }
  }

  // 每一段从前一段的终点起步。靠近发根时固定，越接近发梢越滞后。
  function locks(ctx: Context, hair: HTMLCanvasElement, root: number, tip: number, side: number) {
    if (!root && !tip) return ctx.drawImage(hair, 0, 0)
    const start = Math.max(0, Math.min(height, Math.floor(y + d * (dx * .45 + side * dy * 1.24))))
    const topHeight = Math.min(height, start + 1)
    ctx.drawImage(hair, 0, 0, width, topHeight, 0, 0, width, topHeight)
    const span = height - start
    const step = Math.max(1, Math.ceil(span / 12))
    let offset = 0
    for (let top = start; top < height; top += step) {
      const length = Math.min(step, height - top)
      const t = (top + length * .5 - start) / span
      const slope = (root + (tip - root) * t) * (1 + 1.6 * t) * Math.min(1, t * 5)
      ctx.save()
      ctx.transform(1, 0, slope, 1, offset, top)
      // 相邻段多画一行，抵消头部倾斜后像素边缘的半透明细缝。
      const rows = Math.min(length + 1, height - top)
      ctx.drawImage(hair, 0, top, width, rows, 0, 0, width, rows)
      ctx.restore()
      offset += length * slope
    }
  }

  function draw(ctx: Context, time: number, settings: MotionOptions) {
    const motion = pose(time, settings)
    const { lift, tilt } = motion
    const neck = { x: x - dy * d, y: y + dx * d }
    const rise = lift * d
    ctx.save()
    ctx.translate(0, -rise)
    around(ctx, neck, tilt, () => {
      locks(ctx, left, motion.left, motion.leftTip, -1)
      locks(ctx, right, motion.right, motion.rightTip, 1)
    })
    ctx.restore()
    ctx.save()
    ctx.translate(x, height)
    ctx.scale(1 + lift * .06, 1 + rise / Math.max(d, height - neck.y))
    ctx.drawImage(body, -x, -height)
    ctx.restore()
    ctx.save()
    ctx.translate(0, -rise)
    around(ctx, neck, tilt, () => {
      ctx.drawImage(head, 0, 0)
      eyelids(ctx, motion, settings)
    })
    ctx.restore()
  }
  return { draw }
}
