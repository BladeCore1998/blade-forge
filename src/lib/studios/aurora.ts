import { bloom, randomSource, type Frame } from './paint'

export function aurora({ctx, width, height, ink, time, position, values, seed}: Frame) {
  const [folds, amplitude, spread] = values as [number, number, number]
  const rand = randomSource(seed)
  const phase = (seed - 1) * 1.72 + time * .44 - (position.x - .5) * 3.1
  const color = ctx.createLinearGradient(0, 0, width, 0)
  color.addColorStop(0, ink[2])
  color.addColorStop(.24, ink[1])
  color.addColorStop(.49, ink[0])
  color.addColorStop(.72, ink[1])
  color.addColorStop(1, ink[2])
  bloom(ctx, width * .27, height * .48, height * .69, ink[1], .19)
  bloom(ctx, width * .77, height * .56, height * .78, ink[2], .28)
  ctx.strokeStyle = '#ffffff'
  const range = amplitude * .0022
  const steps = 64 + folds * 4
  const offsets = Array.from({length: steps + 1}, (_, i) => {
    const u = i / steps
    return .59 - .22 * u + (position.y - .5) * .67 * Math.exp(-((u - position.x) ** 2) * 19)
  })
  // 沿光带纵向采样，重合的线条在折叠处自然变亮。
  for (let layer = 0; layer < 2; layer++) {
    const n = layer ? 50 : 24
    for (let j = 0; j <= n; j++) {
      const depth = j / n
      const shift = (depth - .5) * spread * .018
      const trail = layer === 0 ? -.9 : 0
      ctx.beginPath()
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        const x = u * width
        const k = u * folds * 1.56 + phase + shift * 2.4 + trail
        const wave = Math.sin(k) + .49 * Math.sin(k * 1.62 - phase * 1.5 + trail + shift * .7)
        const y = height * (offsets[i]! + range * wave + shift * .21 + .05 * trail
          + .11 * Math.cos(u * 5 + phase * .7 + trail - shift * 2))
        ctx.lineTo(x, y)
      }
      const edge = j % 9 === 0
      const weight = .4 + .6 * Math.sin(depth * Math.PI)
      ctx.globalAlpha = (layer ? 1 : .45) * weight * (edge ? .54 : .15 + .26 * rand())
      ctx.lineWidth = edge ? 1.25 : .92
      ctx.stroke()
      if (j % 7 === 0) {
        ctx.globalAlpha = .085 * weight
        ctx.lineWidth = 19
        ctx.stroke()
      }
    }
  }
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = .94
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, height)
}
