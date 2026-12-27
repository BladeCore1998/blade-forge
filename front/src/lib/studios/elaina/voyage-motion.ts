import type { TravelerOptions } from '../traveler/motion'

export const voyageDefaults: TravelerOptions = { expression: 'natural', breeze: 58, breathing: 28 }

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * u * (10 - 15 * u + 6 * u * u)
}

// 八秒首尾连续。只返回局部关节的位移，人物没有整体平移、缩放或点头。
export function voyagePose(seconds: number, options: TravelerOptions) {
  const t = seconds % 8
  const phase = t * Math.PI / 4
  const hold = (at: number, approach: number, rest: number, returnTime: number) =>
    smooth((t - at + approach) / approach) * (1 - smooth((t - at - rest) / returnTime))
  const blink = Math.max(hold(1.62, .135, .072, .23), hold(6.21, .145, .062, .24))
  const wink = options.expression === 'wink' ? hold(4.02, .17, .23, .3) : 0
  const aside = hold(2.68, .32, 1.18, .47)
  const down = hold(5.89, .42, .3, .45)
  const smile = options.expression === 'joy' ? .9 : wink * .62
  const chest = options.breathing / 100 * (Math.sin(2 * phase - .6) + .12 * Math.sin(4 * phase - .7))
  const air = (delay: number) => {
    const p = phase - delay
    return options.breeze / 100 * (.88 * Math.sin(2*p) + .35 * Math.sin(p + 1.1) + .17 * Math.sin(3*p - .4))
  }
  return {
    air, chest, smile, left: blink, right: Math.max(wink, blink),
    gazeX: -1.46 * aside + .66 * down,
    gazeY: -.38 * aside + .87 * down,
    lid: .28 * aside + 1.55 * down + .48 * smile,
    glint: .055 * Math.sin(phase + .48),
  }
}

export type VoyagePose = ReturnType<typeof voyagePose>
