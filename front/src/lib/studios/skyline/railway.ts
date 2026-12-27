import { bloom, randomSource } from '../paint'
import { gradient, layer, line, type Brush, type SkyColors } from './palette'

const steel = '#080d21'

export function viaduct(colors: SkyColors) {
  const ctx = layer(1160, 97)
  ctx.translate(80, -309)
  ctx.fillStyle = steel
  ctx.fillRect(-80, 372, 1160, 11)
  ctx.fillRect(-80, 365, 1160, 1)
  ctx.fillRect(-80, 369, 1160, .7)
  for (let x = -80; x < 1080; x += 8) ctx.fillRect(x, 365, .85, 7)
  for (let x = -45; x < 1100; x += 130) {
    ctx.fillStyle = steel
    ctx.fillRect(x - 6, 381, 12, 25)
    ctx.fillRect(x - 9, 399, 18, 7)
    ctx.fillRect(x - 14, 382, 28, 5)
    line(ctx, steel, 5, x - 29, 381, x, 393)
    line(ctx, steel, 5, x + 29, 381, x, 393)
    ctx.fillRect(x, 319, 2, 55)
    ctx.fillRect(x - 13, 324, 18, 1.6)
    line(ctx, steel, 1.1, x - 12, 325, x, 334)
    line(ctx, steel, .8, x - 12, 324, x, 319)
    line(ctx, steel, .75, x - 142, 325, x - 12, 325)
    line(ctx, steel, .65, x - 142, 335, x - 12, 335)
    for (let j = -12; j < 118; j += 26) ctx.fillRect(x + j, 325, .45, 10)
    ctx.fillStyle = colors.ink[0]
    ctx.fillRect(x - 6, 388, .7, 14)
    ctx.fillRect(x + 1, 319, .6, 49)
    for (let j = 0; j < 4; j++) {
      const px = x + j * 32.5
      ctx.fillStyle = '#ffeab1'
      ctx.fillRect(px, 376, 3, 1)
      bloom(ctx, px + 1, 376, 6, '#ff7a47', .62)
      ctx.globalAlpha = 1
    }
  }
  ctx.fillStyle = colors.ink[0] + '9f'
  ctx.fillRect(-80, 372, 1160, .8)
  ctx.fillRect(-80, 381, 1160, .5)
  return ctx.canvas
}

export function express(colors: SkyColors) {
  const ctx = layer(694, 52)
  const rand = randomSource(74)
  const stripe = colors.ink[1]
  ctx.translate(27, 12)
  ctx.fillStyle = steel
  ctx.fillRect(9, 23, 617, 4)
  for (let i = 0; i < 6; i++) {
    ctx.save()
    ctx.translate(106 * i, 0)
    ctx.fillStyle = steel
    ctx.fillRect(11, 7, 80, 3)
    ctx.fillRect(10, 26, 14, 4)
    ctx.fillRect(80, 26, 14, 4)
    if (i % 2 === 1) {
      line(ctx, steel, 1, 39, 9, 47, 3)
      line(ctx, steel, 1, 47, 3, 39, -3)
      line(ctx, steel, 1.2, 33, -3, 45, -3)
    }
    ctx.beginPath()
    ctx.moveTo(1, 26)
    ctx.lineTo(i ? 1 : 5, 12)
    ctx.quadraticCurveTo(i ? 1 : 6, 9, 10, 9)
    ctx.lineTo(100, 9)
    ctx.lineTo(105, 12)
    ctx.lineTo(105, 26)
    ctx.closePath()
    ctx.fillStyle = gradient(ctx, 9, 26, ['#e0bcac', '#372f54', steel, '#61607f', '#171a35'])
    ctx.fill()
    ctx.fillStyle = stripe
    ctx.fillRect(2, 21, 102, 1.65)
    ctx.fillStyle = '#ffe6bc'
    ctx.fillRect(9, 9, 91, .65)
    for (let j = 0; j < 13; j++) {
      const x = 6 + j * 7.5
      const door = j % 4 === 2
      ctx.fillStyle = gradient(ctx, 13, 20, ['#fffddd', '#ffc371', '#e56443'])
      ctx.fillRect(x, 13, door ? 4.4 : 6.2, 6)
      if (door) {
        ctx.fillStyle = steel
        ctx.fillRect(x + 2, 12, .75, 14)
      }
      for (let p = 0; p < 2; p++) {
        if (rand() < .45) continue
        ctx.fillStyle = '#472536'
        const px = x + rand() * 3.4
        ctx.fillRect(px, 15.5, 1.3, 1.65)
        ctx.fillRect(px - .6, 17, 2.45, 2)
      }
      bloom(ctx, x + 2, 16, 6, '#ff952c', rand() * .44)
      ctx.globalAlpha = 1
    }
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'lighter'
  bloom(ctx, 3, 21, 21, '#ff8724', .88)
  bloom(ctx, 3, 21, 7, '#ffef98', .95)
  bloom(ctx, 635, 21, 11, '#ff2841', .92)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(1, 20, 4, 2)
  return ctx.canvas
}

export function traffic(ctx: Brush, train: HTMLCanvasElement, distance: number) {
  const x = 467 - distance % 1920
  ctx.drawImage(train, x, 326, 694, 52)
  if (x < -766) ctx.drawImage(train, x + 1920, 326, 694, 52)
}
