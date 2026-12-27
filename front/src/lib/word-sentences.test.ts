import { describe, expect, it } from 'vitest'
import { bank } from './word-bank'
import { report, reviewWords } from './vocabulary'
import { applySentence, fillBlank, gradeSentence, lessons, matchingLesson } from './word-sentences'
import { material } from './materials'

describe('长难句精读', () => {
  it('每组 3 句，5 个不同词，覆盖所有精讲词并匹配分段音频', () => {
    const cues = material('word-sentence-cues')
    expect(lessons).toHaveLength(36)
    expect(cues).toHaveLength(lessons.length)
    for (const [key, pool] of Object.entries(bank)) {
      const items = lessons.filter(item => item.group === key)
      expect(items).toHaveLength(3)
      expect(new Set(items.flatMap(lesson => lesson.words))).toEqual(new Set(pool.slice(0, 15)))
    }
    const ends = [0, 0, 0]
    for (const lesson of lessons) {
      expect(lesson.text.split(' ').length).toBeGreaterThanOrEqual(20)
      expect(lesson.text).not.toMatch(/\[|\]/)
      expect(lesson.translation).toMatch(/[一-鿿]/)
      expect(new Set(lesson.words).size).toBe(5)
      expect(new Set(lesson.answers).size).toBe(3)
      expect(lesson.grammar && lesson.explain && lesson.question && lesson.core).toBeTruthy()
      for (const word of lesson.words) {
        expect(lesson.text.match(new RegExp('\\b' + word.term + '\\b', 'gi'))).toHaveLength(1)
      }
      expect(cues[lesson.id]).toHaveLength(lesson.parts.length + 2)
      cues[lesson.id].forEach(([start, length], i) => {
        const track = Math.min(i, 2)
        expect(start).toBeGreaterThan(ends[track])
        expect(length).toBeGreaterThan(22050 * .15)
        ends[track] = start + length
      })
    }
  })

  it('按当前词卡和难度匹配，已完成后避开重复', () => {
    const profile = { goal: 'work' as const, level: 2 as const, size: 5 }
    const lesson = matchingLesson(profile, bank['work-2'].slice(5, 10), new Map(), new Map())
    expect(lesson.title).toBe('预算附件')
    const done = new Map([[lesson.id, 'passed' as const]])
    expect(matchingLesson(profile, [], new Map(), done).id).not.toBe(lesson.id)
    expect(matchingLesson(profile, lessons[0].words, new Map(), done)).toBe(lessons[0])
    expect(matchingLesson(profile, bank['daily-1'].slice(20, 25), new Map(), done).group).toBe('work-2')
  })

  it('移动词语交换位置，核对空缺和错词，分开判断语法和填空', () => {
    const lesson = lessons[0]
    const { words, answers } = lesson
    const moved = fillBlank(words, 0, words[1])
    expect(moved.slice(0, 2)).toEqual([words[1], words[0]])
    const result = gradeSentence(lesson, fillBlank(moved, 4, null), answers[0])
    expect(result).toMatchObject({ hits: 2, grammarCorrect: true, passed: false })
    const memory = applySentence(new Map(), result, false)
    expect(reviewWords(memory)).toEqual([words[0], words[1], words[4]])
    expect(report(memory).focus?.skill).toBe('cloze')
    const grammarMiss = gradeSentence(lesson, words, answers[1])
    expect(grammarMiss).toMatchObject({ hits: 5, grammarCorrect: false, passed: false })
    expect(reviewWords(applySentence(new Map(), grammarMiss, false))).toEqual([])
    const corrected = gradeSentence(lesson, words, answers[0])
    expect(corrected.passed).toBe(true)
    expect(applySentence(memory, corrected, true).get(words[0])?.mark).toBe('corrected')
  })
})
