import { oval, shade, type Brush, type Plush } from './plush'
import { ease, type Pose } from './motion'

function brow(ctx: Brush, side: number, p: Pose) {
  const weight = p.confused + p.angry + p.surprised + p.sad
  if (!weight) return
  ctx.save()
  ctx.globalAlpha *= weight
  ctx.scale(side, 1)
  const y = -28 - 10 * p.surprised + side * 9 * p.confused + 6 * p.angry - 3 * p.sad
  const slope = 10 * p.angry - 8 * p.sad + 4 * side * p.confused
  ctx.beginPath()
  ctx.moveTo(-16, y + slope)
  ctx.quadraticCurveTo(0, y - 4 - 13 * (p.confused + p.surprised), 15, y - slope)
  ctx.lineWidth = 10
  ctx.strokeStyle = '#82463255'
  ctx.stroke()
  ctx.lineWidth = 6 + 2 * p.angry
  ctx.strokeStyle = '#613021'
  ctx.stroke()
  ctx.restore()
}

function teardrop(ctx: Brush, p: Pose) {
  ctx.save()
  ctx.globalAlpha *= p.tear
  ctx.translate(-6, 16 + 24 * p.tearFall)
  ctx.scale(p.tear, p.tear)
  shade(ctx, 2, 10, 14, 14, '#67322687')
  const water = ctx.createLinearGradient(0, -8, 0, 15)
  water.addColorStop(0, '#f7fcffef')
  water.addColorStop(.7, '#74bde6f0')
  water.addColorStop(1, '#daf8ff')
  ctx.beginPath()
  ctx.moveTo(0, -10)
  ctx.bezierCurveTo(-4, -3, -11, 3, -8, 11)
  ctx.bezierCurveTo(-5, 20, 11, 16, 8, 6)
  ctx.quadraticCurveTo(7, 1, 0, -10)
  ctx.fillStyle = water
  ctx.fill()
  oval(ctx, -3, 5, 2.5, 3.5, '#fff')
  ctx.restore()
}

