import { bloom, randomSource, tau, type Frame } from '../paint'
import { gradient, layer, skies, type Brush, type SkyColors } from './palette'
import { cloudField, firmament, flight, sunX } from './sky'
import { beacons, metropolis } from './city'
import { express, traffic, viaduct } from './railway'
import { cat, riverbank } from './bank'

const waterline = 406

function river(ctx: Brush, scene: HTMLCanvasElement, phase: number, wave: number, sun: number, colors: SkyColors) {
  const rand = randomSource(627)
  for (let i = 0; i < 194; i++) {
    const depth = i / 194
    const swell = (.14 + depth) * wave
    const longWave = Math.sin(phase * 13 + 115 * Math.sqrt(depth + .01))
    // 每条波纹在不同的位置断开，避免车窗在倒影里形成整条直线。
    for (let x = 0; x < 1000;) {
      const width = Math.min(1000 - x, 42 + Math.floor(rand() * 124))
      const flow = longWave + Math.sin(phase * 19 + i * .82 + x * .036) * .73
      const dy = i + (flow * 10 + (rand() - .5) * 40) * swell
      const dx = (flow * 6 + (rand() - .5) * 23) * swell
      ctx.drawImage(scene, 80 + (x + dx) * 2, Math.min(810, 810 - dy * 2), width * 2, 2, x, waterline + i, width, 1)
      x += width
    }
  }
  ctx.fillStyle = gradient(ctx, waterline, 600, [colors.shore + '48', '#25256465', '#080c31de'])
  ctx.fillRect(0, waterline, 1000, 194)

  // 近处波纹宽，远处波纹密。落日的高光随水面起伏闪烁。
  ctx.globalCompositeOperation = 'lighter'
  bloom(ctx, sun, 503, 115, colors.light, .46)
  ctx.save()
  ctx.translate(sun, 518)
  ctx.scale(.29, 1)
  bloom(ctx, 0, 0, 125, colors.ink[0], .45)
  ctx.restore()
  for (let i = 0; i < 1700; i++) {
    const k = rand(), y = waterline + k * k * 194
    const specular = i < 415
    const x = specular ? sun + (rand() + rand() - 1) * (21 + k * 88) : rand() * 1000
    const pulse = Math.sin(i * 64 + phase * (10 + Math.floor(rand() * 19)))
    const width = (.45 + k * 2.3) * (rand() ** 2 * 6 + .3)
    ctx.globalAlpha = Math.min(1, (specular ? .94 : .22) * (.48 + .45 * pulse) * wave)
    ctx.fillStyle = specular ? colors.ink[0] : i % 2 ? colors.haze : '#59bcff'
    ctx.fillRect(x + pulse * 2, y, width, .48 + k * .72)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function fireflies(ctx: Brush, phase: number, count: number, seed: number) {
  const rand = randomSource(seed * 417)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    const x = rand() * 1050 - 25 + Math.cos(i + phase * 3) * 31
    const y = 620 - (rand() + phase / tau) % 1 * 328
    const size = .7 + rand() ** 3 * 2.4
    const alpha = (.6 + .4 * Math.sin(phase * 9 + i)) * Math.min(1, (y - 292) / 116)
    bloom(ctx, x, y, size * 5, '#ff7622', alpha * .68)
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#ffe798'
    ctx.beginPath()
    ctx.arc(x, y, size * .49, 0, tau)
    ctx.fill()
  }
}

export function createSkyline() {
  const scene = layer(1080, waterline)
  scene.translate(40, 0)
  const clouds = cloudField()
  function light(colors: SkyColors) {
    return {
      sky: firmament(colors), clouds: clouds(colors),
      train: express(colors), bridge: viaduct(colors),
      bank: riverbank(colors),
    }
  }
  let lighting: ReturnType<typeof light>
  let city: HTMLCanvasElement
  let palette = -1, seed = -1, distance = 0, lastTime = 0

  return (frame: Frame, choice: number) => {
    const { ctx, time, position, values } = frame
    const colors = skies[choice]
    if (palette !== choice) lighting = light(colors)
    if (palette !== choice || seed !== frame.seed) city = metropolis(colors, frame.seed)
    palette = choice
    seed = frame.seed
    // 以 40 秒为一个循环，行车速度单独积分，调整速度时列车不会跳位。
    const phase = (time % 40) / 40 * tau
    distance = time ? distance + (time - lastTime) * values[0] : 0
    lastTime = time
    const x = (.5 - position.x) * 70
    const y = (.5 - position.y) * 26
    scene.drawImage(lighting.sky, -80 + x * .2, -20 + y * .25, 1160, 440)
    scene.drawImage(lighting.clouds, -100 + x * .4 + Math.sin(phase) * 14, -20 + y * .5, 1200, 380)
    flight(scene, phase, seed)
    scene.save()
    scene.translate(x * .7, y * .6)
    scene.scale(1, 1 - y * .6 / waterline)
    scene.drawImage(city, -80, 0, 1160, 406)
    beacons(scene, phase)
    scene.restore()
    scene.save()
    scene.translate(x, y)
    scene.scale(1, 1 - y / waterline)
    traffic(scene, lighting.train, distance)
    scene.drawImage(lighting.bridge, -80, 309, 1160, 97)
    scene.restore()
    ctx.drawImage(scene.canvas, -40, 0, 1080, waterline)
    river(ctx, scene.canvas, phase, values[1] / 65, sunX + x * .2, colors)
    ctx.save()
    ctx.translate(x * 2, y * 2)
    ctx.drawImage(lighting.bank, -80, -32, 1160, 664)
    cat(ctx, phase, colors.ink[0])
    ctx.restore()
    fireflies(ctx, phase, values[2], seed)
  }
}
