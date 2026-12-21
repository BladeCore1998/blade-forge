export type Ink = readonly [string, string, string]
export type Point = { x: number; y: number }
export type Frame = {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  ink: Ink
  time: number
  position: Point
  seed: number
  values: number[]
}

export const tau = Math.PI * 2

// 每一帧用相同种子定位星尘，暂停调色时保留原构图。
export function randomSource(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function bloom(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(.35, color + '65')
  gradient.addColorStop(1, color + '00')
  ctx.globalAlpha = alpha
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

export function flare(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, tint: string) {
  bloom(ctx, x, y, size, tint, .34)
  ctx.fillStyle = '#fff'
  ctx.globalAlpha = .88
  ctx.beginPath()
  ctx.moveTo(x - size, y)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * (1.5 + i * .5)
    ctx.quadraticCurveTo(x, y, x + Math.cos(a) * size, y + Math.sin(a) * size)
  }
  ctx.fill()
  ctx.fillRect(x - .8, y - .8, 1.6, 1.6)
}

export function sky(frame: Frame) {
  const { ctx, seed, width, height, time, ink } = frame
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#04050c'
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'lighter'
  const rand = randomSource(seed * 53)
  for (let i = 0; i < width * height / 520; i++) {
    const x = rand() * width, y = rand() * height
    const size = .4 + rand() ** 5 * 1.35
    if (i % 96 === 0) flare(ctx, x, y, size * 6, ink[1])
    ctx.fillStyle = i % 3 === 0 ? ink[0] : '#d0dfff'
    ctx.globalAlpha = .08 + rand() * (.48 + .18 * Math.sin(time * 2 + i))
    ctx.fillRect(x, y, size, size)
  }
  ctx.globalAlpha = 1
}
