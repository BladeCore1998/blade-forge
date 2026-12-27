import { describe, expect, it } from 'vitest'
import { backgroundSize, camera, compose, formats, journeys, limitPerson, portraits, reframe, startJourney } from './elaina'
import { palette, readPhoto } from './elaina/photo'
import { outlineDistances } from './elaina/sticker'
import { eyeWindows, irisTones, tintIris } from './elaina/iris'
import { drift } from './elaina/landscape'
import { travelerDefaults, travelerPose } from './traveler/motion'
import { voyageDefaults, voyagePose } from './elaina/voyage-motion'
import { flightPose } from './elaina/flight-wind'
import { ridePose } from './elaina/flight-ride'
import { flightView, panorama, reframeFlight } from './elaina/flight-view'
import { hatRig } from './elaina/flight-hat'

describe('云上飞行', () => {
  it.each([[320, 780], [390, 844], [844, 390], [1920, 1080], [3440, 1440]])(
    '%d × %d 大图不露底，半身和面部均保留双眼与笑容', (width, height) => {
      const crop = camera(startJourney()).background
      for (const shot of ['bust', 'face'] as const) {
        const { x, y, w, h } = flightView({ width, height }, shot, crop)
        expect(Math.max(x, y, width - w - x, height - h - y)).toBeLessThan(.001)
        expect(w / h).toBeCloseTo(1192 / 1686, 6)
        expect(x + 748 * w / 1192).toBeGreaterThan(0)
        expect(x + 960 * w / 1192).toBeLessThan(width)
        expect(y + 410 * h / 1686).toBeGreaterThan(0)
        expect(y + 560 * h / 1686).toBeLessThan(height)
      }
    },
  )

  it('竖屏下拖动距离跟手，指针缩放不改变锚点', () => {
    const frame = { width: 390, height: 844 }
    const crop = camera(startJourney()).background
    const start = flightView(frame, 'bust', crop)
    const moved = reframeFlight(frame, 'bust', crop, { x: .12, y: -.04 }, 100)
    const drag = flightView(frame, 'bust', moved)
    expect(drag.x - start.x).toBeCloseTo(390 * .12)
    expect(drag.y - start.y).toBeCloseTo(-844 * .04)
    const zoomed = reframeFlight(frame, 'bust', moved, { x: 0, y: 0 }, 140, { x: .61, y: .42 })
    const view = flightView(frame, 'bust', zoomed)
    expect((390 * .61 - view.x) / view.w).toBeCloseTo((390 * .61 - drag.x) / drag.w)
    expect((844 * .42 - view.y) / view.h).toBeCloseTo((844 * .42 - drag.y) / drag.h)
  })

  it.each([[320, 780], [390, 844], [1080, 1920], [936, 501], [2000, 1200], [3440, 1440]])(
    '%d × %d 的全幅保持人物比例，帽顶和靴底留有余量，横幅保留扫帚两端', (width, height) => {
      const { x, y, w, h } = flightView({ width, height }, 'full', camera(startJourney()).background)
      const scale = w / panorama.width
      expect(h / panorama.height).toBeCloseTo(scale, 6)
      expect(y + 115 * scale).toBeGreaterThan(0)
      expect(y + 845 * scale).toBeLessThan(height)
      expect(x + (width > height ? 59 : 512) * scale).toBeGreaterThan(0)
      expect(x + (width > height ? 1353 : 1180) * scale).toBeLessThan(width)
    },
  )

  it('全幅放大后仍以指针下的原画位置为中心', () => {
    const frame = { width: 936, height: 501 }
    const crop = camera(startJourney()).background
    const anchor = { x: .56, y: .45 }
    const start = flightView(frame, 'full', crop)
    const next = reframeFlight(frame, 'full', crop, { x: 0, y: 0 }, 160, anchor)
    const zoomed = flightView(frame, 'full', next)
    expect((frame.width*anchor.x-zoomed.x)/zoomed.w).toBeCloseTo((frame.width*anchor.x-start.x)/start.w)
    expect((frame.height*anchor.y-zoomed.y)/zoomed.h).toBeCloseTo((frame.height*anchor.y-start.y)/start.h)
  })

  it('全幅双脚错开摆动，踝关节与膝关节各自转动，扫尾相对行李滞后', () => {
    const frames = Array.from({ length: 240 }, (_,i) => ridePose(i*Math.PI/120,68))
    expect(frames.some(p => p.far.knee*p.near.knee < 0)).toBe(true)
    for (const side of ['far','near'] as const) {
      const peak = (joint: 'knee'|'ankle') => {
        const first = frames.slice(0,80).map(frame => frame[side][joint])
        return first.indexOf(Math.max(...first))
      }
      expect(peak('ankle')).toBeGreaterThan(peak('knee'))
    }
    expect(frames.some(p => p.bag*p.sweep < 0)).toBe(true)
    expect(frames.every(p => Math.abs(p.pitch)<.027)).toBe(true)
  })

  it('飞行摆幅归零时关节完全静止，八秒首尾的位置和速度连续', () => {
    const values = (t: number,level: number) => {
      const {far,near,pitch,bag,sweep,flick} = ridePose(t*Math.PI/4,level)
      return [far.knee,far.ankle,near.knee,near.ankle,pitch,bag,sweep,flick]
    }
    expect(values(2.4,0).every(v=>v===0)).toBe(true)
    const start = values(0,100), end = values(8,100)
    const after = values(.001,100), before = values(7.999,100)
    start.forEach((value,i) => {
      expect(value).toBeCloseTo(end[i],10)
      expect(after[i]-value).toBeCloseTo(value-before[i],4)
    })
  })

  it('帽带、帽檐和发梢先后受风，八秒循环首尾连续', () => {
    const at = (t: number) => {
      const pose = flightPose(t, voyageDefaults, 62)
      return [pose.band, pose.brim, pose.edge, pose.crown, pose.air(.35), pose.air(1.21), pose.flutter(.27)]
    }
    expect(at(0)).toEqual(at(8))
    expect(new Set(at(1)).size).toBe(7)
    const end = at(7.999)
    expect(at(0).every((v,i) => Math.abs(v-end[i]) < .01)).toBe(true)
    expect(flightPose(1, voyageDefaults, 0).edge).toBe(0)
    const still = flightPose(1,{ ...voyageDefaults, breeze: 0 },62)
    expect(still.air(.3)).toBe(0)
    expect(Math.abs(still.brim)).toBeGreaterThan(.3)
  })

  it('帽尖和两侧帽檐分别弯曲，扶帽处和头部保持固定', () => {
    const cols = 150, rows = 212
    const rig = hatRig(cols,rows,8)
    const dx = new Float32Array(cols*rows), dy = new Float32Array(cols*rows)
    const index = (x: number,y: number) => y/8*cols+x/8
    rig.bend(dx,dy,flightPose(1.4,voyageDefaults,100))
    expect(dy[index(232,240)]).toBeGreaterThan(15)
    expect(dy[index(1152,104)]).toBeGreaterThan(5)
    expect(dy[index(1160,432)]).toBeLessThan(0)
    for (const i of [index(608,480),index(784,448),index(912,440),index(840,544)]) {
      expect([dx[i],dy[i]]).toEqual([0,0])
    }
  })
})

