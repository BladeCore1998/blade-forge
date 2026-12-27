import { tau } from '../paint'

export type TravelerOptions = {
  expression: 'natural' | 'joy' | 'wink'
  breeze: number
  breathing: number
}

export const travelerDefaults: TravelerOptions = { expression: 'wink', breeze: 64, breathing: 56 }

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

export function travelerPose(seconds: number, options: TravelerOptions) {
  const t = seconds % 8
  const phase = t * tau / 8
  const wave = Math.sin
  // 闭眼快，睁眼慢。眨眼、侧头与笑容共用时间线，各自有不同的起落时刻。
  const beat = (at: number, close: number, hold: number, release: number) =>
    smooth((t - at + close) / close) * (1 - smooth((t - at - hold) / release))
  const blink = Math.max(beat(1.14, .11, .045, .19), beat(6.55, .12, .04, .21))
  const coy = options.expression === 'wink'
  const wink = coy ? beat(3.88, .155, .26, .24) : 0
  const nod = coy ? beat(4.05, .58, .04, .74) : 0
  const joy = options.expression === 'joy' ? .82 + .15 * wave(phase * 3) : coy ? beat(4, .68, .31, .82) : 0
  const wind = options.breeze / 100
  const breath = options.breathing / 100
  const air = (lag: number) => wind * (wave(phase * 2 - lag) + .46 * wave(phase * 3 - lag * 1.4) + .19 * wave(phase * 5 - lag * 2))
  const chest = (wave(phase * 2) + .17 * wave(phase * 4 - .9)) * breath
  return {
    air, chest, joy,
    lift: chest * 13 - 9 * nod,
    tilt: -.046 + .046 * breath * wave(phase - .75) + .104 * nod,
    turn: 5.5 * breath * wave(phase * 2 - .4) + nod * 6,
    left: blink, right: Math.max(wink, blink),
    gazeX: 8 * beat(1.2, .17, .68, .33) - 6 * beat(5.81, .27, .63, .21),
    gazeY: 2 * wave(phase * 2 + .25) - 1.5 * joy,
    brow: 3 * beat(2.3, .34, .28, .45) + 5 * joy,
  }
}

export type Pose = ReturnType<typeof travelerPose>
