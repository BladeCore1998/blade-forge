import { bloom, flare, tau, type Frame, type Point } from './paint'

export type Stroke = Point[]

function trace(ctx: CanvasRenderingContext2D, line: Stroke, color: string, width: number, opacity: number) {
  ctx.beginPath()
  for (const {x, y} of line) ctx.lineTo(x, y)
  if (line.length === 1) ctx.lineTo(line[0]!.x + .1, line[0]!.y)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.globalAlpha = opacity
  ctx.stroke()
}

// 只记录一次笔迹，再围绕中心旋转、镜像出每片花瓣。
export function kaleidoscope(frame: Frame, strokes: Stroke[], pattern: boolean) {
  const {ctx, width, height, values, ink, seed} = frame
  const [count, pen, curl] = values as [number, number, number]
  const angle = tau / count
  const size = Math.min(width, height) / 600
  ctx.translate(width / 2, height / 2)
  ctx.scale(size, size)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (pattern) {
    bloom(ctx, 0, 0, 386, ink[2], .22)
    bloom(ctx, 0, 0, 192, ink[1], .18)
  }
  const petals: Stroke[] = []
  if (pattern) {
    for (let j = 0; j < 28; j++) {
      const layer = Math.floor(j / 7), t = j % 7 / 7
      const length = (259 - layer * 55) * (1 - t * .28)
      const line: Stroke = []
      for (let i = 0; i <= 80; i++) {
        const u = i / 80
        const radius = 19 + (length - 5) * Math.sin(u * Math.PI) ** .91 + t * 28 * Math.cos(u * Math.PI) ** 2
        const a = angle * (layer * .5 + (u - .5) * (1.28 + .54 * t)
          + Math.sin(u * tau + t * .72 + seed * .59) * .14 + .12 * Math.sin(u * tau * 2 + seed))
        line.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius })
      }
      petals.push(line)
    }
  }
  for (let i = 0; i < count; i++) {
    ctx.save()
    ctx.rotate(angle * i - Math.PI / 2 + curl * Math.PI / 180)
    if (pattern) {
      flare(ctx, 281, 0, 10, ink[0])
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = ink[j % 3]!
        ctx.globalAlpha = .87
        ctx.beginPath()
        ctx.arc(255 - j * 11, 0, 2.3 - j * .32, 0, tau)
        ctx.fill()
      }
    }
    for (const sign of [1, -1]) {
      ctx.scale(1, sign)
      petals.forEach((petal, j) => {
        const color = ink[(Math.floor(j / 7) + 1) % 3]!
        if (j % 7 === 0) trace(ctx, petal, color, pen * 4, .062)
        trace(ctx, petal, j % 7 ? color : ink[0], pen * (j % 7 ? .44 : .7), (j % 7 ? .27 : .68) / Math.sqrt(pen / 2))
      })
      strokes.forEach((stroke, j) => {
        const color = ink[j % 3]!
        trace(ctx, stroke, color, pen * 4, .13)
        trace(ctx, stroke, color, pen, .95)
      })
    }
    ctx.restore()
  }
  if (pattern) bloom(ctx, 0, 0, 24, ink[0], .85)
}

export function brushPoint(x: number, y: number, width: number, height: number, curl: number): Point {
  const angle = Math.PI / 2 - curl * Math.PI / 180
  const dx = x - width / 2, dy = y - height / 2
  const scale = 600 / Math.min(width, height)
  return {
    x: (dx * Math.cos(angle) - dy * Math.sin(angle)) * scale,
    y: (dx * Math.sin(angle) + dy * Math.cos(angle)) * scale,
  }
}
