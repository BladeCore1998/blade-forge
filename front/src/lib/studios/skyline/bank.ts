import { randomSource } from '../paint'
import { gradient, layer, line, type Brush, type SkyColors } from './palette'

const shadow = '#07091c'

function cables(ctx: Brush, rim: string) {
  ctx.save()
  ctx.translate(70, 45)
  ctx.rotate(-.026)
  ctx.fillStyle = shadow
  ctx.fillRect(-6, -10, 12, 650)
  ctx.fillRect(-8, 220, 16, 420)
  ctx.fillStyle = rim
  ctx.fillRect(5.5, -10, .75, 224)
  ctx.fillRect(7, 220, 1, 329)
  ctx.fillStyle = shadow
  for (const y of [9, 37, 118]) {
    ctx.fillRect(-37, y, 75, 4)
    for (const s of [-1, 1]) {
      line(ctx, shadow, 2, s * 29, y + 3, 0, y + 16)
      for (const j of [19, 33]) {
        ctx.fillRect(j * s - 1.5, y - 10, 3, 10)
        for (let k = 0; k < 3; k++) ctx.fillRect(j * s - 3, y - 9 + k * 3, 6, 1.6)
      }
    }
  }
  for (let i = 0; i < 14; i++) ctx.fillRect(i % 2 ? 4 : -13, i * 22 + 169, 10, 2)
  ctx.fillRect(8, 69, 20, 35)
  ctx.fillRect(6, 68, 24, 5)
  ctx.fillRect(10, 62, 4, 7)
  ctx.fillRect(20, 62, 4, 7)
  ctx.fillRect(-21, 79, 13, 17)
  ctx.fillRect(-19, 91, 43, 2)
  ctx.fillRect(-19, 82, 37, 2)
  ctx.fillStyle = '#1f1c32'
  ctx.fillRect(23, 74, 4, 29)
  for (const [x, y, cx, cy, endX, endY, size] of [
    [-33, 0, 180, 60, 702, -95, 1.7], [33, 1, 328, 57, 839, -141, 1.1],
    [33, 27, 243, 68, 653, -95, .8], [19, 28, 363, 53, 972, -171, .65],
    [-33, 108, 67, 174, 218, 213, 1], [33, 109, 124, 177, 218, 213, 1.8],
    [15, 110, 118, 163, 218, 213, .65], [-33, 26, -93, 60, -207, 62, 1.5],
    [-15, 107, -118, 174, -273, 167, 3], [24, 64, 36, 51, 17, 33, 1.6],
    [12, 101, 25, 154, -18, 117, 1.5], [-23, 107, -42, 159, 0, 150, 2],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx, cy, endX, endY)
    ctx.strokeStyle = shadow
    ctx.lineWidth = size
    ctx.stroke()
  }
  ctx.fillStyle = shadow
  ctx.fillRect(216, 208, 3, 160)
  ctx.fillRect(203, 212, 26, 2)
  ctx.fillRect(298, 269, 1.6, 93)
  ctx.fillRect(291, 271, 16, 1.5)
  line(ctx, shadow, .8, 218, 213, 299, 272)
  line(ctx, shadow, .55, 226, 213, 306, 272)
  ctx.restore()
}

function grass(ctx: Brush, colors: SkyColors, rand: () => number, x: number, y: number, h: number) {
  const tilt = (rand() - .5) * h
  const end = x + tilt
  ctx.beginPath()
  ctx.moveTo(x - 1, y)
  ctx.quadraticCurveTo(x - 4, y - h * .79, end, y - h)
  ctx.quadraticCurveTo(x - 1, y - h * .79, x + 2, y)
  ctx.fillStyle = shadow
  ctx.fill()
  if (rand() > .18) return
  for (let i = 0; i < 13; i++) {
    const u = i / 13
    ctx.beginPath()
    ctx.ellipse(end - tilt * u * .34, y - h + 16 * u, 1 + rand() * 1.6, 3, rand() - .6, 0, Math.PI * 2)
    ctx.fillStyle = rand() < .95 ? shadow : colors.ink[0] + '79'
    ctx.fill()
  }
}

export function riverbank(colors: SkyColors) {
  const ctx = layer(1160, 664)
  ctx.translate(80, 32)
  const rand = randomSource(78)
  cables(ctx, colors.ink[0])
  // 近岸的扶手在水面前逐渐延伸，留出江心的反光。
  ctx.save()
  ctx.translate(655, 538)
  ctx.rotate(-.105)
  ctx.fillStyle = shadow
  ctx.fillRect(0, 0, 450, 11)
  ctx.fillRect(5, 29, 450, 3)
  ctx.fillRect(2, 58, 450, 3)
  for (let i = 0; i < 12; i++) ctx.fillRect(i * 39, 6, 3, 164)
  for (const x of [0, 168, 343]) {
    ctx.fillRect(x, -5, 13, 177)
    ctx.fillRect(x - 2, -8, 17, 6)
  }
  ctx.fillStyle = gradient(ctx, 0, 5, [colors.ink[0], '#503247', shadow])
  ctx.fillRect(13, 0, 155, 5)
  ctx.fillRect(181, 0, 162, 5)
  ctx.restore()
  for (let i = 0; i < 1800; i++) {
    const side = rand() < .55 ? 1 : -1
    const d = rand() * (side > 0 ? 448 : 388)
    const x = side > 0 ? d - 72 : 1072 - d
    const y = 447 + (side > 0 ? 210 : 246) * (d / 424) ** .7 + rand() * 57
    grass(ctx, colors, rand, x, y, 15 + rand() ** 2 * 85)
    ctx.fillStyle = shadow
    ctx.fillRect(x - 3, y, 7, 202)
  }
  return ctx.canvas
}

const outline =
  'M-17 1 Q-22 0 -20 -5 L-16 -6 Q-18 -21 -13 -37 L-15 -36 Q-13 -40 -15 -47 '
  + 'Q-21 -50 -21 -58 L-23 -70 Q-20 -69 -14 -64 Q-10 -66 -5 -65 L3 -72 '
  + 'Q4 -63 3 -60 Q6 -54 1 -48 Q3 -42 7 -38 L5 -39 Q17 -29 18 -19 '
  + 'Q25 -5 15 0 Z'

export function cat(ctx: Brush, phase: number, rim: string) {
  const silhouette = new Path2D(outline)
  ctx.save()
  ctx.translate(725, 531)
  ctx.rotate(-.105)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(10, -5)
  const tip = Math.sin(phase * 9) * 10
  ctx.bezierCurveTo(50, -15, 22, 31, 46 + tip, 33)
  ctx.quadraticCurveTo(55 + tip, 35, 55 + tip, 27)
  ctx.lineWidth = 6
  ctx.strokeStyle = shadow
  ctx.stroke()
  ctx.fillStyle = shadow
  ctx.strokeStyle = rim
  ctx.lineWidth = 1.6
  ctx.stroke(silhouette)
  ctx.translate(.7, .5)
  ctx.fill(silhouette)
  for (let i = 0; i < 3; i++) line(ctx, shadow, .48, -17, -53, -29, -56 + i * 3)
  line(ctx, '#df4142', 2, -14, -46, 1, -47)
  ctx.restore()
}
