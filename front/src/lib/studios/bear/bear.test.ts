import { describe, expect, it } from 'vitest'
import { caption, gestures, localReply, steps, type Action } from './chat'
import { createPlayer, duration, pose } from './motion'
import { rainSample, reactions } from './sound'

describe('麦麦的动作', () => {
  it.each([
    ['你好', 'wave'], ['今天很累', 'hug'], ['不开心', 'hug'], ['可以点头吗', 'nod'],
    ['跳支舞吧', 'dance'], ['晚安', 'sleep'], ['真可爱', 'shy'], ['跳起来', 'jump'],
    ['摸摸你的头', 'pet'], ['想吃饼干吗', 'snack'], ['今晚不想抱抱', 'nod'], ['不要再跳舞', 'nod'],
    ['送你一颗爱心', 'hug'], ['你为什么叫麦麦？', 'wave'],
    ['歪歪头', 'confused'], ['假装生气', 'angry'], ['吓一跳', 'surprised'], ['委屈', 'sad'], ['哈哈哈', 'laugh'],
    ['我很生气', 'nod'], ['我对你很生气', 'nod'], ['我有点委屈', 'nod'], ['我很困惑', 'nod'],
    ['我想看生气的样子', 'angry'], ['抱臂跺跺脚', 'angry'], ['别生气，笑一个', 'laugh'],
    ['我好生气，抱抱我', 'hug'], ['不要哭哭', 'nod'],
  ])('%s 触发 %s', (message, action) => {
    const response = localReply(message)
    expect(response.action).toBe(action)
    expect(localReply('再来一次', response).action).toBe(action)
  })

  it('按请求顺序表演，跳过不想做的动作，重复时保留整组动作', () => {
    const reply = localReply('先挥挥手，不要跳舞，再给我一个拥抱，最后点头')
    expect(steps(reply)).toEqual(['wave', 'hug', 'nod'])
    expect(steps(localReply('再来一次', reply))).toEqual(steps(reply))
    expect(steps(localReply('摸摸头，再吃饼干，跳个舞，然后睡觉'))).toEqual(['pet', 'snack', 'dance'])
    const show = localReply('先疑惑，再生气，最后大笑')
    expect(steps(show)).toEqual(['confused', 'angry', 'laugh'])
    expect(steps(localReply('再来一次', show))).toEqual(steps(show))
    expect(steps(localReply('惊讶！别哭，笑一笑'))).toEqual(['surprised', 'laugh'])
    expect(localReply('抱抱', localReply('抱抱')).reply).not.toBe(localReply('抱抱').reply)
  })

  it('队列支持暂停、继续，抚摸时保持姿势，松手后恢复', () => {
    const order: string[] = []
    const player = createPlayer(name => order.push(name))
    const run = (dt: number, pet = false) => player.update(dt, 1, 0, 0, pet)
    player.play('wave', ['snack', 'pet'])
    run(duration.wave)
    player.pause(true)
    const frozen = run(0)
    expect(run(10)).toEqual(frozen)
    player.pause(false)
    run(duration.snack)
    expect(run(12, true).pet).toBe(1)
    run(duration.pet)
    expect(order).toEqual(['wave', 'snack', 'pet', 'idle'])
  })

  it('途中换动作从实际姿势接续，清除上次排队的动作', () => {
    const player = createPlayer(() => {})
    player.play('shy', ['dance'])
    const previous = player.update(1, 1, 0, 0, false)
    player.play('hug')
    expect(player.update(0, 1, 0, 0, false).left).toBe(previous.left)
    expect(player.update(duration.hug, 4, 0, 0, false).action).toBe('idle')
  })

  it('各动作结束时自然回到原来的位置', () => {
    const rest = pose('idle', 0, 1, .1, .25)
    for (const action of Object.keys(gestures) as Action[]) {
      const end = pose(action, 1, 1, .1, .25)
      for (const prop of ['lift', 'tilt', 'squash', 'lean', 'headY', 'kick', 'lookX', 'lookY', 'left', 'right', 'bow'] as const) {
        expect(end[prop]).toBeCloseTo(rest[prop])
      }
    }
  })

  it('台词依次跟随动作，长回复按字符截取，独立播放不带出下一步', () => {
    const reply = localReply('挥手，跳舞，再抱抱')
    expect(steps(reply).map((_, i) => caption(reply, i))).toEqual(['先挥挥手', '再跳支舞', '再抱抱你！'])
    expect(caption({ ...reply, reply: '好！' }, 1)).toBe('')
    expect(caption({ ...reply, reply: '🐻'.repeat(24) }, 0)).toBe('🐻'.repeat(15) + '…')
    const sequence: string[] = []
    const player = createPlayer((action, step) => sequence.push(action + step))
    player.play('dance', [], 1)
    player.update(duration.dance, 0, 0, 0, false)
    expect(sequence).toEqual(['dance1', 'idle0'])
  })

  it('抱紧时靠垫有形变，松手时回到桌面', () => {
    expect(pose('hug', .5, 0, 0, 0).squeeze).toBeCloseTo(1)
    expect(pose('hug', 1, 0, 0, 0).hug).toBe(0)
    expect(pose('hug', 1, 0, 0, 0).squeeze).toBe(0)
  })
})

describe('桌上小熊的本地音效', () => {
  it('每个动作都有独立的语气音，音频格不重叠', () => {
    const slots: number[] = []
    for (const action of Object.keys(gestures) as Action[]) {
      const cue = reactions[action]
      expect(cue.at).toBeGreaterThan(0)
      expect(cue.at).toBeLessThan(1)
      expect(cue.slots.length).toBeGreaterThan(0)
      slots.push(...cue.slots)
    }
    expect(slots.sort((a, b) => a - b)).toEqual(Array.from({ length: 17 }, (_, i) => i))
  })

  it('备用雨声有效、不过载且首尾平滑', () => {
    const data = rainSample(44100)
    let peak = 0
    for (const value of data) peak = Math.max(peak, Math.abs(value))
    expect(peak).toBeGreaterThan(.02)
    expect(peak).toBeLessThan(1)
    expect(Math.abs(data[0]) + Math.abs(data[data.length - 1])).toBe(0)
  })
})
