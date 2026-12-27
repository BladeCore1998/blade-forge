import { tau } from '../paint'
import { bow, face } from './face'
import { oval, shade, type Brush, type Plush } from './plush'
import type { Pose } from './motion'
import { joints, type Rig, type SceneProps } from './rig'
import { backdrop, type Room } from './room'
import { plate, treat, type Point } from './treat'
import { cushionHome } from './cushion'

function heart(ctx: Brush, x: number, y: number, size: number, angle: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(size, size)
  ctx.beginPath()
  ctx.moveTo(0, .96)
  ctx.bezierCurveTo(-2.1, -.48, -.45, -1.4, 0, -.58)
  ctx.bezierCurveTo(.45, -1.4, 2.1, -.48, 0, .96)
  const fill = ctx.createLinearGradient(0, -.85, 0, 1)
  fill.addColorStop(0, '#ffa89a')
  fill.addColorStop(.46, '#fa535b')
  fill.addColorStop(1, '#bd1732')
  ctx.fillStyle = fill
  ctx.fill()
  oval(ctx, -.48, -.51, .14, .1, '#ffe8cf')
  ctx.restore()
}

function expressionMarks(ctx: Brush, p: Pose, head: Point) {
  ctx.save()
  ctx.translate(head.x, head.y)
  if (p.confused || p.surprised) {
    const wonder = p.confused + p.surprised
    ctx.save()
    ctx.translate(208, -85 - 13 * Math.sin(p.progress * tau) - 5 * p.startle)
    ctx.rotate(.18 - .45 * p.tilt)
    const scale = wonder + .2 * p.startle
    ctx.scale(scale, scale)
    ctx.font = '900 82px sans-serif'
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = '#73361c'
    ctx.fillStyle = '#ffdf83'
    const mark = p.confused > p.surprised ? '?' : '!'
    ctx.strokeText(mark, 0, 0)
    ctx.fillText(mark, 0, 0)
    ctx.restore()
  }
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    if (p.huff) {
      ctx.globalAlpha = .92 * p.huff
      ctx.translate(163 + 35 * p.huff, 44 - 23 * p.huff)
      ctx.rotate(-.48)
      ctx.scale(p.huff, p.huff)
      ctx.fillStyle = '#fff6e4'
      ctx.beginPath()
      ctx.moveTo(-25, 1)
      ctx.quadraticCurveTo(-8, 0, -6, -8)
      ctx.bezierCurveTo(-7, -25, 12, -27, 14, -15)
      ctx.bezierCurveTo(36, -25, 37, 7, 21, 6)
      ctx.bezierCurveTo(22, 24, 2, 22, -1, 12)
      ctx.quadraticCurveTo(-8, 4, -25, 1)
      ctx.fill()
    }
    if (p.laugh) {
      ctx.globalAlpha = p.laugh
      ctx.strokeStyle = '#fff2bf'
      ctx.lineWidth = 7
      ctx.translate(174 + p.giggle * 12, -36)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(23, -13)
      ctx.moveTo(4, 19)
      ctx.lineTo(31, 22)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}

function accents(ctx: Brush, p: Pose, time: number, head: Point) {
  if (p.confused || p.angry || p.surprised || p.laugh || p.sad) return expressionMarks(ctx, p, head)
  if (p.action === 'idle' || p.action === 'nod' || p.action === 'jump' || !p.strength) return
  const amount = p.action === 'hug' ? p.hug : p.action === 'snack' ? p.chew : p.strength
  ctx.save()
  ctx.font = 'bold 36px sans-serif'
  ctx.textAlign = 'center'
  ctx.lineWidth = 5
  ctx.fillStyle = '#fff7d6'
  ctx.strokeStyle = '#813e29'
  for (let i = 0; i < 2; i++) {
    const t = ((p.action === 'pet' ? time * .65 : p.action === 'think' ? time * .64 : p.progress * 1.25) + i / 3) % 1
    const side = p.nap ? 1 : i % 2 ? -1 : 1
    ctx.save()
    ctx.globalAlpha = amount * Math.min(1, (1 - t) * 6, t * 6)
    ctx.translate(500 + side * (190 + 46 * t + 13 * Math.sin(t * tau)), 273 - 197 * t)
    ctx.rotate(.18 * side)
    ctx.scale(.5 + t * .47, .5 + t * .47)
    if (p.action === 'dance' || p.nap) {
      const text = p.nap ? 'Z' : '♪'
      ctx.strokeText(text, 0, 0)
      ctx.fillText(text, 0, 0)
    } else if (p.think) {
      oval(ctx, 0, 0, 9, 9, '#fff4d9')
    } else heart(ctx, 0, 0, 19, 0)
    ctx.restore()
  }
  ctx.restore()
}

export type Target = 'cushion' | 'dance' | 'wave' | 'snack' | 'jump' | 'hug' | 'nod' | 'shy' | 'pet' | 'confused'
type Hit = { matrix: DOMMatrix; rx: number; ry: number; action: Target }

export function createScene(ctx: Brush, fur: Plush) {
  const hits: Hit[] = []

  // 在每个关节的局部坐标中登记触区，抬起的爪子和歪头后的耳朵依然可点。
  function hit(rx: number, ry: number, action: Target) {
    hits.push({ matrix: ctx.getTransform(), rx, ry, action })
  }

  function limb(a: Point, b: Point) {
    const dx = b.x - a.x, dy = b.y - a.y
    const angle = Math.atan2(-dx, dy)
    ctx.save()
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
    ctx.rotate(angle)
    const half = Math.hypot(dx, dy) / 2 + 32
    ctx.save()
    ctx.scale(1, half / 39)
    // 沿骨骼伸展绒面，保留来自窗户一侧的光照方向。
    ctx.rotate(-angle)
    fur.arm(ctx)
    ctx.restore()
    hit(41, half, 'wave')
    ctx.restore()
  }

  function paw(hand: Rig['left']) {
    const { paw, wrist, palm } = hand
    ctx.save()
    ctx.translate(paw.x, paw.y)
    shade(ctx, 1, 9, 58, 58, '#612712af')
    ctx.rotate(wrist)
    fur.paw(ctx)
    hit(46, 50, 'wave')
    if (palm > .02) {
      ctx.translate(0, -18 * (1 - palm))
      ctx.globalAlpha *= palm
      ctx.scale(.84, .54 + .3 * palm)
      fur.pad(ctx, 0, 13)
      for (const x of [-21, 0, 21]) fur.toe(ctx, x, x ? -12 : -20)
    }
    ctx.restore()
  }

  function foot(side: number, foot: Rig['leftFoot'], p: Pose) {
    ctx.save()
    ctx.translate(foot.x, foot.y)
    ctx.scale(1 + .036 * p.impact, 1 - .064 * p.impact)
    ctx.rotate(foot.angle)
    shade(ctx, -side * 13, -5, 89, 84, '#4c200de8')
    fur.foot(ctx)
    hit(68, 73, 'jump')
    ctx.translate(side * (2 + 5 * p.air), 1 - 4 * p.air)
    ctx.scale(1, 1 - .09 * p.air)
    fur.sole(ctx)
    fur.pad(ctx, 0, 15)
    for (const x of [-22, 0, 22]) fur.toe(ctx, x, x ? -13 : -21)
    ctx.restore()
  }

  function cushion(p: Pose, { x, y }: Point, dragging: boolean) {
    const t = p.hug
    if (!dragging && t < 1) {
      ctx.save()
      ctx.globalAlpha = (1 - t) * Math.max(0, 1 - Math.hypot(x - cushionHome.x, y - cushionHome.y) / 150)
      shade(ctx, cushionHome.x + 10, cushionHome.y + 25, 94, 32, '#69230eee')
      shade(ctx, cushionHome.x + 4, cushionHome.y + 34, 58, 17, '#571d07f0')
      ctx.restore()
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-.18 + .12 * t + p.lean * 1.8 * t + .36 * Math.sin(Math.PI * t))
    const size = .83 + .31 * t
    ctx.scale(size - .095 * p.squeeze, size - .22 * (1 - t) + .05 * p.squeeze)
    if (t > 0 || dragging) shade(ctx, 3, 12, 102, 82, '#421714bf')
    fur.cushion(ctx)
    if (!dragging && !p.grip) hit(78, 70, 'cushion')
    ctx.restore()
  }

  function shadows(p: Pose, rig: Rig, room: Room) {
    ctx.save()
    ctx.globalAlpha = 1 - .52 * p.air
    shade(ctx, rig.pelvis.x + 68 - 127 * room.wet, 488, 335 + p.lift, 75 + p.lift, '#5a2416bc')
    ctx.globalAlpha = 1 - .85 * p.air
    shade(ctx, rig.pelvis.x, 498, 225 + p.lift, 45 + p.lift, '#491603f2')
    for (const foot of [rig.leftFoot, rig.rightFoot]) {
      ctx.globalAlpha = Math.exp(-foot.height / 29)
      shade(ctx, foot.x, 523, 91 + .6 * foot.height, 21 + .4 * foot.height, '#451607eb')
    }
    ctx.restore()
  }

  function draw(room: Room | null, p: Pose, time: number, props: SceneProps = {}) {
    hits.length = 0
    const rig = joints(p, props)
    const { pelvis, head, neck, angle, left, right } = rig
    ctx.save()
    ctx.scale(ctx.canvas.width / 1000, ctx.canvas.height / 600)
    ctx.lineCap = 'round'
    fur.light(room?.wet ?? 0)
    if (room) {
      backdrop(ctx, room, time)
      shadows(p, rig, room)
    }

    ctx.save()
    ctx.translate(pelvis.x, pelvis.y)
    ctx.rotate(p.lean)
    ctx.scale(1 / Math.sqrt(p.squash), p.squash)
    fur.body(ctx, 0, -47)
    fur.belly(ctx, 0, -18)
    ctx.translate(0, -41)
    hit(116, 115, 'hug')
    ctx.restore()
    for (const hand of [left, right]) limb(hand.shoulder, hand.elbow)
    shade(ctx, head.x, neck.y + p.headY * .45, 177, 73, '#491302ff')

    ctx.save()
    ctx.translate(head.x, head.y)
    ctx.rotate(angle)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * 123 - .36 * p.lookX, -96 + p.earDrop + side * 16 * p.ear)
      ctx.rotate(side * p.ear)
      ctx.scale(1, 1 - .004 * p.earDrop)
      fur.ear(ctx)
      fur.inner(ctx, 0, 1)
      shade(ctx, -side * 9, 12, 48, 50, '#7b3519d9')
      hit(61, 61, 'dance')
      ctx.restore()
    }
    face(ctx, fur, p)
    hit(166, 134, 'shy')
    ctx.translate(1.21 * p.lookX, 54 + 1.2 * p.lookY)
    hit(48, 39, 'nod')
    ctx.restore()

    ctx.save()
    ctx.translate(neck.x, neck.y + 13 + p.headY * .49 + 5 * p.lag - 6 * p.air)
    ctx.rotate(p.lean + p.tilt * .57 + p.bow)
    bow(ctx)
    hit(56, 25, 'confused')
    ctx.restore()
    for (const hand of [left, right]) limb(hand.elbow, hand.paw)
    if ((room || p.hug) && !props.carrying) cushion(p, rig.heart, false)
    paw(left)
    paw(right)
    foot(-1, rig.leftFoot, p)
    foot(1, rig.rightFoot, p)
    if (props.carrying && props.cushion) cushion(p, props.cushion, true)
    treat(ctx, p, props.cookie ?? null, rig.cookie, rig.mouth, !props.origin || props.origin === plate)
    accents(ctx, p, time, head)
    ctx.restore()
  }

  function pick(x: number, y: number) {
    const px = x / ctx.canvas.width * 1000, py = y / ctx.canvas.height * 600
    if (px >= 873 && px <= 1000 && py >= 350 && py <= 420) return 'snack'
    for (let i = hits.length - 1; i >= 0; i--) {
      const { matrix, rx, ry, action } = hits[i]
      const point = matrix.inverse().transformPoint({ x, y })
      // 头顶比脸颊窄，不能把露出的耳朵当成额头。
      const v = point.y / ry
      const width = action === 'shy' ? rx * (1 + .085 * v) : rx
      if ((point.x / width) ** 2 + v ** 2 <= 1) return action
    }
  }
  return { draw, pick }
}
