import { bloom, flare, randomSource, tau } from '../paint'
import { gradient, layer, line, type Brush, type SkyColors } from './palette'

export const sunX = 433
const sunY = 258
const clamp = (n: number) => Math.max(0, Math.min(1, n))

// 多尺度噪声决定云团的轮廓，靠近地平线时纵向压缩。换色只需要重新着色。
export function cloudField() {
  const rand = randomSource(8721)
  const knots = Float32Array.from({ length: 65536 }, () => rand() - .5)
  function noise(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    const a = (i + j * 256) & 65535
    const u = x - i, v = y - j
    const dx = u * u * (3 - 2 * u), dy = v * v * (3 - 2 * v)
    return (knots[a] * (1 - dx) + knots[(a + 1) & 65535] * dx) * (1 - dy)
      + (knots[(a + 256) & 65535] * (1 - dx) + knots[(a + 257) & 65535] * dx) * dy
  }
  const width = 1800, height = 570
  const field = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    const depth = y / height
    for (let x = 0; x < width; x++) {
      const side = Math.abs(x / width - .45)
      const v = (y + side * 135) / (130 - 103 * depth)
      const u = x / 335 + noise(x / 117, v) * .27
      let density = noise(u, v) + (side - .35) * .7 - .04
      let frequency = 2.1, amplitude = .56
      for (let k = 0; k < 7; k++) {
        density += amplitude * noise(u * frequency * 1.5, v * frequency)
        frequency *= 2.04
        amplitude *= .58
      }
      field[x + y * width] = density - .18 * clamp(1 - Math.abs(depth - .71) * 6)
    }
  }
  return (colors: SkyColors) => {
    const ctx = layer(width / 2, height / 2)
    const image = ctx.createImageData(width, height)
    const tones = colors.clouds.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))
    for (let i = 0; i < field.length; i++) {
      const y = Math.floor(i / width), x = i % width
      const h = field[i]
      if (h < -.08) continue
      // 从云底向光源采样，受光的薄边比云心更明亮。
      const edge = h - (field[i + 5 * width + Math.round((800 - x) / 80)] ?? 0)
      const light = h - (field[i + 26 * width + Math.round((800 - x) / 15)] ?? 0)
      const value = clamp(.19 + y / height * .62 - h * .65 + light * .46 + edge * .65)
      const t = value * 3.999
      const n = Math.floor(t), f = t - n
      for (let j = 0; j < 3; j++) image.data[i * 4 + j] = tones[n][j] * (1 - f) + tones[n + 1][j] * f
      image.data[i * 4 + 3] = 230 * clamp((h + .08) * 6) * clamp((height - y) / 74)
    }
    ctx.putImageData(image, 0, 0)
    return ctx.canvas
  }
}

export function firmament(colors: SkyColors) {
  const ctx = layer(1160, 440)
  ctx.translate(80, 20)
  ctx.fillStyle = gradient(ctx, -24, 338, colors.sky)
  ctx.fillRect(-80, -20, 1160, 440)
  const rand = randomSource(9243)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 830; i++) {
    const x = rand() * 1160 - 80, y = rand() * 242 - 20
    if (i % 105 === 0) flare(ctx, x, y, 3.5, '#b7dbff')
    const size = .26 + rand() ** 6 * .95
    ctx.fillStyle = '#fff1da'
    ctx.globalAlpha = (.2 + rand() * .73) * (1 - y / 242)
    ctx.fillRect(x, y, size, size)
  }
  bloom(ctx, sunX, sunY, 340, colors.light, .45)
  bloom(ctx, sunX, sunY, 146, colors.ink[0], .45)
  bloom(ctx, sunX, sunY, 76, colors.ink[0], .58)
  ctx.globalAlpha = 1
  ctx.fillStyle = '#fffee3'
  ctx.beginPath()
  ctx.arc(sunX, sunY, 39, 0, tau)
  ctx.fill()
  return ctx.canvas
}

export function flight(ctx: Brush, phase: number, seed: number) {
  // 高空航迹与低空的飞鸟用不同速度穿过画面。
  const x = 1130 - (756 + phase / tau * 1470) % 1470, y = 197 - x * .29
  const trail = ctx.createLinearGradient(x, y, x + 216, y - 63)
  trail.addColorStop(0, '#fff6cf')
  trail.addColorStop(.25, '#ffbbaa98')
  trail.addColorStop(1, '#ffc4e000')
  ctx.strokeStyle = trail
  ctx.lineWidth = .94
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + 216, y - 63)
  ctx.stroke()
  flare(ctx, x, y, 6, '#ffb599')
  ctx.globalAlpha = .9
  const rand = randomSource(seed * 255)
  for (let i = 0; i < 11; i++) {
    const bx = (phase / tau * 1220 + 408 + rand() * 90) % 1220 - 120
    const by = 192 - 19 * Math.sin(bx / 169) + rand() * 38 + 4 * Math.cos(phase * 6 + i)
    const s = .9 + rand() * 2
    const wing = Math.sin(32 * phase + i * 4.3) * s * .66
    line(ctx, '#332348', .75, bx - s, by - wing, bx, by)
    line(ctx, '#332348', .75, bx, by, bx + s, by - wing - .8)
  }
  ctx.globalAlpha = 1
}
