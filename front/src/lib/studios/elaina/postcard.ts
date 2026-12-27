import { tau } from '../paint'
import type { Composition } from '../elaina'

// 邮戳与手写区使用导出画幅的像素坐标。邮戳保留纸色底，避免被深色风景吞没。
function postmark(ctx: CanvasRenderingContext2D, ink: string) {
  ctx.save()
  ctx.translate(1802, 1198)
  ctx.rotate(-.17)
  ctx.strokeStyle = ctx.fillStyle = ink
  ctx.globalAlpha = .82
  ctx.lineWidth = 3
  for (let line = -2; line <= 2; line++) {
    const y = line * 17
    ctx.beginPath()
    ctx.moveTo(-314, y)
    ctx.bezierCurveTo(-257, y - 31, -202, y + 25, -146, y)
    ctx.lineTo(-105, y - 7)
    ctx.stroke()
  }
  for (const radius of [119, 112, 77]) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, tau)
    if (radius === 119) {
      ctx.fillStyle = '#fff8e7'
      ctx.fill()
    }
    ctx.lineWidth = radius === 119 ? 5 : 2.5
    ctx.stroke()
  }
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 20px Georgia, serif'
  function curve(text: string, top: boolean) {
    Array.from(text).forEach((c, i) => {
      ctx.save()
      ctx.rotate((i - (text.length - 1) / 2) * (top ? .182 : -.224))
      ctx.fillText(c, 0, top ? -94 : 95)
      ctx.restore()
    })
  }
  curve('WANDERING WITCH', true)
  curve('AIR MAIL', false)
  for (const x of [-94, 94]) {
    ctx.beginPath()
    ctx.arc(x, 0, 4.5, 0, tau)
    ctx.fill()
  }
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.arc(28, -30, 12, 0, tau)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-64, 18)
  ctx.lineTo(-15, -38)
  ctx.lineTo(35, 18)
  ctx.moveTo(-35, -14)
  ctx.lineTo(-19, -9)
  ctx.lineTo(-11, -17)
  ctx.lineTo(3, -12)
  ctx.moveTo(14, -6)
  ctx.lineTo(25, -17)
  ctx.lineTo(63, 18)
  for (let i = 0; i < 4; i++) {
    const half = 61 - i * 10
    ctx.moveTo(-half, 19 + i * 10)
    ctx.lineTo(half, 19 + i * 10)
  }
  ctx.stroke()
  ctx.restore()
}

export function postcard(ctx: CanvasRenderingContext2D, picture: Composition) {
  const { scene, message, signature, format } = picture
  ctx.save()
  // 在插画外绘制纸边，细线在缩小和打印时都保留。
  ctx.globalCompositeOperation = 'destination-over'
  const paper = ctx.createLinearGradient(0, 0, 2000, 1400)
  paper.addColorStop(0, '#f6ead1')
  paper.addColorStop(.53, '#fffaf0')
  paper.addColorStop(1, '#f7edda')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, format.width, format.height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = scene.ink + '62'
  ctx.lineWidth = 2
  ctx.strokeRect(23, 23, 1954, 1354)
  ctx.fillStyle = scene.ink
  ctx.fillRect(78, 1203, 52, 3)
  ctx.font = 'bold 29px Georgia, serif'
  const location = picture.place.trim() || scene.location
  ctx.fillText(Array.from(location.toUpperCase()).join(' '), 151, 1214, 1110)
  ctx.fillStyle = '#3b3331'
  ctx.font = '56px KaiTi, STKaiti, "Songti SC", SimSun, serif'
  ctx.fillText(message.trim() || scene.greeting, 74, 1310, 1190)
  ctx.fillStyle = scene.ink
  ctx.textAlign = 'right'
  ctx.font = 'italic 54px "Segoe Script", "Snell Roundhand", KaiTi, Georgia, serif'
  ctx.fillText(signature.trim() || 'Elaina', 1588, 1310, 286)
  ctx.restore()

  // 邮戳跨过纸边。单独缓存这一小块，始终盖在立绘和飘落的花瓣上。
  const stamp = document.createElement('canvas')
  stamp.width = 480
  stamp.height = 280
  const ink = stamp.getContext('2d')
  if (!ink) return (target: CanvasRenderingContext2D) => postmark(target, scene.ink)
  ink.translate(-1460, -1060)
  postmark(ink, scene.ink)
  return (target: CanvasRenderingContext2D) => target.drawImage(stamp, 1460, 1060)
}
