import { describe, expect, it } from 'vitest'
import { kana, matchesReading, priorityPractice, questions, record, wordReading, type Progress } from './kana'
import { contrast } from './kana-contrast'
import { loadMaterial } from './materials'
import { checkStroke } from './kana-writing'

describe('五十音练习', () => {
  it.skipIf(!process.env.RESOURCE_ORIGIN)('全部字形都有字帖、易混字和可读例词', async () => {
    const { paths } = await loadMaterial('kana-strokes', process.env.RESOURCE_ORIGIN)
    expect(Object.keys(paths)).toHaveLength(92)
    expect(Object.values(paths).flat()).toHaveLength(212)
    for (const entry of kana) {
      for (const script of ['hira', 'kata'] as const) {
        expect(paths[entry[script]].length).toBeGreaterThan(0)
        const pair = contrast(entry, script)!
        expect(pair.partner).toBeDefined()
        expect(pair.partner).not.toBe(entry)
        expect(contrast(pair.partner, script, entry)?.hint).toBe(pair.hint)
      }
      expect(wordReading(entry)).toMatch(/^[a-z ]+$/)
    }
    expect(wordReading(kana[44])).toBe('mizu o nomu')
    expect(wordReading(kana[45])).toBe('hon')
  })

  it('易混专项包含对应干扰项，听辨仍然避开同音', () => {
    for (const mode of ['pair', 'reading', 'listening'] as const) {
      const partner = (k: typeof kana[number]) => contrast(k, 'hira')!.partner
      for (const { answer, choices } of questions(kana, mode, 46, partner)) {
        if (mode === 'listening' && answer.hira === 'を') expect(choices).not.toContain(kana[4])
        else expect(choices).toContain(partner(answer))
        expect(new Set(choices).size).toBe(4)
      }
    }
  })

  it('默写不提供选项，支持全角、大小写和常用拼法', () => {
    expect(questions(kana, 'typing').every(q => !q.choices.length)).toBe(true)
    expect(matchesReading(kana[11], ' ＳｈＩ ')).toBe(true)
    expect(matchesReading(kana[11], 'si')).toBe(true)
    expect(matchesReading(kana[16], 'TI')).toBe(true)
    expect(matchesReading(kana[17], 'tu')).toBe(true)
    expect(matchesReading(kana[44], 'o')).toBe(true)
    expect(matchesReading(kana[0], 'a a')).toBe(false)
    expect(matchesReading(kana[0], '')).toBe(false)
  })

  it('两次连续答对才掌握，答错后优先复习，再安排答对一次和未练的字', () => {
    let progress: Progress = {}
    progress = record(progress, kana[1], true)
    progress = record(progress, kana[2], true)
    progress = record(progress, kana[2], true)
    expect(progress[2]).toBe('known')
    expect(priorityPractice(progress, 10)).not.toContain(kana[2])
    progress = record(progress, kana[2], false)
    expect(progress[2]).toBe('review')
    expect(priorityPractice(progress, 2)).toEqual([kana[2], kana[1]])
    expect(record(progress, kana[2], true)[2]).toBe('once')
    expect(new Set(priorityPractice(progress)).size).toBe(10)
  })

  it('同一笔书写速度不同也能匹配，逆向、过短、绕远或中间偏离时给出反馈', () => {
    const guide = { length: 64, points: Array.from({ length: 33 }, (_, i) => ({ x: i * 2 + 10, y: 32 })) }
    const a = { x: 10, y: 32 }
    const b = { x: 74, y: 32 }
    expect(checkStroke([a, { x: 20, y: 36 }, b], guide)).toBe('')
    expect(checkStroke([b, a], guide)).toContain('方向')
    expect(checkStroke([a, a], guide)).toContain('没写完')
    expect(checkStroke([a, { x: 44, y: 100 }, b], guide)).toContain('绕')
    expect(checkStroke([a, { x: 42, y: 58 }, b], guide)).toContain('中间')
  })
})