describe('持杖微动', () => {
  it('默认双眼自然眨动，单眼表情需要主动选择', () => {
    expect(voyageDefaults.expression).toBe('natural')
    const frames = Array.from({ length: 240 }, (_, i) => voyagePose(i / 30, voyageDefaults))
    expect(frames.every(p => p.left === p.right && p.smile === 0)).toBe(true)
    expect(frames.filter(p => p.left === 1).length).toBeGreaterThanOrEqual(3)
    expect(voyagePose(4.1, { ...voyageDefaults, expression: 'wink' })).toMatchObject({ left: 0, right: 1 })
  })
  it('呼吸、视线和发束独立，八秒平滑循环', () => {
    const at = (t: number) => {
      const p = voyagePose(t, voyageDefaults)
      return [p.gazeX, p.gazeY, p.lid, p.chest, p.air(.5), p.air(.95)]
    }
    expect(at(0)).toEqual(at(8))
    expect(at(3)[0]).toBeLessThan(0)
    expect(at(1)[4]).not.toEqual(at(1)[5])
    const still = voyagePose(3, { ...voyageDefaults, breathing: 0, breeze: 0 })
    expect(Math.abs(still.air(.95)) + Math.abs(still.chest)).toBe(0)
    expect(still.gazeX).toEqual(at(3)[0])
  })
})

