import { describe, expect, it } from 'vitest'
import { kana, maskedWord, optionText, questions, rowOf, usesAudio, type Mode } from './kana'

describe('五十音图', () => {
  it('平片假名、罗马字和音频时间槽一一对应，例词包含目标平假名', () => {
    expect(kana.map(k => k.hira).join('')).toBe('あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん')
    expect(kana.map(k => k.kata).join('')).toBe('アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン')
    expect(new Set(kana.map(k => k.romaji)).size).toBe(46)
    kana.forEach((k, i) => {
      expect(k.index).toBe(i)
      expect(k.word).toContain(k.hira)
    })
    expect(rowOf(kana[35]).map(k => k.romaji)).toEqual(['ya', 'yu', 'yo'])
    expect(rowOf(kana[45]).map(k => k.romaji)).toEqual(['wa', 'wo', 'n'])
  })

  it('例词里目标假名的每一次出现都遮住，包括重复音、助词和拨音', () => {
    for (const k of kana) {
      expect(maskedWord(k)).not.toContain(k.hira)
      expect(maskedWord(k).replaceAll('＿', k.hira)).toBe(k.word)
    }
    expect(maskedWord(kana[31])).toBe('＿＿')
    expect(maskedWord(kana[44])).toBe('みず＿のむ')
    expect(maskedWord(kana[45])).toBe('ほ＿')
  })

  it.each<Mode>(['listening', 'reading', 'pair', 'word'])('%s 的每道题只有一个答案，支持单题复习', mode => {
    for (const pool of [kana, rowOf(kana[35]), [kana[4], kana[44]], [kana[45]]]) {
      const deck = questions(pool, mode)
      expect(new Set(deck.map(q => q.answer))).toEqual(new Set(pool))
      for (const { answer, choices } of deck) {
        expect(choices).toContain(answer)
        expect(choices).toHaveLength(4)
        expect(new Set(choices.map(k => optionText(k, mode, 'hira'))).size).toBe(4)
        if (usesAudio(mode)) {
          expect(new Set(choices.map(k => k.romaji.replace(/^wo$/, 'o'))).size).toBe(4)
        }
      }
    }
    expect(questions(kana, mode, 10)).toHaveLength(10)
  })
})
