import { oval, shade, type Brush } from './plush'

export type Room = { day: HTMLImageElement | null; rain: HTMLImageElement | null; wet: number }

export function backdrop(ctx: Brush, { day, rain, wet }: Room, time: number) {
  ctx.save()
  if (day && wet < 1) ctx.drawImage(day, 0, 0, 1000, 600)
  else if (!day) {
    ctx.fillStyle = '#8a5841'
    ctx.fillRect(0, 0, 1000, 600)
    ctx.fillStyle = '#df9559'
    ctx.fillRect(0, 303, 1000, 297)
  }
  if (rain && wet > 0) {
    ctx.globalAlpha = wet
    ctx.drawImage(rain, 0, 0, 1000, 600)
    ctx.globalAlpha *= .8 + .2 * Math.sin(time * 1.8)
    shade(ctx, 812, 164, 160, 145, '#ff9b322d')
    // 斜落的雨丝被窗台和绿植挡住。
    ctx.strokeStyle = '#d2edff77'
    ctx.lineWidth = .9
    ctx.beginPath()
    for (let i = 0; i < 27; i++) {
      const y = (i * 23 + time * (206 + i % 5 * 55)) % 162
      const x = i * 41 % 141 - .17 * y
      ctx.moveTo(x, y - 18)
      ctx.lineTo(x - 2, y - 6)
    }
    ctx.stroke()
  }
  if (wet < 1) {
    ctx.globalAlpha = 1 - wet
    for (let i = 0; i < 34; i++) {
      const x = 22 + i * 137 % 894 + 18 * Math.sin(time * .44 + i)
      const y = (300 + (i * 37 - time * 5) % 300) % 300
      oval(ctx, x, y, i % 3 + .4, i % 3 + .4, '#fff4ae88')
    }
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 3; i++) {
    const t = (time * .35 + i / 3) % 1
    ctx.globalAlpha = Math.sin(t * Math.PI) * .6
    shade(ctx, 898 + 10 * Math.sin(t * 7 + i), 252 - 77 * t, 9 + t * 19, 23, '#fffbec44')
  }
  ctx.restore()
}
