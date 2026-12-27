import { randomSource, tau } from '../paint'
import { knitCushion } from './cushion'

export type Brush = CanvasRenderingContext2D

export function oval(ctx: Brush, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, 0, 0, tau)
  ctx.fill()
}

export function shade(ctx: Brush, x: number, y: number, w: number, h: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  const g = ctx.createRadialGradient(0, 0, .08, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

// 按球面法线梳理毛束。由轮廓向中心绘制，近处纤维盖住远处的毛根。
// 光照、毛流、缝线只在建模时计算一次，逐帧只更新关节和表情。
type Coat = 'honey' | 'milk' | 'rose'
const tones = {
  honey: [[103, 48, 25], [213, 135, 67], [255, 227, 168]],
  milk: [[162, 96, 57], [255, 225, 177], [255, 255, 239]],
  rose: [[127, 55, 37], [224, 131, 96], [255, 209, 164]],
}

function plush(w: number, h: number, length: number, coat: Coat = 'honey', seam = false) {
  const rand = randomSource(w * 73 + h)
  const canvas = document.createElement('canvas')
  const scale = 2
  const width = canvas.width = (w + length * 2) * scale * 2
  const height = canvas.height = (h + length * 2) * scale * 2
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const pixels = image.data
  const [dark, mid, light] = tones[coat]
  const palette = Array.from({ length: 256 }, (_, i) => {
    const a = i < 128 ? dark : mid, b = i < 128 ? mid : light
    return a.map((c, j) => c + (b[j] - c) * (i % 128) / 127)
  })
  const count = Math.ceil(w * h * 7)
  for (let i = 0; i < count; i++) {
    const z = i / count
    const r = Math.sqrt(1 - z * z), angle = tau * rand()
    const nx = r * Math.cos(angle), ny = r * Math.sin(angle)
    const x = w * nx * (1 + (seam ? ny * .085 : 0)), y = h * ny
    const curl = Math.sin(x * .24 + Math.sin(y * .37)) * Math.cos(y * .32 + x * .13)
    const tuft = Math.sin(x * .78 - y * .34 + curl) * Math.cos(y * .71 + curl)
    const depth = seam ? Math.exp(-Math.abs(x + 1.8 * Math.sin(y * .05)) * .55) : 0
    const sun = .42 * z - .49 * nx - .72 * ny
    const rim = (1 - z) ** 4 * (1.2 - nx - ny)
    const luminance = 86 + 102 * sun + rim * 50 + 22 * ny ** 4
      + 15 * curl + 16 * tuft - depth * 57 + (rand() + rand() - 1) * 63
    const size = length * scale * (.5 + rand() * .64 + curl * .18)
    const dx = size * (nx * .87 + curl * .39 + (rand() - .5) * .58)
    const dy = size * (ny * .84 + z * .52 + tuft * .34 + (rand() - .5) * .49)
    const bend = size * (rand() - .5) * 1.7
    const steps = Math.ceil(Math.abs(dx) + Math.abs(dy) + Math.abs(bend) + 1)
    const x0 = width / 2 + x * scale, y0 = height / 2 + y * scale
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      const u = Math.floor(x0 + dx * t + bend * t * (1 - t))
      const v = Math.floor(y0 + dy * t - bend * .5 * t * (1 - t))
      const offset = (u + v * width) * 4
      const ink = palette[Math.max(0, Math.min(255, Math.floor(luminance + 47 * t - 20)))]
      const blend = pixels[offset + 3] ? .57 : 1
      for (let c = 0; c < 3; c++) pixels[offset + c] += blend * (ink[c] - pixels[offset + c])
      pixels[offset + 3] = Math.min(255, pixels[offset + 3] + 192 - 80 * t)
    }
  }
  ctx.putImageData(image, 0, 0)
  // 薄绒之间露出的底布。
  ctx.globalCompositeOperation = 'destination-over'
  const cloth = ctx.createLinearGradient(width * .3, 0, width * .7, height)
  cloth.addColorStop(0, 'rgb(' + light.join(',') + ')')
  cloth.addColorStop(.53, 'rgb(' + mid.join(',') + ')')
  cloth.addColorStop(1, 'rgb(' + dark.join(',') + ')')
  oval(ctx, width / 2, height / 2, w * scale, h * scale, cloth)
  return canvas
}

export function createPlush() {
  let wet = 0
  // 雨夜保留同一根绒毛的明暗纹理，叠加窗边冷光和蘑菇灯的暖色反光。
  function texture(sun: HTMLCanvasElement) {
    const { width, height } = sun
    let lamp: HTMLCanvasElement | undefined
    return (target: Brush, x = 0, y = 0) => {
      if (wet > 0 && !lamp) {
        lamp = document.createElement('canvas')
        lamp.width = width
        lamp.height = height
        const shade = lamp.getContext('2d')!
        shade.drawImage(sun, 0, 0)
        shade.globalCompositeOperation = 'source-atop'
        const light = shade.createLinearGradient(0, 0, width, 0)
        light.addColorStop(.06, '#7573ee92')
        light.addColorStop(.29, '#492e6266')
        light.addColorStop(.62, '#60243932')
        light.addColorStop(.82, '#ff752521')
        light.addColorStop(.96, '#ffbf4f99')
        shade.fillStyle = light
        shade.fillRect(0, 0, width, height)
      }
      const alpha = target.globalAlpha
      if (wet < 1) target.drawImage(sun, x - width / 4, y - height / 4, width / 2, height / 2)
      if (lamp && wet > 0) {
        target.globalAlpha = alpha * wet
        target.drawImage(lamp, x - width / 4, y - height / 4, width / 2, height / 2)
        target.globalAlpha = alpha
      }
    }
  }
  const part = (...shape: Parameters<typeof plush>) => texture(plush(...shape))
  return {
    light(value: number) { wet = value },
    cushion: texture(knitCushion()),
    head: part(166, 134, 10, 'honey', true),
    ear: part(55, 55, 9),
    inner: part(34, 34, 4, 'rose'),
    muzzle: part(53, 42, 4, 'milk'),
    body: part(113, 118, 9),
    belly: part(80, 73, 6, 'milk'),
    arm: part(39, 39, 7),
    paw: part(42, 46, 7),
    foot: part(62, 66, 8),
    sole: part(44, 48, 4, 'milk'),
    pad: part(23, 17, 2, 'rose'),
    toe: part(8, 10, 2, 'rose'),
  }
}
export type Plush = ReturnType<typeof createPlush>
