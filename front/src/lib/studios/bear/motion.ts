import type { Action } from './chat'
import { tau } from '../paint'

export type Motion = Action | 'think' | 'idle'

export const duration = {
  wave: 2.35, hug: 4.35, nod: 1.65, dance: 3.3, sleep: 4.6, shy: 2.6, jump: 1.68,
  pet: 2.5, snack: 4.1, think: 2.4, idle: 1,
  confused: 3.15, angry: 3.05, surprised: 2.25, sad: 3.85, laugh: 2.95,
}

// 暂停或减少动态效果时，停在能看清表情和爪子的位置。
const stills: Partial<Record<Motion, number>> = {
  jump: .3, nod: .25, confused: .43, angry: .31, surprised: .4, sad: .42, laugh: .55,
}

export function ease(x: number) {
  const t = Math.max(0, Math.min(x, 1))
  return t * t * (3 - 2 * t)
}

function ramp(t: number, start: number, end: number) {
  return ease((t - start) / (end - start))
}

function pulse(t: number, start: number, peak: number, end: number) {
  return ramp(t, start, peak) * (1 - ramp(t, peak, end))
}

function hold(t: number, start: number, up: number, down: number, end: number) {
  return ramp(t, start, up) * (1 - ramp(t, down, end))
}

// 在这一拍里先蓄力，离地后重心走抛物线。落地时身体收缩，头和耳朵晚一点才停下。
export const landings = [.43, .77] as const
export const bites = [.38, .65] as const
export const stomps = [.36, .61] as const

function bounce(t: number, start: number, end: number, height: number) {
  const u = (t - start) / (end - start)
  return u > 0 && u < 1 ? height * 4 * u * (1 - u) : 0
}

function blinkAt(time: number) {
  const t = time % 13.7
  return Math.max(pulse(t, 2.02, 2.1, 2.23), pulse(t, 5.76, 5.83, 5.96),
    pulse(t, 6.04, 6.1, 6.21) * .85, pulse(t, 10.97, 11.06, 11.2))
}