function eye(ctx: Brush, side: number, p: Pose) {
  ctx.save()
  const turn = side * p.lookX / 166
  ctx.translate(side * (68 - 5 * turn * turn), 12)
  ctx.scale(1 - turn * .25, 1 - turn * .08)
  shade(ctx, 0, 1, 32, 34, '#512014c9')
  shade(ctx, side * 31, 32, 43 + 9 * p.pet, 28 + 7 * p.chew, '#fc7059cb')
  shade(ctx, side * 31, 32, 34, 23, '#ff91769d')
  if (p.angry || p.laugh) {
    ctx.save()
    ctx.globalAlpha = .65 * p.angry + .35 * p.huff + .43 * p.laugh
    shade(ctx, side * 31, 31, 57, 36, '#fa4035e6')
    ctx.restore()
  }
  brow(ctx, side, p)
  const lid = ease((p.closed - .55) / .45)
  if (lid > 0) {
    ctx.beginPath()
    const arc = p.nap > .5 || p.sad > .5 ? 17 : -21 - 7 * p.giggle
    ctx.moveTo(-15, 2)
    ctx.quadraticCurveTo(0, 2 + (arc - 2) * lid, 15, 2)
    ctx.strokeStyle = '#43211b'
    ctx.lineWidth = 6
    ctx.globalAlpha = lid
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  if (lid < 1) {
    ctx.save()
    ctx.translate(p.pupilX * (1 - lid), p.pupilY * (1 - lid))
    const size = 1 + .24 * p.surprised + .095 * p.sad - side * .08 * p.confused
    ctx.scale(size, size * (1 - ease(p.closed)))
    const glass = ctx.createRadialGradient(3, 3, 1, 0, 0, 18)
    glass.addColorStop(0, '#120b0c')
    glass.addColorStop(.58, '#211210')
    glass.addColorStop(.85, '#563021')
    glass.addColorStop(1, '#251210')
    oval(ctx, 0, 0, 16, 18, glass)
    shade(ctx, -4, -9, 14, 8, '#eccaa779')
    oval(ctx, -5, -7, 4.8, 5.2, '#fffcf1')
    oval(ctx, 4, -10, 1.8, 2, '#fff9e1')
    oval(ctx, 5, 10, 3, 1.7, '#f8c7959c')
    if (p.sad) {
      ctx.globalAlpha *= p.sad
      oval(ctx, 0, 11, 10, 4.5, '#aed8ff9c')
      oval(ctx, 5, 8, 3.3, 2.7, '#fff9f2')
    }
    ctx.restore()
  }
  if (side < 0 && p.tear) teardrop(ctx, p)
  ctx.restore()
}

function mouth(ctx: Brush, p: Pose) {
  const pout = p.angry + p.sad
  const round = p.surprised + .65 * p.confused
  const open = p.smile * (1 - pout - p.confused - p.surprised) + round
  const width = 11 + p.laugh * 8 + p.surprised * 2 - p.confused * 3
  const height = (11 + 5 * p.laugh + 3 * p.surprised) * open
  const center = 12 + 5 * open - p.confused * 2
  ctx.strokeStyle = '#49231c'
  ctx.lineWidth = 4.5
  if (open > .05) {
    oval(ctx, 0, center, width, height, '#49231c')
    oval(ctx, 0, center + .49 * height, width * .63, .35 * height, '#ff9481')
  }
  ctx.beginPath()
  ctx.moveTo(0, -4)
  ctx.lineTo(0, 6)
  ctx.stroke()
  ctx.save()
  ctx.globalAlpha *= 1 - p.surprised - .8 * p.confused
  const corner = 6 + 14 * pout + 3 * p.sniff
  const bend = 16 - 11 * pout
  ctx.beginPath()
  for (const side of [-1, 1]) {
    ctx.moveTo(0, 6)
    ctx.bezierCurveTo(side * 5, bend, side * 16, bend, side * (21 + 4 * p.laugh), corner)
  }
  ctx.stroke()
  ctx.restore()
}

export function face(ctx: Brush, fur: Plush, p: Pose) {
  fur.head(ctx)
  ctx.save()
  ctx.translate(p.lookX, p.lookY)
  for (const side of [-1, 1]) eye(ctx, side, p)
  ctx.translate(p.lookX * .21, 54 + .2 * p.lookY + 3 * p.chew)
  ctx.scale(1 + .07 * p.chew + .12 * p.angry + .07 * p.huff, 1 - .05 * p.chew - .08 * p.dip)
  shade(ctx, 3, 11, 78, 60, '#692605ed')
  fur.muzzle(ctx)
  mouth(ctx, p)
  shade(ctx, 2, -7, 30, 19, '#8e513bd6')
  const nose = ctx.createLinearGradient(0, -26, 0, -2)
  nose.addColorStop(0, '#89503c')
  nose.addColorStop(.5, '#51271e')
  nose.addColorStop(1, '#311614')
  ctx.fillStyle = nose
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(-11, 0, -31, -23, -12, -24)
  ctx.bezierCurveTo(32, -29, 19, -6, 3, 0)
  ctx.fill()
  oval(ctx, -7, -19, 5, 2.2, '#ffd8bb9e')
  ctx.restore()
}

// 格纹布结和金色纽扣跟着领口运动。
export function bow(ctx: Brush) {
  ctx.save()
  ctx.rotate(-.09)
  shade(ctx, 2, 8, 90, 47, '#5e1c09d9')
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    ctx.beginPath()
    ctx.moveTo(0, -6)
    ctx.bezierCurveTo(44, -32, 59, -39, 59, -6)
    ctx.bezierCurveTo(65, 35, 52, 33, 2, 12)
    ctx.closePath()
    ctx.clip()
    const ribbon = ctx.createLinearGradient(0, -30, 0, 29)
    ribbon.addColorStop(0, '#ff9071')
    ribbon.addColorStop(.25, '#e34132')
    ribbon.addColorStop(.47, '#a3171b')
    ribbon.addColorStop(.66, '#ea4d3c')
    ribbon.addColorStop(1, '#901720')
    ctx.fillStyle = ribbon
    ctx.fillRect(0, -33, 65, 70)
    ctx.rotate(-.18)
    ctx.fillStyle = '#ffe7bf68'
    for (let i = -3; i < 6; i++) {
      ctx.fillRect(0, i * 14, 72, 5)
      ctx.fillRect(i * 14, -40, 5, 94)
    }
    shade(ctx, 6, 0, 41, 13, '#63090fed')
    ctx.restore()
  }
  oval(ctx, 0, 2, 19, 19, '#9b2220')
  const brass = ctx.createRadialGradient(-6, -8, 1, 0, 0, 16)
  brass.addColorStop(0, '#fffad2')
  brass.addColorStop(.41, '#ffcb4e')
  brass.addColorStop(.81, '#c16317')
  brass.addColorStop(1, '#ffde79')
  oval(ctx, 0, 0, 15, 15, brass)
  for (const x of [-4, 4]) oval(ctx, x, 0, 2, 2.6, '#954611')
  ctx.restore()
}
