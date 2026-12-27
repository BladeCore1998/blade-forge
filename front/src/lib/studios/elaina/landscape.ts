import { bloom, randomSource, tau } from '../paint'
import type { Effect } from '../elaina'

type Context = CanvasRenderingContext2D
const cycle = (t: number) => t - Math.floor(t)

// 轨迹用秒计算，每颗粒子从同一组种子出发，改数量时已有的轨迹不跳变。
export function drift(effect: Effect, time: number, x: number, y: number, depth: number, phase: number, scene = '') {
  const breeze = Math.sin(time * .78 + phase) + .4 * Math.sin(time * 1.85 + phase * 2)
  if (effect === 'lights') {
    return {
      x: x + breeze * (.025 + .027 * depth),
      y: y + Math.cos(time * .63 + phase) * .052 + .021 * Math.sin(time * 1.7 + x * tau),
      angle: 0, fold: 1, opacity: .19 + .81 * (.5 + .5 * Math.cos(phase + time * (1.2 + depth))) ** 1.5,
    }
  }
  const snow = effect === 'snow'
  const sea = !snow && scene === 'harbor'
  const meadow = !snow && scene === 'meadow'
  // 海风横吹，花田里的暖流托起花瓣，樱花则跟随同一阵风飘落。
  const travel = time * (.042 + .085 * depth)
  const fall = travel * (snow ? .8 : sea ? .39 : meadow ? -.38 : 1)
  const gust = Math.sin(time * .85 + y * 2.8) * (.016 + depth * .025)
  const wind = travel * (snow ? .22 : sea ? -1.12 : meadow ? .92 : .57)
  const turn = phase + time * (1.15 + depth * 2.3)
  return {
    x: cycle(x + wind + gust + breeze * (snow ? .014 : .032)) * 1.16 - .08,
    y: cycle(y + fall + .009 * Math.sin(turn) + (meadow || sea ? .044 * breeze : 0)) * 1.16 - .08,
    angle: phase + .8 * breeze + .33 * turn,
    fold: snow ? 1 : .25 + .75 * Math.abs(Math.cos(turn)),
    opacity: 1,
  }
}

// 水面范围相对风景原图，随取景一起移动。用短弧光斑表现水波。
const water: Record<string, [number, number, number, number]> = {
  harbor: [.539, .554, .94, .70],
  sakura: [.22, .727, .995, .96],
  canal: [.334, .759, .895, .997],
  forest: [.43, .824, .643, .955],
}

function ripples(ctx: Context, scene: string, time: number, width: number, height: number) {
  const [x1, y1, x2, y2] = water[scene]
  const random = randomSource(318)
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.lineCap = 'round'
  ctx.strokeStyle = scene === 'canal' ? '#ffc26e' : '#d7f9ff'
  for (let i = 0; i < 94; i++) {
    const depth = random()
    const x = x1 + (x2 - x1) * random()
    const y = y1 + (y2 - y1) * depth
    if (scene === 'harbor' && y > .588 + (x - x1) * .39) continue
    const phase = random() * tau + time * (1.55 + random() * 1.8)
    const light = (.5 + .5 * Math.cos(phase)) ** 3
    const size = (.0014 + .008 * depth) * width * (.27 + light)
    const px = width * (x + .0028 * Math.sin(phase))
    const py = height * (y + .001 * Math.cos(phase))
    ctx.globalAlpha = light * .82
    ctx.lineWidth = Math.max(1, height * (.001 + .0016 * depth))
    ctx.beginPath()
    ctx.moveTo(px - size, py)
    ctx.quadraticCurveTo(px, py - height * .002, px + size, py)
    ctx.stroke()
  }
  ctx.restore()
}

