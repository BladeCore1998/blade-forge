import { bloom, randomSource, tau } from '../paint'
import { lighting, type Composition } from '../elaina'

// 先给暗部着色，再叠加天空反光与散景。强度为零时严格保留原图。
export function illuminate(
  ctx: CanvasRenderingContext2D, picture: Composition, width: number, height: number,
  face?: { x: number; y: number; h: number },
) {
  const { lighting: mode, intensity } = picture
  if (mode === 'natural' || !intensity) return
  const k = intensity / 100
  const { high, low } = lighting[mode]
  const moon = mode === 'moon'
  const warm = mode === 'sunset'
  const x = width * (face && picture.mirror ? .91 : .09)
  const y = height * (warm ? .38 : .09)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = k * (moon ? .69 : warm ? .35 : .18)
  const base = ctx.createLinearGradient(x, y, width - x, height)
  base.addColorStop(0, high)
  base.addColorStop(1, low)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = k * .63
  ctx.fillStyle = base
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'screen'
  const radius = Math.hypot(width, height)
  bloom(ctx, x, y, radius * .67, high, k * (moon ? .47 : .79))
  bloom(ctx, x, y, radius * .21, warm ? '#fff6b7' : '#f4faff', k * .5)
  if (mode === 'mist') {
    bloom(ctx, width * .5, height * 1.14, radius * .71, '#c1ecef', k * .78)
  }
  const random = randomSource(842)
  for (let i = 0; i < 23; i++) {
    const px = random() * width
    const py = random() * height
    const size = (.007 + random() ** 3 * .064) * Math.min(width, height)
    const fade = face ? Math.min(1, (Math.hypot(px - face.x, py - face.y) / face.h - .21) * 8) : 1
    if (fade <= 0) continue
    ctx.globalAlpha = fade * k * .26
    const disc = ctx.createRadialGradient(px, py, 0, px, py, size)
    disc.addColorStop(0, high + '62')
    disc.addColorStop(.79, high + 'af')
    disc.addColorStop(.91, high)
    disc.addColorStop(1, high + '00')
    ctx.fillStyle = disc
    ctx.beginPath()
    ctx.arc(px, py, size, 0, tau)
    ctx.fill()
  }
  ctx.restore()
}
