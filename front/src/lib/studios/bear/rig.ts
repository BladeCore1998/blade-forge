import { ease, type Pose } from './motion'
import { plate, type Point } from './treat'
import { cushionHome } from './cushion'

export type SceneProps = { cookie?: Point | null; origin?: Point; cushion?: Point; carrying?: boolean }

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function between(a: Point, b: Point, t: number) {
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }
}

function offset(point: Point, x: number, y: number, angle = 0) {
  const c = Math.cos(angle), s = Math.sin(angle)
  return { x: point.x + c * x - s * y, y: point.y + s * x + c * y }
}

// 从肩到爪做逆向求解。肘弯向外、向前，靠近胸前时手臂在画面里的投影变短。
function elbow(shoulder: Point, paw: Point, side: number) {
  const dx = paw.x - shoulder.x, dy = paw.y - shoulder.y
  const length = Math.hypot(dx, dy)
  const bend = Math.sqrt(Math.max(0, 78 ** 2 - length ** 2 / 4))
  const out = (.28 - .14 * dy / 100) * bend
  const down = (.29 - .21 * dx * side / 100) * bend
  return offset(between(shoulder, paw, .48), side * out, down)
}

// 头、领口和四肢共用肩带和骨盆的坐标，嘴、手和道具也在同一个坐标系内相接。
export function joints(p: Pose, props: SceneProps = {}) {
  const pelvis = { x: 500 + p.shift, y: 506 - p.lift - 65 * p.squash }
  const torso = (x: number, y: number) => offset(pelvis, x / Math.sqrt(p.squash), (y - 441) * p.squash, p.lean)
  const neck = torso(0, 349)
  const angle = p.lean + p.tilt
  const head = offset(neck, .4 * p.lookX, -126 + p.headY, angle)
  const face = (x: number, y: number) => offset(head, x + p.lookX, y + p.lookY, angle)
  const mouth = face(.21 * p.lookX, 66 + .2 * p.lookY + 3 * p.chew)

  const home = props.cushion ?? cushionHome
  const heart = between(home, torso(0, 395 - 8 * p.squeeze), p.hug)
  heart.y -= 35 * Math.sin(p.hug * Math.PI) * Math.min(1, Math.hypot(home.x - 500, home.y - 395) / 250)

  const t = p.snackPhase
  const from = props.origin ?? plate
  const arc = ease(t / .15)
  const catchPoint = { x: 704, y: 350 }
  const held = between(torso(0, 358 + 3 * p.chew), offset(mouth, 0, 29), p.nibble)
  // 点饼干时从桌边抛到右爪。拖过来的饼干则直接从手指的落点接过。
  const toss = between(from, catchPoint, arc)
  toss.y -= 71 * Math.sin(arc * Math.PI)
  const cookie = from === plate ? between(toss, held, ease((t - .15) / .135)) : between(from, held, ease(t / .24))

  function arm(side: number) {
    const left = side < 0
    const raised = left ? p.left : p.right
    const wave = left ? p.raise : 0
    const turn = left ? p.sweep : 0
    const shoulder = torso(90 * side, 353 - 23 * raised - 9 * p.bashful - 6 * p.snack)
    const up = 134 * raised + 34 * wave
    let paw = torso(
      side * (131 + 74 * Math.sin(raised * 1.9) - 16 * wave - 32 * turn - 19 * p.load
        + 7 * p.pet + 8 * p.impact + 8 * p.sway * side),
      415 - up - 8 * turn - 3 * p.breath + 6 * p.load + 5 * p.sway * side,
    )
    // 捂脸时先向外绕过脸颊，松开一只爪子偷看一眼。
    const cover = p.bashful
    const peek = left ? p.peek : 0
    paw = between(paw, face(67 * side, 27 + 58 * peek), cover)
    paw.x += side * (40 * Math.sin(Math.PI * cover) + 24 * peek)
    if (!left) paw = between(paw, face(66, 68), p.think)
    paw = between(paw, torso(side * 53, 405 + side * 7), p.relax)

    // 挠脸、擦眼角和捧脸以五官为锚点。抱臂和捧肚子则跟着躯干走。
    if (!left) paw = between(paw, face(123 - 7 * p.scratch, 54 - 22 * p.scratch), p.ponder)
    paw = between(paw, face(side * 111, 72), p.cheeks)
    if (p.cross) {
      const folded = left ? p.cross : ease((p.cross - .2) / .8)
      paw = between(paw, torso(-side * 46, (left ? 387 : 370) - 6 * p.huff), folded)
      paw.y -= 21 * Math.sin(Math.PI * folded)
    }
    if (left) paw = between(paw, face(-79 - 19 * p.sniff, 48), p.wipe)
    else paw = between(paw, torso(41, 400 + 4 * p.sniff), p.sad)
    paw = between(paw, torso(side * (48 + 8 * p.giggle), 409 - 13 * p.giggle + side * 8), p.laugh)

    // 左爪托起抱枕下沿，右爪在靠近胸口时接住另一侧。
    const handoff = ease((p.hug - .32) / .62)
    const gripX = left ? mix(props.cushion ? -74 : 55, -90 + 10 * p.squeeze, p.hug) : 90 - 10 * p.squeeze
    const gripY = left ? 8 + (props.cushion ? 0 : 40) * Math.sin(p.hug * Math.PI) : 10
    const contact = left || props.cushion ? p.grip : handoff
    paw = between(paw, offset(heart, gripX, gripY, p.lean), contact)
    if (p.snack) {
      const bring = ease((t - .15) / .135)
      const reach = from === plate && !left ? ease(t / .145) : ease((t - .095) / .176)
      const hold = reach * (1 - ease((t - .695) / .17)) * (p.action === 'snack' ? 1 : p.snack)
      const x = from === plate && !left ? mix(-38, 55, bring) : side * 55
      const target = offset(cookie, x, 13 + 19 * Math.sin(bring * Math.PI))
      paw = between(paw, target, hold)
    }

    // 拖到耳边或脚边的道具会先落向胸前，不能把手臂拉长到任意距离。
    const distance = Math.hypot(paw.x - shoulder.x, paw.y - shoulder.y)
    if (distance > 151) paw = between(shoulder, paw, 151 / distance)
    const joint = elbow(shoulder, paw, side)
    const wrist = side * (.32 - .6 * raised + .34 * cover + .3 * contact) + .55 * turn
      + side * (.53 * p.cross + .23 * p.laugh - .34 * p.cheeks) - .32 * p.scratch - .45 * p.wipe
    const palm = ease((wave + .93 * p.air + raised * Math.abs(p.sway) - .22) / .65)
    return { shoulder, elbow: joint, paw, wrist, palm }
  }

  function foot(side: number) {
    const kick = Math.max(0, p.kick * side)
    const spread = 11 * p.air + 6 * p.load + 8 * p.impact
    const height = Math.max(0, kick + 11 * p.air - 4 * p.rebound + 17 * p.startle)
    return {
      x: 500 + side * (96 + spread) + p.shift * .15,
      y: 458 - p.lift - height + 3 * p.impact,
      angle: side * (.27 + .37 * p.air - .08 * p.load + .14 * p.impact) + p.kick * .012,
      height: height + p.lift,
    }
  }
  return {
    pelvis, head, neck, angle, mouth, heart, cookie,
    left: arm(-1), right: arm(1), leftFoot: foot(-1), rightFoot: foot(1),
  }
}

export type Rig = ReturnType<typeof joints>