describe('原创人物晴汐', () => {
  it('自然眨眼双侧同步，俏皮表情额外抬眉、微笑和单侧闭眼', () => {
    expect(travelerPose(1.15, travelerDefaults)).toMatchObject({ left: 1, right: 1 })
    const wink = travelerPose(4, travelerDefaults)
    expect(wink).toMatchObject({ left: 0, right: 1, joy: 1 })
    expect(wink.brow).toBeGreaterThan(0)
    expect(travelerPose(4, { ...travelerDefaults, expression: 'natural' })).toMatchObject({ left: 0, right: 0, joy: 0 })
  })

  it('人物八秒后回到起始姿态，风力与呼吸可独立归零', () => {
    const start = travelerPose(0, travelerDefaults)
    const end = travelerPose(8, travelerDefaults)
    expect([start.lift, start.turn, start.tilt, start.air(1)]).toEqual([end.lift, end.turn, end.tilt, end.air(1)])
    expect(start.air(.3)).not.toEqual(start.air(1.3))
    expect(Math.abs(travelerPose(1, { ...travelerDefaults, breeze: 0 }).air(.5))).toBe(0)
    expect(travelerPose(1, { ...travelerDefaults, breathing: 0 }).lift).toBe(0)
  })
})

describe('动态风景', () => {
  it('海风把花瓣吹向左侧，花田的气流向上，樱花向下飘落', () => {
    const at = (scene: string, t: number) => drift('petals', t, .5, .5, .8, 1.5, scene)
    expect(at('harbor', 2).x).toBeLessThan(at('harbor', 0).x)
    expect(at('meadow', 2).y).toBeLessThan(at('meadow', 0).y)
    expect(at('sakura', 2).y).toBeGreaterThan(at('sakura', 0).y)
  })

  it.each(['petals', 'snow', 'lights'] as const)('%s 由时间确定同一粒子的位置和透明度', effect => {
    const pose = (t: number) => drift(effect, t, .35, .83, .7, 1.5)
    expect(pose(1)).not.toEqual(pose(3))
    expect(pose(1)).toEqual(pose(1))
    for (const time of [0, .22, 16, 600, 7200]) {
      const { x, y, opacity, fold } = pose(time)
      expect(Math.max(Math.abs(x - .5), Math.abs(y - .5))).toBeLessThanOrEqual(.58)
      expect(Math.min(opacity, fold)).toBeGreaterThan(0)
      expect(Math.max(opacity, fold)).toBeLessThanOrEqual(1)
    }
  })
})

describe('伊蕾娜瞳色', () => {
  it('覆盖七只睁开的眼睛，不给闭眼造型着色', () => {
    expect(portraits.map(({ id }) => eyeWindows[id]?.length ?? 0)).toEqual([2, 1, 2, 2, 0])
  })

  it('不同明度的青蓝虹膜转为紫色，保留透明度、皮肤、白色高光和深色瞳孔', () => {
    const fixed = [252, 219, 188, 255, 255, 255, 255, 255, 23, 18, 36, 255, 0, 85, 220, 0]
    for (const tone of irisTones) {
      const pixels = new Uint8ClampedArray([45, 95, 149, 255, 116, 211, 222, 120, ...fixed])
      tintIris(pixels, tone)
      for (const i of [0, 4]) {
        expect(pixels[i + 2]).toBeGreaterThan(pixels[i])
        expect(pixels[i]).toBeGreaterThan(pixels[i + 1])
      }
      expect(pixels[0]).toBeLessThan(pixels[4])
      expect(pixels[7]).toBe(120)
      expect([...pixels.slice(8)]).toEqual(fixed)
    }
  })
})

