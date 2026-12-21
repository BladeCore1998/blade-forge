import { bloom, flare, randomSource, tau, type Frame } from './paint'

// 在正视的星盘上绘制星尘，播放和拖动只改变投影。
function starDisk({values, ink, seed}: Frame, resolution: number) {
  const disk = document.createElement('canvas')
  disk.width = disk.height = resolution
  const ctx = disk.getContext('2d')!
  ctx.globalCompositeOperation = 'lighter'
  ctx.translate(resolution / 2, resolution / 2)
  ctx.scale(resolution / 1000, resolution / 1000)
  const [arms, twist, density] = values as [number, number, number]
  const rand = randomSource(seed)
  // 同一条旋臂分为疏松的尘云和密集的星核，外缘的分支逐渐散开。
  for (let band = 0; band < 5; band++) {
    const color = [ink[2], ink[1], ink[0], ink[0], '#fff9ed'][band]!
    ctx.fillStyle = color
    const haze = band === 0
    const count = density * (haze ? 4 : 47)
    for (let i = 0; i < count; i++) {
      const t = rand() ** .94
      const r = t * 400
      const arm = i % arms
      const variation = Math.sin(t * 19 + arm * 34 + seed) * .052 + Math.cos(t * 9 + arm) * .09
      const scatter = (rand() + rand() + rand() - 1.5)
      const angle = arm * tau / arms - Math.log(1 + t * 5) * twist / 24 + variation
        + scatter * (.09 + band * .052 + .05 * t) + band * .055
      const blur = (rand() + rand() - 1) * (4 + 19 * t)
      const x = Math.cos(angle) * (r + blur)
      const y = Math.sin(angle) * (r + blur) + (rand() + rand() - 1) * (12 + 22 * t)
      const fade = 1 - t ** 4
      if (haze) {
        bloom(ctx, x, y, 20 + 58 * rand(), color, fade * .108)
      } else {
        const size = .4 + rand() ** 5 * 1.9
        if (i % 103 === 0 && t > .12 && t < .94) {
          bloom(ctx, x, y, size * 7, color, .42)
          if (i % 309 === 0) flare(ctx, x, y, size * 5, color)
          ctx.fillStyle = color
        }
        ctx.globalAlpha = fade * (.18 + rand() * .8)
        ctx.fillRect(x, y, size, size)
      }
    }
  }
  return disk
}

export function createGalaxy() {
  let disk: HTMLCanvasElement | undefined
  let lastKey = ''
  return (frame: Frame) => {
    const {ctx, width, height, position, values, ink, seed, time} = frame
    const key = [seed, ...values, ...ink, ctx.canvas.width].join()
    if (!disk || lastKey !== key) {
      disk = starDisk(frame, ctx.canvas.width)
      lastKey = key
    }
    const tilt = .63 + (position.y - .5) * .7
    const spin = (position.x - .5) * tau + time * .12
    const scale = Math.min(width * .47, height * .79) / 400
    ctx.translate(width / 2, height / 2)
    ctx.rotate(-.32)
    ctx.scale(scale, scale * tilt)
    ctx.save()
    ctx.rotate(spin)
    ctx.drawImage(disk, -500, -500, 1000, 1000)
    ctx.restore()
    bloom(ctx, 0, 0, 530, ink[2], .27)
    bloom(ctx, 0, 0, 255, ink[0], .3)
    bloom(ctx, 0, 0, 166, ink[0], .78)
    bloom(ctx, 0, 0, 65, ink[0], .96)
    bloom(ctx, 0, 0, 29, '#fff6e5', .94)
    ctx.scale(1, .06)
    bloom(ctx, 0, 0, 179, ink[0], .75 + Math.sin(time * 1.6) * .14)
  }
}