export function pose(action: Motion, progress: number, time: number, x: number, y: number, handed = false) {
  const t = progress
  const strength = hold(t, 0, action === 'pet' ? .085 : .16, .81, 1)
  const amount = (name: Motion) => action === name ? strength : 0
  const nap = amount('sleep'), shy = amount('shy'), think = amount('think')
  const dance = amount('dance'), wave = amount('wave'), hop = amount('jump')
  const pet = amount('pet'), snack = amount('snack')
  const beat = t * tau
  const inhale = time * 2.04 + .18 * Math.sin(.82 * time)
  const breath = Math.sin(inhale) + nap * Math.sin(time * 1.65)
  const rub = pet * Math.sin(time * 5.7)
  const dip = amount('nod') * (pulse(t, .06, .25, .46) + .72 * pulse(t, .46, .635, .89))
  const tuck = amount('nod') * (pulse(t, .025, .19, .4) + .72 * pulse(t, .395, .575, .79))

  const [first, second] = landings
  const lift = action === 'jump' ? bounce(t, .17, first, 41) + bounce(t, .565, second, 25.5) : 0
  const air = lift / 41
  const load = hop * (pulse(t, 0, .115, .18) + .77 * pulse(t, .47, .526, .57))
  const impact = hop * (pulse(t, first - .02, first + .052, .555) + .72 * pulse(t, second - .016, second + .046, .905))
  const rebound = hop * (pulse(t, .167, .21, .267) + .63 * pulse(t, .565, .61, .66) + .38 * pulse(t, .83, .89, .98))
  const lag = hop * (pulse(t, .41, .505, .588) + .7 * pulse(t, .75, .835, .935))

  // 先看向桌边，身体探过去，爪子接触抱枕以后才抬起。放回时顺序相反。
  const embrace = amount('hug')
  const hug = action === 'hug' ? hold(t, .145, .355, .735, .905) : 0
  const reach = embrace * ((handed ? 0 : pulse(t, .015, .15, .36)) + pulse(t, .73, .9, .99))
  const grip = action === 'hug' ? hold(t, .02, .14, .91, .995) : 0
  const squeeze = hug * (pulse(t, .36, .5, .62) + .58 * pulse(t, .59, .676, .754))
  const rock = hug * Math.sin(beat * 1.85 - .6)
  const glance = embrace * ((handed ? 0 : pulse(t, 0, .098, .31)) + pulse(t, .685, .835, 1))

  const catchSnack = handed ? 0 : snack * pulse(t, 0, .15, .315)
  const nibble = snack * (pulse(t, .268, bites[0], .491) + pulse(t, .522, bites[1], .76))
  const chew = snack * (pulse(t, .38, .414, .467) + .7 * pulse(t, .466, .497, .545)
    + pulse(t, .65, .695, .747) + .7 * pulse(t, .738, .777, .832))
  const bashful = shy * hold(t, .035, .245, .735, .98)
  const peek = shy * pulse(t, .41, .6, .77)
  const sway = dance * Math.sin(beat * 2.5 - .28)
  const step = dance * Math.sin(beat * 2.5 - 1.12)
  const bob = dance * (.5 - .5 * Math.cos(beat * 5 - .84))
  // 先抬肩，再向外翻腕。三次招手的幅度和间隔略有区别。
  const raise = wave * hold(t, .04, .235, .73, .97)
  const sweep = raise * (pulse(t, .15, .27, .375) - .9 * pulse(t, .27, .375, .47)
    + .82 * pulse(t, .375, .47, .58) - .66 * pulse(t, .47, .58, .69) + .45 * pulse(t, .58, .69, .815))
  // 先瞥一眼，再歪头挠两下脸。第二次换方向时收爪，避免爪子追着脸滑过去。
  const confused = amount('confused')
  const puzzle = confused * (-.15 * pulse(t, .03, .155, .28) + .31 * hold(t, .18, .34, .55, .75)
    - .17 * pulse(t, .585, .745, .95))
  const ponder = confused * hold(t, .125, .332, .56, .78)
  const scratch = ponder * (pulse(t, .32, .38, .455) + .85 * pulse(t, .455, .51, .58))

  // 抱臂、吸气，右脚轻跺两次。脚触桌后肩膀和耳朵才向下沉。
  const angry = amount('angry')
  const cross = angry * hold(t, .06, .29, .76, .97)
  const [a, b] = stomps
  const stomp = angry * (pulse(t, .17, .305, a) + .72 * pulse(t, .445, .565, b))
  const jolt = angry * (pulse(t, a, a + .045, .5) + .72 * pulse(t, b, b + .045, .762))
  const huff = angry * (pulse(t, .12, .31, .47) + .85 * pulse(t, .47, .565, .84))
  const surprised = amount('surprised')
  const startle = surprised * (pulse(t, .04, .18, .35) - .28 * pulse(t, .35, .415, .54))
  const cheeks = surprised * hold(t, .14, .33, .638, .9)

  const sad = amount('sad')
  const wipe = sad * hold(t, .39, .55, .66, .825)
  const tear = sad * hold(t, .17, .36, .48, .55)
  const sniff = sad * (pulse(t, .29, .33, .43) + .7 * pulse(t, .68, .724, .8))
  const laugh = amount('laugh')
  const giggle = laugh * (pulse(t, .08, .21, .298) + .85 * pulse(t, .298, .39, .476)
    + pulse(t, .476, .57, .678) + .62 * pulse(t, .678, .76, .88))
  const roll = laugh * Math.sin(beat * 1.55 - .55)
  const look = 1 - .88 * (snack + nap + think + embrace + shy + hop + confused + angry + surprised + sad + laugh)
  const relax = nap * hold(t, .04, .32, .71, .99)
  const blink = blinkAt(time) * (1 - hop - surprised - angry - confused - sad)
  const snackPhase = action === 'snack' ? t : 0
  const pressure = 18 * load + 21 * impact - 8 * rebound + 7 * bob + 6 * tuck + 9 * pet + 8 * relax
    + 10 * jolt - 6 * huff - 7 * startle + 8 * sad + 12 * giggle
  const turn = .5 * x * look + .74 * catchSnack - .87 * glance - .44 * raise + .31 * step + .4 * think
    - 1.35 * puzzle - .32 * angry + .13 * huff - .22 * sad + .24 * roll
  return {
    action, progress, strength, lift, air, impact, load, rebound, lag,
    nap, relax, think, wave, raise, sweep, pet, snack, nibble, chew, snackPhase,
    hug, grip, reach, squeeze, bashful, peek, sway, breath, dip,
    confused, ponder, scratch, angry, cross, huff, surprised, cheeks, startle,
    sad, wipe, tear, tearFall: sad * ramp(t, .26, .54), sniff, laugh, giggle,
    // 脚掌留在桌上，重心在坐骨之间移动。挤压只作用于身体，脑袋保持体积。
    shift: 18 * sway - 42 * reach + 28 * catchSnack + 7 * raise + 8 * pet * x + 7 * rock
      + 10 * roll - 6 * stomp - 18 * puzzle,
    squash: 1 - pressure / 190 + .009 * breath,
    lean: .084 * sway + .032 * raise + .013 * x * look + .035 * pet * x + .051 * rock - .15 * reach
      + .12 * catchSnack + .06 * roll - .045 * stomp - .04 * sad + .062 * puzzle,
    tilt: (-.04 + .019 * Math.sin(time * 1.69)) * (1 - .75 * air) + x * (.095 * look + .16 * pet) + .19 * think
      + .225 * relax - .115 * bashful + .138 * peek + .12 * raise - .043 * sweep
      + .12 * step + .1 * hug + .05 * rub + .04 * rock - .08 * reach - .052 * catchSnack
      + puzzle + .085 * angry - .052 * jolt + .063 * startle - .095 * sad + .072 * wipe + .14 * roll,
    headY: -2.6 * Math.sin(inhale - .37) + 17 * dip + 18 * relax + 14 * bashful - 12 * peek
      + 5 * bob + 13 * pet + 13 * nibble + 2 * chew + 10 * squeeze + 11 * reach + 6 * catchSnack
      + 11 * lag + 5 * load + 4 * air - 4 * rebound + 5 * pet * y
      + 5 * confused - 3 * scratch + 8 * angry + 5 * jolt - 16 * startle
      + 15 * sad - 6 * sniff + 9 * giggle - 6 * laugh,
    lookX: 33 * turn + 3 * peek,
    lookY: y * 11 * look + 15 * dip + 12 * relax - 11 * think + 8 * bashful + 11 * snack
      - 5 * pet + 14 * glance + 6 * squeeze + 6 * load - 5 * air
      - 8 * confused + 6 * angry - 9 * surprised + 11 * sad - 7 * laugh,
    pupilX: 4 * turn - 4 * confused * Math.sin(beat * 1.65), pupilY: 2 * y * look
      + 4 * (snack + glance) - 3 * think - 4 * confused + 3 * sad,
    closed: Math.max(blink, nap, hug * hold(t, .315, .41, .678, .784), bashful * (1 - peek),
      dance * (pulse(t, .18, .26, .335) + hold(t, .53, .61, .765, .86)),
      impact, pet, nibble, snack * ramp(t, .65, .715), .29 * angry + .1 * jolt,
      .09 * sad + .91 * wipe, laugh, confused * pulse(t, .565, .61, .656)),
    smile: Math.max(hop, dance, wave, .56 * pet, .94 * nibble, .38 * squeeze, .55 * peek, .88 * laugh + .12 * giggle),
    ear: .032 * breath + .13 * sweep + .12 * step + .22 * rub + .105 * chew + .08 * peek
      + .79 * puzzle + .22 * scratch + .1 * huff + .14 * roll - .12 * sniff,
    earDrop: 9 * rebound + 12 * lag - 2 * air + 5 * relax + 3 * dip
      + 6 * angry + 9 * jolt - 8 * startle + 24 * sad - 5 * sniff + 8 * giggle,
    bow: .062 * rub + .13 * dance * Math.sin(beat * 2.5 - 1.58) + .15 * (lag - rebound)
      + .08 * sweep + .06 * rock - .08 * reach + .08 * jolt + .11 * roll + .054 * sniff,
    left: raise + .53 * hop + .29 * air + .35 * dance - .34 * step + .42 * startle + .48 * wipe,
    right: .51 * hop + .21 * air + .35 * dance + .34 * step + .4 * startle + .4 * ponder,
    kick: 20 * step + 6 * hop * Math.sin(beat * 2) + 5 * pet * Math.sin(time * 4.25)
      + 29 * stomp + 16 * laugh * Math.sin(beat * 2.8),
  }
}