describe('伊蕾娜本地照片与贴纸', () => {
  it('从同一张照片中分别提取暖光和冷阴影，暗景加深环境色', () => {
    const warm = [255, 190, 92, 255]
    const cool = [8, 24, 84, 255]
    const mixed = palette(new Uint8ClampedArray([...warm, ...cool]))
    const red = (color: string) => parseInt(color.slice(1, 3), 16)
    const blue = (color: string) => parseInt(color.slice(5, 7), 16)
    expect(red(mixed.light)).toBeGreaterThan(blue(mixed.light))
    expect(red(mixed.shade)).toBeLessThan(blue(mixed.shade))
    const strength = (color: number[]) => parseInt(palette(new Uint8ClampedArray(color)).shade.slice(-2), 16)
    expect(strength(cool)).toBeGreaterThan(strength(warm))
  })

  it('在解码前拒绝非图片和过大文件', async () => {
    await expect(readPhoto(new File(['text'], 'test.txt', { type: 'text/plain' }))).rejects.toThrow()
    await expect(readPhoto({ type: 'image/png', size: 25 * 1024 * 1024 + 1 } as File)).rejects.toThrow()
  })

  it('更换照片时重置风景取景，保留人物的位置', () => {
    const picture = startJourney()
    camera(picture).background.zoom = 150
    camera(picture).person.x = .3
    const scene = { ...picture.scene, focus: .5, photo: { image: document.createElement('canvas'), thumb: '' } }
    const next = compose(picture, { scene })
    expect(camera(next).background).toEqual({ x: .5, y: .5, zoom: 100 })
    expect(camera(next).person.x).toBe(.3)
    expect(camera(picture).background.zoom).toBe(150)
  })

  it('白边向轮廓的四周等距扩展，忽略极淡的杂点', () => {
    const pixels = new Uint8ClampedArray(9 * 9 * 4)
    pixels[40 * 4 + 3] = 255
    pixels[42 * 4 + 3] = 3
    const d = outlineDistances(pixels, 9)
    expect(d[40]).toBe(0)
    expect([d[39], d[41], d[31], d[49]]).toEqual([3, 3, 3, 3])
    expect([d[30], d[32], d[48], d[50]]).toEqual([4, 4, 4, 4])
    expect(d[42]).toBe(6)
  })
})

describe('伊蕾娜取景', () => {
  it('人物沿双指中点缩放，再跟随中点移动', () => {
    const picture = startJourney()
    const origin = camera(picture).person
    const anchor = { x: .45, y: .5 }
    const delta = { x: -.1, y: .03 }
    const next = reframe(picture, 'person', origin, delta, 150, 16 / 9, anchor)
    expect(next.x).toBeCloseTo(anchor.x + delta.x + (origin.x - anchor.x) * 1.5)
    expect(next.y).toBeCloseTo(anchor.y + delta.y + (origin.y - anchor.y) * 1.5)
    expect(origin.zoom).toBe(100)
  })

  it('换装与翻转为提灯留出空间，保留手动放大的风景', () => {
    const picture = startJourney(journeys[0], formats[2])
    const scenery = { zoom: 145, x: .85, y: .5 }
    camera(picture).background = scenery
    const lamp = compose(picture, { portrait: journeys[3].portrait, scene: journeys[3].scene })
    expect(camera(lamp).person.x).toBeGreaterThan(.5)
    const flipped = compose(lamp, { mirror: true })
    expect(camera(flipped).person.x).toBeCloseTo(1 - camera(lamp).person.x)
    expect(camera(flipped).background).toEqual(scenery)
    expect(camera(compose(flipped, { format: formats[0] })).background.x).toBe(journeys[3].scene.focus)
  })

  for (const format of formats) {
    it(format.name + '缩小、拖动到极限时半身像底边仍在画面外', () => {
      for (const portrait of portraits) {
        const point = limitPerson(portrait, format, { x: -5, y: -5, zoom: 60 })
        expect(point.x).toBeGreaterThan(0)
        expect(point.y + (1 - portrait.eyeY) * format.scale * .6).toBeGreaterThanOrEqual(1 - 1e-9)
      }
    })

    it(format.name + '风景缩放保持指针下的地标不动，拖动不露白边', () => {
      const picture = startJourney(journeys[0], format)
      const initial = camera(picture).background
      const anchor = { x: .37, y: .62 }
      for (const aspect of [1.5, 16 / 9]) {
        const next = reframe(picture, 'background', initial, { x: 0, y: 0 }, 160, aspect, anchor)
        const edge = reframe(picture, 'background', next, { x: 9, y: -9 }, 300, aspect)
        expect(edge).toEqual({ x: 0, y: 1, zoom: 200 })
        const before = backgroundSize(aspect, format, initial.zoom)
        const after = backgroundSize(aspect, format, next.zoom)
        for (const axis of ['x', 'y'] as const) {
          expect(before[axis]).toBeGreaterThanOrEqual(1)
          const from = (anchor[axis] + (before[axis] - 1) * initial[axis]) / before[axis]
          const to = (anchor[axis] + (after[axis] - 1) * next[axis]) / after[axis]
          expect(to).toBeCloseTo(from)
        }
      }
    })
  }
})
