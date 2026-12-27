import { bank, type Group, type Word } from './word-bank'
import { record, type Answer, type Memory, type Profile } from './vocabulary'
import { material } from './materials'

export type Target = { text: string; punctuation: string; word: Word; index: number }
export type SentenceMarks = Map<number, 'review' | 'passed'>

// 方括号只标记考查的词。词卡、填空和记忆记录始终引用词库中的同一个对象。
export const lessons = material('word-sentences').map((item, id) => {
  const group = item.group as Group
  const words: Word[] = []
  const parts = item.parts.map(([role, source, translation]) => {
    const tokens = source.split(/(\[[A-Za-z]+\][,.?!]?)/).map((piece, i): string | Target => {
      if (i % 2 === 0) return piece
      const [text, punctuation] = piece.slice(1).split(']')
      const word = bank[group].find(entry => entry.term === text.toLowerCase())!
      return { text, punctuation, word, index: words.push(word) - 1 }
    })
    return { role, tokens, translation, text: source.replace(/[\[\]]/g, '') }
  })
  return {
    ...item, id, group, parts, words,
    text: parts.map(part => part.text).join(' '),
    translation: item.translation ?? parts.map(part => part.translation).join(''),
  }
})
export type Lesson = typeof lessons[number]

export function matchingLesson(profile: Profile, deck: Word[], memory: Memory, marks: SentenceMarks) {
  const group = profile.goal + '-' + profile.level
  // 自选词单可以跨组。优先匹配词单中的精讲词，没有交集时留在当前目标和难度。
  const related = lessons.filter(lesson => lesson.words.some(word => deck.includes(word)))
  const candidates = related.length ? related : lessons.filter(lesson => lesson.group === group)
  const score = (lesson: Lesson) => {
    const matching = lesson.words.filter(word => deck.includes(word)).length
    const weak = lesson.words.filter(word => memory.get(word)?.mark === 'review').length
    const progress = marks.get(lesson.id)
    return matching * 10 + Number(lesson.group === group) + weak +
      (progress === 'passed' ? -6 : progress === 'review' ? 2 : 0)
  }
  return candidates.sort((a, b) => score(b) - score(a))[0]
}

export function fillBlank(current: (Word | null)[], index: number, word: Word | null) {
  const next = [...current]
  // 把已填入的词换到另一个空时，交换两个位置，防止同一选项重复占位。
  const previous = word ? current.indexOf(word) : -1
  if (previous >= 0) next[previous] = next[index]
  next[index] = word
  return next
}

export function gradeSentence(lesson: Lesson, choices: (Word | null)[], grammar: string | undefined) {
  const answers: Answer[] = lesson.words.map((word, index) => ({
    word, skill: 'cloze', input: choices[index]?.term ?? '', correct: choices[index] === word,
  }))
  const hits = answers.filter(answer => answer.correct).length
  const grammarCorrect = grammar === lesson.answers[0]
  return { answers, hits, grammarCorrect, passed: hits === answers.length && grammarCorrect }
}

export type SentenceResult = ReturnType<typeof gradeSentence>

export function applySentence(memory: Memory, result: SentenceResult, retry: boolean) {
  return result.answers.reduce((current, answer) => record(current, answer, retry), memory)
}