export type Pose = ReturnType<typeof pose>

// 新指令打断动作时，从上一个实际显示的姿势接过去，避免手臂、头和脚突然回正。
function transition(from: Pose, target: Pose, mix: number) {
  for (const key of Object.keys(target) as (keyof Pose)[]) {
    if (key === 'action' || key === 'progress' || key === 'strength') continue
    if (key === 'snackPhase') {
      if (target.action !== 'snack') target.snackPhase = from.snackPhase
    } else target[key] = from[key] + (target[key] - from[key]) * mix
  }
  return target
}

// 临界阻尼的解析解。眼睛先看过去，脑袋随后转向，耳朵再跟上，帧率变化不改变跟随速度。
function axis() {
  let value = 0, speed = 0
  return (target: number, dt: number, rate: number) => {
    const delta = value - target
    const velocity = speed + rate * delta
    const decay = Math.exp(-rate * dt)
    value = target + (delta + velocity * dt) * decay
    speed = (speed - rate * velocity * dt) * decay
    return { value, speed }
  }
}

// 腾空中仍能响应新指令。肩、爪和表情先交接，身体沿原来的轨迹落地，
// 等填充棉压实再把重心交给下一个动作，避免在空中刹住。
function finishLeap(target: Pose, t: number, landing: number, time: number) {
  const weight = 1 - ramp(t, landing + .048, landing + .115)
  const landingPose = pose('jump', t, time, 0, 0)
  for (const key of ['lift', 'air', 'impact', 'squash', 'lag', 'earDrop'] as const) {
    target[key] += (landingPose[key] - target[key]) * weight
  }
  target.closed = Math.max(target.closed, target.impact)
}

