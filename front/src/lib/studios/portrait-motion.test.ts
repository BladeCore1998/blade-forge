import { describe, expect, it } from 'vitest'
import { defaults, geometry, loopSeconds, pose, readCutout } from './portrait-motion'

describe('本地立绘微动', () => {
  it('眼位顺序不改变中点、间距和倾角', () => {
    const a = { x: 10, y: 24 }, b = { x: 90, y: 84 }
    expect(geometry(a, b)).toEqual({ x: 50, y: 54, d: 100, angle: Math.atan2(60, 80) })
    expect(geometry(b, a)).toEqual(geometry(a, b))
  })

  it('两侧发束有相位差，所有姿态在一个周期后复位', () => {
    const a = pose(.3, defaults), b = pose(.3 + loopSeconds, defaults)
    expect(a.left).not.toBeCloseTo(a.right, 4)
    expect(a.left).not.toBeCloseTo(a.leftTip, 4)
    const linked = pose(.3, { ...defaults, follow: 0 })
    expect(linked.left).toBe(linked.leftTip)
    for (const key of Object.keys(a) as (keyof typeof a)[]) {
      expect(a[key]).toBeCloseTo(b[key], 10)
    }
  })

  it('一轮中两次眨眼，闭合比睁开更快，各项可独立关闭', () => {
    for (const t of [1.33, 4.74]) {
      expect(pose(t, defaults).leftClosed).toBe(1)
      expect(pose(t - .1, defaults).leftClosed).toBe(0)
      expect(pose(t + .1, defaults).leftClosed).toBeGreaterThan(0)
      expect(pose(t + .16, defaults).leftClosed).toBe(0)
      const still = pose(t, { ...defaults, wind: 0, breath: 0, blink: false })
      expect(Object.values(still).every(value => value === 0)).toBe(true)
    }
  })

  it('单眼轻眨只改变第一次眨眼，第二次双眼同时闭合', () => {
    const left = { ...defaults, wink: 'left' as const }
    expect(pose(1.45, left)).toMatchObject({ leftClosed: 1, rightClosed: 0 })
    expect(pose(1.45, { ...defaults, wink: 'right' })).toMatchObject({ leftClosed: 0, rightClosed: 1 })
    expect(pose(4.74, left)).toMatchObject({ leftClosed: 1, rightClosed: 1 })
    expect(pose(1.45, { ...left, blink: false })).toEqual(pose(1.45, { ...defaults, blink: false }))
  })

  it('在解码前拒绝非透明图片格式和过大文件', async () => {
    await expect(readCutout(new File(['test'], 'test.jpg', { type: 'image/jpeg' }))).rejects.toThrow()
    await expect(readCutout({ type: 'image/png', size: 25 * 1024 * 1024 + 1 } as File)).rejects.toThrow()
  })
})
