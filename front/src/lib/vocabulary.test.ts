import { describe, expect, it } from 'vitest'
import { bank } from './word-bank'
import { allWords, grade, nextLevel, placementLevel, placementWords, questions, recommend, record, report, reviewWords, selfAssess, spellingChanges,
  type Answer, type Memory, type Plans, type Profile } from './vocabulary'
import { material } from './materials'

const profile: Profile = { goal: 'travel', level: 1, size: 5 }
const words = bank['travel-1']
const score = (n: number, total: number): Answer[] => words.slice(0, total).map((word, i) =>
  ({ word, skill: 'choice', input: '', correct: i < n }))

describe('英语单词速记', () => {
  it('常速、慢速和整句音轨与词库一一对应，片段之间不重叠', () => {
    const cues = material('word-audio')
    const extraAudio = material('word-audio-packs')
    const tracks = new Map<number, number[][]>([[-1, Object.values(cues)]])
    for (const [pack, ...row] of Object.values(extraAudio)) {
      if (!tracks.has(pack)) tracks.set(pack, [])
      tracks.get(pack)!.push(row)
    }
    expect([...Object.keys(cues), ...Object.keys(extraAudio)].sort()).toEqual(allWords.map(word => word.term).sort())
    expect(tracks.size).toBe(41)
    for (const rows of tracks.values()) {
      for (const index of [0, 2, 4]) {
        let end = 0
        for (const row of rows.sort((a, b) => a[index] - b[index])) {
          expect(row[index]).toBeGreaterThan(end)
          expect(row[index + 1]).toBeGreaterThan(22050 * .15)
          end = row[index] + row[index + 1]
        }
      }
    }
  })

  it('提示不计入独立答对，订正后的词隔组再测，独立通过后退出复习', () => {
    const first = words.slice(0, 5)
    const assisted: Answer = { word: words[0], skill: 'choice', input: 'journey', correct: true, assisted: true }
    const unassisted = { ...assisted, assisted: false }
    const pending = record(new Map(), assisted, false)
    expect(reviewWords(pending)).toEqual([words[0]])
    expect(nextLevel(1, [assisted, ...score(4, 4)])).toBe(1)
    const corrected = record(pending, unassisted, true)
    expect(reviewWords(corrected)).toEqual([])
    expect(corrected.get(words[0])?.mark).toBe('corrected')
    expect(record(corrected, unassisted, false).get(words[0])?.mark).toBe('corrected')
    const second = recommend(profile, corrected, undefined, first)
    expect(second.words).not.toContain(words[0])
    const spaced = score(4, 4).slice(1).reduce((memory, answer) => record(memory, answer, false), corrected)
    expect(recommend(profile, spaced, undefined, second.words).words[0]).toBe(words[0])
    expect(record(spaced, unassisted, false).get(words[0])?.mark).toBe('passed')
  })

  it('听写和例句填空都考查英文原词', () => {
    for (const mode of ['listening', 'cloze'] as const) {
      for (const q of questions(words.slice(0, 5), mode)) {
        expect(q.options.length).toBe(mode === 'listening' ? 0 : 4)
        expect(grade(q, q.word.term).correct).toBe(true)
        expect(grade(q, q.word.meaning).correct).toBe(false)
      }
    }
  })
  it('各组词义可区分、例句含目标原词、词头唯一', () => {
    const all = Object.values(bank).flat()
    expect(all.length).toBe(5000)
    expect(new Set(all.map(word => word.term.toLowerCase())).size).toBe(5000)
    for (const pool of Object.values(bank)) {
      expect(pool.length).toBeGreaterThan(200)
      for (const q of questions(pool, 'choice')) {
        expect(new Set(q.options.map(option => option.meaning)).size).toBe(4)
      }
      for (const word of pool) {
        expect(word.meaning).toMatch(/[一-鿿]/)
        expect(word.example.toLowerCase()).toMatch(new RegExp('\\b' + word.term + '\\b'))
        expect(word.ipa && word.pos && word.translation && word.note).toBeTruthy()
      }
    }
  })

  it('本地选词支持不同目标、水平和词量，换组优先避开上一组', () => {
    const first = recommend(profile, new Map()).words
    expect(first).toEqual(words.slice(0, 5))
    const next = recommend(profile, new Map(), undefined, first)
    expect(next.words.some(w => first.includes(w))).toBe(false)
    const third = recommend(profile, new Map(), undefined, next.words)
    expect([...first, ...next.words, ...third.words]).toEqual(words.slice(0, 15))
    expect(recommend(profile, new Map(), undefined, third.words).words).toEqual(words.slice(15, 20))
    const work = recommend({ goal: 'work', level: 2, size: 10 }, new Map())
    expect(work.words).toEqual(bank['work-2'].slice(0, 10))
  })

  it('摸底每个级别各两题，避开已展示的词，按答对数量给出起步建议', () => {
    const visible = words.slice(0, 10)
    const sample = placementWords('travel', visible)
    expect(new Set(sample).size).toBe(6)
    expect(sample.some(w => visible.includes(w))).toBe(false)
    for (const level of [1, 2, 3] as const) {
      expect(sample.filter(w => bank[`travel-${level}`].includes(w))).toHaveLength(2)
    }
    expect([2, 3, 4, 5].map(n => placementLevel(score(n, 6)))).toEqual([1, 2, 2, 3])
  })

  it('在 Agent 选词基础上优先复习并跳过已经掌握的词', () => {
    const plans = { 'travel-1': { words: words.map(w => w.term).reverse(), tip: '练习问路。' } } as Plans
    const memory = selfAssess(selfAssess(new Map(), words.at(-1)!, false), words[3], true)
    const deck = recommend(profile, memory, plans)
    expect(deck.words).toEqual([words[3], ...words.slice(-5, -1).reverse()])
    expect(deck.reviews).toBe(1)
    expect(deck.tip).toBe('练习问路。')
  })

  it('难度按完整测验调整，短重测不改变难度，跨级保留错词', () => {
    expect(nextLevel(1, score(9, 10))).toBe(2)
    expect(nextLevel(3, score(5, 5))).toBe(3)
    expect(nextLevel(2, score(3, 5))).toBe(2)
    expect(nextLevel(2, score(2, 5))).toBe(1)
    expect(nextLevel(2, score(0, 1))).toBe(2)
    const misses = bank['travel-2'].slice(0, 4)
    const memory = misses.reduce<Memory>((memory, word) => selfAssess(memory, word, true), new Map())
    const deck = recommend(profile, memory, undefined, misses, misses)
    expect(deck.words).toEqual([...misses.slice(0, 2), ...words.slice(0, 3)])
  })

  it('选择题混合中英方向，单词重测也有四个唯一选项', () => {
    const quiz = questions(words.slice(0, 5), 'choice')
    expect(new Set(quiz.map(q => q.word))).toEqual(new Set(words.slice(0, 5)))
    expect(quiz.map(q => q.reverse)).toEqual([false, true, false, true, false])
    for (const q of [...quiz, ...questions([words[1]], 'choice')]) {
      expect(new Set(q.options).size).toBe(4)
      expect(q.options.filter(w => grade(q, q.reverse ? w.term : w.meaning).correct)).toEqual([q.word])
      expect(grade(q, '').correct).toBe(false)
    }
  })

  it('拼写题忽略首尾空格与大小写，不放过漏字', () => {
    const [q] = questions([words[0]], 'spelling')
    expect(q.options).toHaveLength(0)
    expect(grade(q, ' JOURNEY ').correct).toBe(true)
    expect(grade(q, 'journe').correct).toBe(false)
  })

  it('拼写对齐区分不连续的两处漏字，保留大小写和多写的字母', () => {
    const missed = spellingChanges('Acomodation', 'accommodation')
    expect(missed.filter(p => p.changed).map(p => p.target)).toEqual(['c', 'm'])
    expect(missed.map(p => p.typed).join('')).toBe('Acomodation')
    expect(spellingChanges('tkicket', 'ticket').filter(p => p.changed))
      .toEqual([{ typed: 'k', target: '', changed: true }])
    expect(spellingChanges('BAG', 'bag')).toEqual([{ typed: 'BAG', target: 'bag', changed: false }])
  })

  it('新词混练覆盖四类题型，已会的词换题型，认出词义不会抹掉听写弱项', () => {
    const mixed = questions(words.slice(0, 5), 'mixed')
    expect(mixed.map(q => q.skill)).toEqual(['choice', 'cloze', 'spelling', 'listening', 'choice'])
    const word = words[0]
    const pending = record(new Map(), { word, skill: 'listening', input: 'jurney', correct: false }, false)
    const choice = record(pending, { word, skill: 'choice', input: '旅程', correct: true }, false)
    expect(reviewWords(choice)).toEqual([word])
    expect(questions([word], 'mixed', choice)[0].skill).toBe('listening')
    expect(report(choice).focus).toMatchObject({ skill: 'listening', weak: [word] })
    expect(report(choice).rows[0]).toMatchObject({ hits: 1, total: 1 })
    expect(JSON.stringify([...choice.values()])).not.toContain('jurney')
    const passed = record(new Map(), score(1, 1)[0], false)
    expect(questions([word], 'mixed', passed)[0].skill).not.toBe('choice')
  })

  it('错选时保留被混淆的词，跳过不产生混淆项', () => {
    for (const q of questions(words, 'choice')) {
      const other = q.options.find(item => item !== q.word)!
      expect(grade(q, q.reverse ? other.term : other.meaning).confused).toBe(other)
      expect(grade(q, '').confused).toBeUndefined()
    }
  })

  it('自评不算间隔，独立练过三个不同词后可以跨级复测，不跨学习目标', () => {
    const wrong = score(0, 1)[0]
    const corrected = record(record(new Map(), wrong, false), { ...wrong, correct: true }, true)
    let memory: Memory = corrected
    for (const word of words.slice(1)) memory = selfAssess(memory, word, false)
    expect(report(memory).focus).toBeUndefined()
    for (const answer of score(4, 4).slice(1)) memory = record(memory, answer, false)
    expect(report(memory).focus?.weak).toEqual([wrong.word])
    expect(recommend({ ...profile, level: 2 }, memory).words).not.toContain(wrong.word)
    const previous = words.slice(5, 10)
    expect(recommend({ ...profile, level: 2 }, memory, undefined, previous).words[0]).toBe(wrong.word)
    expect(recommend({ ...profile, level: 2, goal: 'daily' }, memory, undefined, previous).words).not.toContain(wrong.word)
    expect(report(record(memory, { ...wrong, correct: true }, false)).focus).toBeUndefined()
  })
  it('十词组即使已经遍历全部词库也不会用刚订正的词补位', () => {
    const passed = score(15, 15).reduce<Memory>((memory, answer) => record(memory, answer, false), new Map())
    const wrong = score(0, 3)
    const memory = wrong.reduce((memory, answer) =>
      record(record(memory, answer, false), { ...answer, correct: true }, true), passed)
    const deck = recommend({ ...profile, size: 10 }, memory, undefined, words.slice(5))
    expect(new Set(deck.words).size).toBe(10)
    expect(deck.words.some(item => words.slice(0, 3).includes(item))).toBe(false)
  })
})