export function createPlayer(onChange: (action: Motion, step: number) => void) {
  const headX = axis(), headY = axis(), eyeX = axis(), eyeY = axis()
  let action: Motion = 'idle', queue: Action[] = []
  let elapsed = 0, blend = 0, step = 0, paused = false
  let current = pose('idle', 0, 0, 0, 0)
  let previous: Pose | null = null
  let flight: { t: number; landing: number } | null = null
  let dirty = true

  function begin(next: Motion) {
    if (paused) flight = null
    else if (action === 'jump' && current.lift > 0 && !flight) {
      flight = { t: current.progress, landing: current.progress < landings[0] ? landings[0] : landings[1] }
    }
    previous = paused || (action === 'idle' && !previous) ? null : current
    dirty = true
    blend = 0
    action = next
    elapsed = paused ? duration[next] * (stills[next] ?? .46) : 0
    onChange(action, step)
  }

  return {
    play(next: Motion, then: Action[] = [], start = 0) {
      step = start
      queue = then.slice()
      begin(next)
    },
    pause(value: boolean) { paused = value },
    update(dt: number, time: number, x: number, y: number, petting: boolean, handed = false) {
      if (paused && !dirty) return current
      dirty = false
      if (!paused) {
        elapsed += dt
        blend += dt
        if (action === 'pet' && petting) elapsed = Math.min(elapsed, duration.pet * .63)
        if (action === 'think' && elapsed >= duration.think * .72) elapsed -= duration.think * .5
        if (action !== 'idle' && elapsed >= duration[action]) {
          step = queue.length ? step + 1 : 0
          begin(queue.shift() ?? 'idle')
        }
      }
      const progress = action === 'idle' ? 0 : elapsed / duration[action]
      const delta = paused ? 0 : dt
      // 空闲时偶尔往桌边瞧，指针移入后马上转回。眼神和转头共用目标。
      if (action === 'idle' && x === 0 && y === 0) {
        const cycle = time % 19
        const right = hold(cycle, 4.3, 4.45, 5.24, 5.55)
        const left = hold(cycle, 14.15, 14.24, 14.64, 15)
        x = .57 * right - .38 * left
        y = .52 * right + .23 * left
      }
      const horizontal = headX(x, delta, petting ? 21 : 13)
      const vertical = headY(y, delta, 14)
      const target = pose(action, progress, time, horizontal.value, vertical.value, handed)
      target.pupilX += 4 * (eyeX(x, delta, 38).value - horizontal.value)
      target.pupilY += 3 * (eyeY(y, delta, 38).value - vertical.value)
      target.ear -= .02 * horizontal.speed
      target.bow -= .009 * horizontal.speed
      target.earDrop -= .42 * vertical.speed
      if (previous && blend < .2) current = transition(previous, target, ease(blend / .2))
      else {
        previous = null
        current = target
      }
      if (flight) {
        flight.t += delta / duration.jump
        if (flight.t < flight.landing + .115) finishLeap(current, flight.t, flight.landing, time)
        else flight = null
      }
      return current
    },
  }
}
