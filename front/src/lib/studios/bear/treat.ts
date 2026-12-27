import { randomSource, tau } from '../paint'
import { bites, ease, type Pose } from './motion'
import { oval, shade, type Brush } from './plush'

export type Point = { x: number; y: number }
export const plate = { x: 942, y: 381 }

function cookie(ctx: Brush, bitten: boolean) {
  ctx.save()
  shade(ctx, 0, 7, 59, 55, '#401807b3')
  if (bitten) {
    ctx.beginPath()
    ctx.rect(-50, -50, 100, 100)
    ctx.moveTo(17, -36)
    ctx.arc(-6, -36, 23, 0, tau)
    ctx.clip('evenodd')
  }
  oval(ctx, 0, 3, 38, 37, '#8f4118')
  const baked = ctx.createRadialGradient(-9, -11, 4, 0, 0, 39)
  baked.addColorStop(0, '#ffdc8c')
  baked.addColorStop(.77, '#efa44b')
  baked.addColorStop(.91, '#fac778')
  baked.addColorStop(1, '#aa501b')
  oval(ctx, 0, 0, 38, 37, baked)
  const rand = randomSource(133)
  for (let i = 0; i < 95; i++) {
    const r = Math.sqrt(rand()) * 35, a = tau * rand()
    oval(ctx, r * Math.cos(a), r * Math.sin(a), rand() * 2, 1.1, i % 2 ? '#95400355' : '#fff3b096')
  }
  for (const [x, y] of [[-24, -9], [1, -23], [20, -10], [-4, -3], [3, 23], [-19, 15], [22, 12]]) {
    oval(ctx, x, y + 2, 6, 5, '#b46126')
    oval(ctx, x, y, 5, 5, '#53230e')
    oval(ctx, x - 1, y - 2, 2.7, 1.6, '#aa6743')
  }
  ctx.restore()
}

export function treat(ctx: Brush, p: Pose, drag: Point | null, position: Point, mouth: Point, tossed: boolean) {
  if (drag) {
    ctx.save()
    ctx.translate(drag.x, drag.y)
    ctx.rotate(-.24)
    cookie(ctx, false)
    ctx.restore()
    return
  }
  if (p.action !== 'snack' && !p.snack) return
  const t = p.snackPhase
  if (t < .69) {
    const size = (tossed ? ease(t * 34) : 1) * (1 - .12 * ease((t - bites[0]) * 15))
      * (1 - ease((t - bites[1] + .017) * 20)) * (p.action === 'snack' ? 1 : p.snack)
    ctx.save()
    ctx.translate(position.x, position.y)
    ctx.rotate((tossed ? -1.42 : -.24) * (1 - ease(t / .195)) + .15 * p.nibble)
    ctx.scale(size, size)
    cookie(ctx, t > bites[0])
    ctx.restore()
  }
  for (const bite of bites) {
    const fall = (t - bite) * 5
    if (fall < 0 || fall >= 1) continue
    ctx.save()
    ctx.globalAlpha = (1 - fall ** 2) * p.snack
    for (let i = 0; i < 8; i++) {
      const x = mouth.x + (i - 3.5) * (4 + 22 * fall)
      const y = mouth.y + 4 + 200 * fall ** 2 - (i % 4 + 1) * 30 * fall
      oval(ctx, x, y, i % 3 + 1.5, 2.6, i % 3 ? '#ffce70' : '#572714')
    }
    ctx.restore()
  }
}
