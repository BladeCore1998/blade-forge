import { describe, expect, it } from 'vitest'
import { kana, record, rowOf, type Progress } from './kana'
import { advance, guidedRound, newRound, submit, type Round } from './kana-round'

function answer(round: Round, correct: boolean) {
  const { answer, choices } = round.deck[round.index]
  return advance(submit(round, correct ? answer : choices.find(k => k !== answer)))
}

describe('分行速记', () => {
  it('每行每音两种题型各一次，首次全对不加题', () => {
    for (const item of kana.filter(k => k.column === 1)) {
      const pool = rowOf(item)
      for (const second of ['pair', 'listening'] as const) {
        let round = guidedRound(pool, 'kata', second)
        for (const mode of ['reading', second]) {
          const batch = round.deck.filter(q => q.mode === mode)
          expect(new Set(batch.map(q => q.answer))).toEqual(new Set(pool))
        }
        for (const question of round.deck) {
          expect(question.answer).not.toBe(round.deck[round.index - 1]?.answer)
          round = answer(round, true)
        }
        expect(round.index).toBe(pool.length * 2)
        expect(round.deck[round.index]).toBeUndefined()
      }
    }
  })

  it('第一轮错只补认字，第二轮错补两题，错选项会再次出现，补题答对正好达到掌握条件', () => {
    const pool = rowOf(kana[0])
    let round = guidedRound(pool, 'hira', 'listening')
    let progress: Progress = {}
    while (round.index < round.initialCount) {
      const { answer: item, mode } = round.deck[round.index]
      const correct = item !== (mode === 'reading' ? pool[0] : pool[1])
      round = answer(round, correct)
      progress = record(progress, item, correct)
    }
    const extra = round.deck.slice(round.initialCount)
    expect(extra).toHaveLength(3)
    expect(extra.filter(q => q.answer === pool[0]).map(q => q.mode)).toEqual(['reading'])
    expect(extra.filter(q => q.answer === pool[1]).map(q => q.mode)).toEqual(['listening', 'reading'])
    for (const q of extra) {
      const previous = round.deck.findIndex(k => k.answer === q.answer && k.mode === q.mode)
      const attempt = round.attempts[previous]
      if (!attempt.correct) expect(q.choices).toContain(attempt.choice)
      round = answer(round, true)
      progress = record(progress, q.answer, true)
    }
    expect(pool.every(k => progress[k.index] === 'known')).toBe(true)
    expect(round.deck[round.index]).toBeUndefined()
  })

  it('全部跳过或只有一个待复习音时也有上限，不能重复提交', () => {
    for (const pool of [rowOf(kana[45]), [kana[45]]]) {
      let round = guidedRound(pool, 'hira', 'pair')
      for (let i = 0; i < pool.length * 4; i++) {
        expect(advance(round)).toBe(round)
        const checked = submit(round)
        expect(submit(checked, round.deck[i].answer)).toBe(checked)
        round = advance(checked)
      }
      expect(round.deck).toHaveLength(pool.length * 4)
      expect(round.attempts.every(a => !a.correct)).toBe(true)
    }
  })

  it('普通测验不会自动追加题目，跳过不会误交草稿', () => {
    const round = { ...newRound([kana[11]], 'typing', 'hira'), draft: 'ＳＨＩ' }
    expect(submit(round, round.draft).attempts[0].correct).toBe(true)
    const skipped = submit(round)
    expect(skipped.attempts[0]).toMatchObject({ correct: false, text: '' })
    expect(skipped.draft).toBe('')
    expect(skipped.deck).toHaveLength(1)
  })
})
