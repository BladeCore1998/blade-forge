import { describe, expect, it } from 'vitest'
import { cushionHome } from './cushion'
import { bites, createPlayer, duration, landings, pose, stomps, type Motion } from './motion'
import { joints } from './rig'

function frame(action: Motion, t: number) {
  return pose(action, t, t * duration[action], 0, 0)
}

describe('麦麦的关节和接触位置', () => {
  it('疑惑时歪头挠脸，再缩爪向另一边歪头', () => {
    const puzzled = frame('confused', .38)
    const { head, right } = joints(puzzled)
    expect(puzzled.tilt).toBeGreaterThan(.2)
    expect(right.paw.y - head.y).toBeLessThan(90)
    expect(right.paw.x).toBeGreaterThan(head.x)
    expect(frame('confused', .75).tilt).toBeLessThan(-.1)
    expect(frame('confused', .8).ponder).toBe(0)
  })

  it('生气时交叉双爪，两次跺脚由重到轻，落脚后耳朵才下沉', () => {
    const first = joints(frame('angry', .305))
    const second = joints(frame('angry', .565))
    expect(first.left.paw.x).toBeGreaterThan(first.right.paw.x)
    expect(first.leftFoot.height).toBe(0)
    expect(first.rightFoot.height).toBeGreaterThan(second.rightFoot.height)
    expect(second.rightFoot.height).toBeGreaterThan(15)
    for (const contact of stomps) {
      const landing = frame('angry', contact)
      expect(joints(landing).rightFoot.height).toBeCloseTo(0)
      expect(frame('angry', contact + .045).earDrop).toBeGreaterThan(landing.earDrop)
    }
  })

  it('惊讶时先弹脚再捧脸，委屈时先掉泪再擦，大笑时眯眼捧腹', () => {
    expect(joints(frame('surprised', .18)).leftFoot.height).toBeGreaterThan(10)
    const { head, left, right } = joints(frame('surprised', .4))
    expect(Math.max(left.paw.y, right.paw.y) - head.y).toBeLessThan(100)
    expect(frame('sad', .42).tear).toBeCloseTo(1)
    expect(frame('sad', .6)).toMatchObject({ tear: 0, wipe: 1 })
    const laughing = frame('laugh', .57)
    expect(laughing.closed).toBe(1)
    expect(laughing.smile).toBeGreaterThan(.9)
    expect(joints(laughing).right.paw.x - joints(laughing).left.paw.x).toBeLessThan(120)
  })

  it('起跳前下蹲、腾空时重心做抛物运动，落地后头和耳朵延迟回弹', () => {
    expect(frame('jump', .115).squash).toBeLessThan(.95)
    expect(frame('jump', .115).lift).toBe(0)
    for (const [i, start] of [.17, .565].entries()) {
      const end = landings[i]
      const middle = (start + end) / 2
      const a = frame('jump', middle - .05)
      const b = frame('jump', middle)
      const c = frame('jump', middle + .05)
      expect(a.lift).toBeCloseTo(c.lift)
      const gravity = (2 * b.lift - a.lift - c.lift) / (.05 * duration.jump) ** 2
      expect(gravity).toBeCloseTo(1720, -2)
      expect(frame('jump', end).lift).toBe(0)
      expect(frame('jump', end + .05).squash).toBeLessThan(.95)
      expect(frame('jump', end + .07).earDrop).toBeGreaterThan(frame('jump', end).earDrop)
    }
  })

  it('空中收到新指令仍先落地，不能悬停或穿过桌面', () => {
    const player = createPlayer(() => {})
    player.play('jump')
    const run = (t: number) => player.update(t * duration.jump, 1, 0, 0, false)
    const start = run(.235)
    player.play('wave')
    const rise = run(.045)
    expect(rise.action).toBe('wave')
    expect(rise.lift).toBeGreaterThan(start.lift)
    expect(run(.15).lift).toBeCloseTo(0)
    expect(run(.052).impact).toBeGreaterThan(.95)
    expect(run(.095).lift).toBe(0)
  })

  it('抱枕先由左爪触到，抱紧时两爪包住两边，再放回原位', () => {
    const pickup = joints(frame('hug', .145))
    expect(pickup.heart).toEqual(cushionHome)
    expect(pickup.left.paw.x - pickup.heart.x).toBeLessThan(63)
    expect(pickup.head.x).toBeLessThan(450)
    const hug = joints(frame('hug', .5))
    expect(hug.left.paw.x).toBeLessThan(hug.heart.x)
    expect(hug.right.paw.x).toBeGreaterThan(hug.heart.x)
    expect(hug.right.paw.x - hug.left.paw.x).toBeCloseTo(160, -1)
    expect(joints(frame('hug', .92)).heart).toEqual(cushionHome)
  })

  it('饼干在两次咬合时都到达嘴边，转头也不脱手', () => {
    for (const t of bites) {
      for (const x of [-1, 0, 1]) {
        const { cookie, mouth, left, right } = joints(pose('snack', t, 1, x, -.5))
        expect(cookie.x).toBeCloseTo(mouth.x)
        expect(cookie.y - mouth.y).toBeCloseTo(29)
        expect(cookie.x - left.paw.x).toBeCloseTo(55)
        expect(right.paw.x - cookie.x).toBeCloseTo(55)
      }
    }
  })

  it('拖到头顶的道具不会拉长手臂，挥手时腕部能单独翻转', () => {
    const cushion = { x: 440, y: 115 }
    for (let i = 0; i <= 30; i++) {
      const { left, right } = joints(pose('hug', i / 100, 1, 0, 0, true), { cushion })
      for (const { shoulder, paw } of [left, right]) {
        expect(Math.hypot(shoulder.x - paw.x, shoulder.y - paw.y)).toBeLessThanOrEqual(151.001)
      }
    }
    const a = joints(frame('wave', .27)), b = joints(frame('wave', .375))
    expect(a.left.wrist - b.left.wrist).toBeGreaterThan(.8)
    expect(Math.abs(a.left.paw.x - b.left.paw.x)).toBeGreaterThan(40)
    expect(Math.abs(a.leftFoot.x - b.leftFoot.x)).toBeLessThan(2)
  })

  it('转头跟随在不同刷新率下保持一致，暂停时完全定格', () => {
    function follow(fps: number) {
      const player = createPlayer(() => {})
      for (let i = 1; i <= fps / 5; i++) player.update(1 / fps, i / fps, .9, -.3, false)
      player.pause(true)
      const saved = player.update(0, .2, 0, 0, false)
      expect(player.update(1, 1.2, -1, 1, false)).toEqual(saved)
      return saved
    }
    const slow = follow(30), fast = follow(120)
    expect(fast.lookX).toBeGreaterThan(5)
    expect(slow.lookX).toBeCloseTo(fast.lookX)
    expect(slow.ear).toBeCloseTo(fast.ear)
    expect(slow.pupilX).toBeCloseTo(fast.pupilX)
  })
})