function gulls(ctx: Context, width: number, height: number, time: number) {
  const flight = cycle(.19 + time / 19)
  ctx.save()
  ctx.globalAlpha = Math.min(1, flight * 9, (1 - flight) * 9)
  for (let i = 0; i < 5; i++) {
    const x = (.88 - flight * .65 + i * .052) * width
    const y = (.153 - .055 * Math.sin(flight * tau) + .042 * Math.sin(i * 4.1 + time * .69)) * height
    const beat = Math.sin(7.2 * time + i * 3.2)
    const glide = .5 + .5 * Math.sin(time * 1.9 + i)
    const bend = -.18 + beat * glide * .46
    const span = (.021 - .0026 * i) * width
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(.14 * Math.sin(time * 1.2 + i))
    ctx.scale(-span, span)
    ctx.fillStyle = '#384773'
    ctx.beginPath()
    ctx.moveTo(-1, .04 + bend)
    ctx.quadraticCurveTo(-.56, -.42 + bend * .48, 0, -.05)
    ctx.quadraticCurveTo(.4, -.54 + bend * .48, 1, -.1 + bend)
    ctx.quadraticCurveTo(.52, -.32 + bend * .46, .14, .036)
    ctx.lineTo(-.24, .082)
    ctx.quadraticCurveTo(-.54, -.23 + bend * .4, -1, .04 + bend)
    ctx.fill()
    ctx.fillStyle = '#fff9eb'
    ctx.beginPath()
    ctx.moveTo(-.75, -.09 + bend * .75)
    ctx.quadraticCurveTo(-.36, -.39 + bend * .41, .05, -.035)
    ctx.quadraticCurveTo(.17, -.11, .24, -.024)
    ctx.quadraticCurveTo(.08, .087, -.19, .037)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

// 窗、街灯和倒影的位置取自各张风景原图，近处灯芯较亮，外圈光晕错开起伏。
const lamps: Record<string, number[][]> = {
  forest: [[.131, .35, .105], [.219, .462, .19], [.31, .468, .105]],
  canal: [[.182, .394, .16], [.356, .556, .085], [.443, .547, .06], [.762, .56, .085], [.85, .552, .08], [.896, .43, .09]],
}

function lamplight(ctx: Context, id: string, width: number, height: number, time: number) {
  lamps[id].forEach(([x, y, size], i) => {
    const pulse = .58 + .21 * Math.sin(time * 1.8 + i * 3) + .08 * Math.sin(time * 5.4 + i)
    bloom(ctx, x * width, y * height, size * height, '#ff9935', pulse)
    bloom(ctx, x * width, y * height, size * height * .32, '#fff3ad', pulse * .88)
  })
}

function sunset(ctx: Context, width: number, height: number, time: number) {
  const x = width * .104, y = height * .456
  const pulse = .5 + .5 * Math.sin(time * .92)
  bloom(ctx, x, y, height * .24, '#ffbc49', .48 + .25 * pulse)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-.12 + .035 * Math.sin(time * .81))
  ctx.scale(1, .065)
  bloom(ctx, 0, 0, width * .29, '#fff6ce', .26 + .23 * pulse)
  ctx.restore()
  // 暖色尘粒随上升气流从花田飘起，在天际线附近消散。
  const random = randomSource(931)
  for (let i = 0; i < 54; i++) {
    const phase = random() * tau
    const rise = cycle(random() + time * (.049 + .031 * random()))
    const px = width * (random() + .046 * Math.sin(phase + time * .64))
    const py = height * (.995 - rise * .71)
    const r = height * (.002 + random() ** 2 * .006)
    const alpha = Math.sin(rise * Math.PI) * (.72 + .28 * Math.sin(time * 1.8 + phase))
    bloom(ctx, px, py, r * 4, '#ffb23e', alpha * .78)
    bloom(ctx, px, py, r, '#fffebe', alpha)
  }
}

export function landscapeLight(ctx: Context, id: string, width: number, height: number, time: number) {
  if (id === 'photo') return
  if (water[id]) ripples(ctx, id, time, width, height)
  if (id === 'harbor' || id === 'sakura' || id === 'meadow') {
    // 薄云和穿云光，不移动原图中的建筑或山脊。
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.scale(1, .27)
    for (let i = 0; i < 8; i++) {
      const x = width * (cycle(.36 + time * .009 + i * .145) * 1.5 - .25)
      const y = height * (.51 + .14 * Math.sin(i * 4.5 + time * .19))
      bloom(ctx, x, y, width * (.07 + .012 * i), '#fff6f1', .22)
    }
    ctx.restore()
    if (id === 'harbor') gulls(ctx, width, height, time)
  }
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  if (lamps[id]) lamplight(ctx, id, width, height, time)
  else if (id === 'meadow') sunset(ctx, width, height, time)
  else bloom(ctx, width * .16, height * .085, height * .45, '#ffd887', .17 + .105 * Math.sin(time * .86))
  ctx.restore()
}
