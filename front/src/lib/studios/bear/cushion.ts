import { randomSource, tau } from '../paint'

export const cushionHome = { x: 226, y: 435 }

// 用同一条轮廓放样针织面、短绒和边缘的锁针。u 是心形横向的归一化坐标。
function section(u: number) {
  const x = Math.sqrt(u * u + .003)
  const edge = Math.sqrt(Math.max(0, 1 - u * u))
  const top = -17 - 43 * Math.sqrt(Math.max(0, 1 - ((x - .46) / .5415) ** 2))
  const bottom = -17 + 84 * edge * (1 - .42 * x - .22 * x * x)
  return { center: (bottom + top) / 2, radius: (bottom - top) / 2 }
}

export function knitCushion() {
  const canvas = document.createElement('canvas')
  canvas.width = 332
  canvas.height = 292
  const ctx = canvas.getContext('2d')!
  const rand = randomSource(196)
  const image = ctx.createImageData(canvas.width, canvas.height)
  const data = image.data
  for (let i = 0; i < canvas.width; i++) {
    const u = (i - 166) / 150
    if (Math.abs(u) >= 1) continue
    const { center, radius } = section(u)
    for (let j = 0; j < canvas.height; j++) {
      const y = (j - 146) / 2
      const v = (y - center) / radius
      if (Math.abs(v) >= 1) continue
      const z = Math.sqrt((1 - u * u) * (1 - v * v))
      const thread = Math.cos((y - 1.6 * Math.abs((i % 10) / 5 - 1)) * 2.1)
      const light = .62 * z - .36 * v - .21 * u
      const wool = 11 * thread + (rand() + rand() - 1) * 46
      const pixel = (j * canvas.width + i) * 4
      data[pixel] = 157 + light * 124 + wool
      data[pixel + 1] = 10 + light * 71 + wool
      data[pixel + 2] = 37 + light * 58 + wool
      data[pixel + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  ctx.translate(166, 146)
  ctx.scale(2, 2)
  ctx.lineCap = 'round'
  function edge(a: number) {
    const u = Math.sin(a)
    const { center, radius } = section(u)
    return [75 * u, center + (Math.cos(a) > 0 ? -radius : radius)] as const
  }
  for (let n = 0; n < 2800; n++) {
    const [x, y] = edge(rand() * tau)
    ctx.beginPath()
    ctx.moveTo(x * .98, y * .98)
    ctx.lineTo(x * 1.024 + rand() * 3 - 1.5, y * 1.025 + rand() * 3 - 1.5)
    ctx.lineWidth = .55
    ctx.strokeStyle = rand() > .65 ? '#ffb49a88' : y < 0 ? '#e94154ce' : '#971328bd'
    ctx.stroke()
  }

  ctx.save()
  ctx.scale(.9, .88)
  ctx.beginPath()
  for (let n = 0; n < 256; n++) ctx.lineTo(...edge(n / 256 * tau))
  ctx.closePath()
  ctx.setLineDash([4.2, 5.3])
  ctx.strokeStyle = '#8a0b288c'
  ctx.lineWidth = 3.4
  ctx.stroke()
  ctx.translate(0, -1)
  ctx.strokeStyle = '#ffeac9'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.restore()
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  ctx.translate(0, 7)
  ctx.beginPath()
  for (let n = 0; n < 256; n++) ctx.lineTo(...edge(n / 256 * tau))
  ctx.closePath()
  const welt = ctx.createLinearGradient(-75, 0, 75, 0)
  welt.addColorStop(0, '#bf2344')
  welt.addColorStop(.6, '#840d28')
  welt.addColorStop(1, '#620e27')
  ctx.fillStyle = welt
  ctx.fill()
  ctx.restore()

  // 软布贴花和扣眼，呼应桌上杯子的雏菊。
  ctx.translate(-2, -3)
  for (let i = 0; i < 8; i++) {
    ctx.rotate(tau / 8)
    const cotton = ctx.createLinearGradient(-5, 0, 5, 0)
    cotton.addColorStop(0, '#d78561')
    cotton.addColorStop(.54, '#fff9d9')
    cotton.addColorStop(1, '#ffcb9f')
    ctx.fillStyle = cotton
    ctx.beginPath()
    ctx.ellipse(0, -13, 4.8, 10, 0, 0, tau)
    ctx.fill()
  }
  const brass = ctx.createRadialGradient(-3, -4, 1, 0, 0, 10)
  brass.addColorStop(0, '#fff4b2')
  brass.addColorStop(.55, '#ffc445')
  brass.addColorStop(1, '#a94212')
  ctx.fillStyle = brass
  ctx.beginPath()
  ctx.arc(0, 0, 9.8, 0, tau)
  ctx.fill()
  for (const x of [-2.8, 2.8]) {
    ctx.fillStyle = '#943201'
    ctx.beginPath()
    ctx.arc(x, 0, 1.6, 0, tau)
    ctx.fill()
  }
  return canvas
}
