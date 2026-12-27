export type Ink = readonly [string, string, string]
type Point = { x: number; y: number }
export type Frame = {
  ctx: CanvasRenderingContext2D
  time: number
  position: Point
  seed: number
  values: number[]
}

export const tau = Math.PI * 2

// 每一帧使用相同的随机种子，暂停调色时保留原构图。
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
  ctx.arc(x, y, Math.max(.8, size * .23), 0, tau)
  ctx.fill()
}
