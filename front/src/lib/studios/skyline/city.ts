import { bloom, randomSource } from '../paint'
import { gradient, layer, line, type Brush, type SkyColors } from './palette'
import { sunX } from './sky'

const towerX = 614
const beacon = '#ff4c43'

function tower(ctx: Brush, colors: SkyColors) {
  ctx.save()
  ctx.translate(towerX, 74)
  const steel = '#392443'
  const gold = colors.ink[0]
  const neon = colors.ink[1]
  line(ctx, steel, 1.3, 0, 0, 0, 124)
  for (let i = 0; i < 16; i++) {
    const w = 1.6 + i * .35
    ctx.fillStyle = i % 2 ? steel : '#ffe4bb'
    ctx.fillRect(-w / 2, 18 + i * 5, w, 5)
  }
  for (const y of [30, 64, 78, 87, 93]) {
    ctx.fillStyle = steel
    ctx.fillRect(-3.6, y, 7.2, 1.5)
  }
  // 上细下宽的钢架，观察台上下的横梁间距随塔身变化。
  const radius = (h: number) => 4 + h * .028 + 54 * (h / 224) ** 4
  let prev = 0
  for (let i = 1; i <= 22; i++) {
    const h = 4.3 * i + .27 * i * i
    const a = radius(prev), b = radius(h)
    const y = 93 + prev, end = 93 + h
    for (const sign of [-1, 1]) {
      line(ctx, steel, i > 11 ? 3.6 : 2.1, sign * a, y, sign * b, end)
      line(ctx, sign === 1 ? neon : gold, 1.15, sign * a - 1, y, sign * b - 1, end)
      line(ctx, steel, 1, sign * a, y, -sign * b, end)
      line(ctx, neon, .6, sign * a, y, 0, end)
      line(ctx, steel, .76, sign * a * .67, y, sign * b * .67, end)
    }
    line(ctx, steel, 1.45, -b, end, b, end)
    line(ctx, gold, .6, -b, end - .75, b, end - .75)
    prev = h
  }
  for (const [y, w] of [[104, 10], [179, 21], [192, 17]]) {
    ctx.fillStyle = steel
    ctx.fillRect(-w, y, 2 * w, 9)
    ctx.fillRect(-w + 3, y - 3, 2 * w - 6, 15)
    ctx.fillStyle = gold
    ctx.fillRect(-w, y, 2 * w, 1)
    ctx.fillRect(-w, y + 7, 2 * w, 1.6)
    for (let x = -w + 1; x < w; x += 2.7) ctx.fillRect(x, y + 2.5, 1.75, 3)
    bloom(ctx, 0, y + 4, w * 1.95, neon, .36)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

function block(ctx: Brush, colors: SkyColors, rand: () => number, x: number, y: number, w: number, depth: number) {
  const [gold, pink] = colors.ink
  const near = depth > .7
  const high = y < 259
  const dark = near ? '#090f2a' : colors.shore
  const top = near ? colors.shore : colors.ink[2]
  const seam = x + w * (x < sunX ? .7 : .29)
  const left = x < sunX ? seam : x
  const right = x < sunX ? x + w : seam
  const edge = x < sunX ? x + w : x
  ctx.fillStyle = gradient(ctx, y, 406, [top, dark, '#101330'])
  ctx.fillRect(x, y, w, 406 - y)
  ctx.fillStyle = dark + 'ad'
  ctx.fillRect(x, y, w, 406 - y)
  ctx.fillStyle = gradient(ctx, y, 397, [colors.haze + '99', pink + '2d', dark + '00'])
  ctx.fillRect(left, y, right - left, 406 - y)
  ctx.fillStyle = dark
  ctx.fillRect(x + w * .17, y - 2, w * .62, 3)
  for (let j = 0; j < w / 6; j++) {
    const roof = x + rand() * (w - 3), h = 1 + rand() * 6
    ctx.fillRect(roof, y - h, 1 + rand() * w * .14, h)
  }
  if (high || rand() < .3) {
    const mast = x + w * (.18 + .6 * rand()), h = 7 + rand() * w * .62
    ctx.fillRect(mast, y - h, .9, h)
    ctx.fillRect(mast - 2, y - h * .4, 4, h * .4)
    ctx.fillStyle = '#ffc8af'
    ctx.fillRect(mast - .3, y - h, 1.4, 1.5)
    bloom(ctx, mast, y - h, 5.8, beacon, .86)
    ctx.globalAlpha = 1
  }
  const pitch = (2 + rand() * 2.9) * depth
  const floor = (3.4 + rand() * 2.1) * depth
  const vertical = rand() > .48
  const tint = rand() < .56 ? '#82ccff' : gold
  for (let col = x + 1; col < x + w - pitch; col += pitch) {
    ctx.fillStyle = rand() < .33 ? '#050b2b50' : '#929cff17'
    ctx.fillRect(col, y, pitch * .67, 406 - y)
  }
  for (let row = y + 3; row < 403; row += floor) {
    const lit = rand() ** 2 * .7 + .06
    ctx.fillStyle = vertical ? '#080f222f' : '#08092389'
    ctx.fillRect(x, row - 1, w, floor * .34)
    for (let col = x + 1; col < x + w - pitch; col += pitch) {
      const intensity = rand()
      if (intensity > lit && intensity > .16) continue
      ctx.globalAlpha = rand() ** 2 * .8 + .12
      ctx.fillStyle = rand() < .2 ? '#ffecbc' : tint
      ctx.fillRect(col, row, pitch * (vertical ? .52 : .88), floor * (vertical ? .65 : .32))
    }
    ctx.globalAlpha = 1
  }
  ctx.fillStyle = gold + '99'
  ctx.fillRect(edge, y, .65, (405 - y) * rand())
  if (high || (near && rand() < .38)) {
    const accent = rand() > .5 ? pink : tint
    ctx.fillStyle = accent
    ctx.fillRect(x, y, w, .9)
    ctx.fillRect(seam, y, 1.2, (400 - y) * (.3 + rand() * .67))
    for (let j = 0; j < 3; j++) {
      ctx.fillRect(x + w * .1, y + 3 * j + 3, w * .4, .7)
    }
    bloom(ctx, seam, y, 12, accent, .38)
    ctx.globalAlpha = 1
  }
}

export function metropolis(colors: SkyColors, seed: number) {
  const ctx = layer(1160, 406)
  ctx.translate(80, 0)
  const rand = randomSource(seed * 643)
  for (let depth = 0; depth < 4; depth++) {
    if (depth === 2) tower(ctx, colors)
    for (let x = -83; x < 1080;) {
      const side = Math.min(1, Math.abs(x - sunX) / 368)
      const w = 5 + depth * 2.8 + rand() * (12 + depth * 8)
      let y = 311 + depth * 20 - side ** 1.6 * (38 + rand() * 118) - rand() * 39
      if (depth === 3) y = 382 - rand() * (32 + side * 44)
      block(ctx, colors, rand, x, y, w, .41 + depth * .22)
      x += w * (.82 + rand() * .42)
    }
    if (depth === 1) {
      for (const [x, y, w] of [[98, 170, 42], [184, 213, 37], [227, 252, 24], [717, 210, 40], [833, 142, 39], [872, 173, 25]]) {
        block(ctx, colors, rand, x, y, w, .88)
      }
    }
    ctx.globalCompositeOperation = 'source-atop'
    ctx.globalAlpha = [.84, .36, .13, 0][depth]
    ctx.fillStyle = gradient(ctx, 160, 407, [colors.ink[2], colors.haze, colors.ink[0]])
    ctx.fillRect(-80, 0, 1160, 406)
    bloom(ctx, sunX, 317, 277, colors.light, [.8, .6, .34, .19][depth])
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.fillStyle = '#0b0f29'
  ctx.fillRect(-80, 395, 1160, 11)
  for (let i = 0; i < 670; i++) {
    const x = rand() * 1160 - 80, y = 388 + rand() * 14
    const tint = rand() < .66 ? '#ffe6ac' : '#73dfff'
    ctx.fillStyle = tint
    ctx.fillRect(x, y, .5 + rand() * 2.2, rand() * 1.8)
    bloom(ctx, x, y, 2 + rand() * 6, tint, rand() * .48)
    ctx.globalAlpha = 1
  }
  return ctx.canvas
}

export function beacons(ctx: Brush, phase: number) {
  ctx.globalCompositeOperation = 'lighter'
  for (const [x, y] of [[towerX, 74], [towerX - 10, 178], [towerX + 10, 178], [towerX - 21, 253], [towerX + 21, 253]]) {
    const strength = .4 + .6 * Math.max(0, Math.cos(19 * phase + y * .02)) ** 4
    bloom(ctx, x, y, 11, beacon, strength)
    ctx.fillStyle = '#ffe1be'
    ctx.globalAlpha = 1
    ctx.fillRect(x - .9, y - .9, 1.8, 1.8)
  }
  ctx.globalCompositeOperation = 'source-over'
}
