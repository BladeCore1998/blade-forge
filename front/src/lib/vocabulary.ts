import { bank, groupOf, type Goal, type Group, type Level, type Word } from './word-bank'

export type Profile = { goal: Goal; level: Level; size: number }
export type Plans = Partial<Record<Group, { words: string[]; tip: string }>>
export type Deck = { words: Word[]; reviews: number; tip: string }
export const modes = { choice: '选择题', mixed: '智能混练', cloze: '例句填空', spelling: '拼写题', listening: '听写题' }
export type Mode = keyof typeof modes
export type Skill = Exclude<Mode, 'mixed'>
export const skills: Skill[] = ['choice', 'cloze', 'spelling', 'listening']
export const skillNames: Record<Skill, string> = { choice: '词义', cloze: '语境', spelling: '拼写', listening: '听写' }
export type Answer = { word: Word; skill: Skill; input: string; correct: boolean; assisted?: boolean; confused?: Word }
export type Question = { word: Word; skill: Skill; reverse: boolean; options: Word[] }
type State = 'review' | 'corrected' | 'passed'
type Progress = {
  mark: 'known' | State
  scores: Partial<Record<Skill, { total: number; hits: number; state: State }>>
}
export type Memory = Map<Word, Progress>
export const allWords = Object.values(bank).flat()
const meanings = new Map<string, number>()
for (const word of allWords) meanings.set(word.meaning, (meanings.get(word.meaning) ?? 0) + 1)

export function needsContext(word: Word) {
  return (meanings.get(word.meaning) ?? 0) > 1
}

export function selfAssess(memory: Memory, word: Word, review: boolean): Memory {
  if (!review && memory.has(word)) return memory
  return new Map(memory).set(word, { mark: review ? 'review' : 'known', scores: memory.get(word)?.scores ?? {} })
}

// Map 的末尾是最近作答的不同单词。浏览词卡、反复作答同一个词都不增加间隔。
function recent(memory: Memory) {
  return new Set([...memory].filter(([, entry]) => Object.keys(entry.scores).length).slice(-3).map(([word]) => word))
}

export function record(memory: Memory, answer: Answer, retry: boolean): Memory {
  const { word, skill } = answer
  const scores = { ...memory.get(word)?.scores }
  const old = scores[skill]
  const hit = answer.correct && !answer.assisted
  const needsGap = old && old.state !== 'passed' && (retry || recent(memory).has(word))
  scores[skill] = {
    total: (old?.total ?? 0) + 1, hits: (old?.hits ?? 0) + Number(hit),
    state: !hit ? 'review' : needsGap ? 'corrected' : 'passed',
  }
  const states = Object.values(scores).map(score => score.state)
  const mark = states.includes('review') ? 'review' : states.includes('corrected') ? 'corrected' : 'passed'
  const updated = new Map(memory)
  updated.delete(word)
  return updated.set(word, { mark, scores })
}

export function reviewWords(memory: Memory) {
  return [...memory].filter(([, entry]) => entry.mark === 'review').map(([word]) => word)
}

export function weakSkill(memory: Memory, word: Word) {
  const scores = memory.get(word)?.scores
  return skills.find(skill => scores?.[skill]?.state === 'review') ??
    skills.find(skill => scores?.[skill]?.state === 'corrected')
}

export function report(memory: Memory) {
  const fresh = recent(memory)
  const rows = skills.map(skill => {
    let hits = 0, total = 0
    const weak: Word[] = []
    for (const [word, { scores }] of memory) {
      const score = scores[skill]
      if (!score) continue
      total += score.total
      hits += score.hits
      if (score.state === 'review' || (score.state === 'corrected' && !fresh.has(word))) weak.push(word)
    }
    return { skill, hits, total, weak }
  })
  const focus = rows.filter(row => row.weak.length).sort((a, b) =>
    b.weak.length - a.weak.length || a.hits / a.total - b.hits / b.total)[0]
  return { rows, focus }
}

export async function getPlans(signal: AbortSignal): Promise<Plans> {
  const response = await fetch('/api/v1/vocabulary/recommendations', { signal, cache: 'no-store' })
  if (!response.ok) throw new Error()
  const { source, plans, fallback_reason } = await response.json()
  if (source !== 'agent' && source !== 'mixed') throw new Error(fallback_reason)
  // 前后端可独立部署，只有词表一致且通过校验的分组才应用 Agent 词序。
  const usable: Plans = {}
  for (const [key, pool] of Object.entries(bank)) {
    const plan = plans?.[key]
    if (!Array.isArray(plan?.words) || plan.words.length !== pool.length) continue
    const terms = new Set(plan.words)
    if (!pool.every(word => terms.has(word.term)) ||
        typeof plan.tip !== 'string' || !/^[一-鿿，。！？、：；「」“”]{2,60}$/u.test(plan.tip)) continue
    usable[key as Group] = plan
  }
  if (!Object.keys(usable).length) throw new Error('invalid_response')
  return usable
}

export function recommend(profile: Profile, memory: Memory, plans?: Plans, previous: Word[] = [], misses: Word[] = []): Deck {
  const { goal, level, size } = profile
  const group: Group = `${goal}-${level}`
  const plan = plans?.[group]
  const pool = [...bank[group]]
  if (plan) {
    const order = new Map(plan.words.map((term, i) => [term, i]))
    pool.sort((a, b) => order.get(a.term)! - order.get(b.term)!)
  }

  // 从上组末词之后接着取，连续换组也能遍历整个词表。
  const cursor = pool.indexOf(previous[previous.length - 1]) + 1
  pool.push(...pool.splice(0, cursor))
  // 升降级时也带上本轮错词，给新词留出至少一半位置。换组时先排除刚学过的词。
  const fresh = recent(memory)
  const waiting = (word: Word) => memory.get(word)?.mark === 'corrected' && fresh.has(word)
  const weak = (word: Word) => memory.get(word)?.mark === 'review' || memory.get(word)?.mark === 'corrected'
  // 换级后仍可回顾同一目标下的旧词。摸底中高于当前水平的生词留到相应级别再学。
  const due = [...memory.keys()].filter(word => {
    const key = groupOf.get(word)!
    const earlier = key.startsWith(goal + '-') && Number(key.slice(-1)) < level
    return weak(word) && !waiting(word) && !previous.includes(word) &&
      (key === group || (previous.length && earlier && !fresh.has(word)))
  })
  const reviews = [...new Set([...misses.filter(weak), ...due])].slice(0, Math.floor(size / 2))
  const rank = (word: Word) => {
    const state = memory.get(word)?.mark
    // 优先留出未学词，词池已用完才补入更多复习词。刚订正的词不参与补位。
    return Number(previous.includes(word)) * 4 + (state === 'passed' ? 3 : weak(word) ? 2 : state ? 1 : 0)
  }
  pool.sort((a, b) => rank(a) - rank(b))
  const words = [...new Set([...reviews, ...pool.filter(word => !waiting(word))])].slice(0, size)
  return { words, reviews: words.filter(weak).length, tip: plan?.tip ?? '' }
}

export function nextLevel(level: Level, answers: Answer[]): Level {
  if (answers.length < 5) return level
  const accuracy = answers.filter(answer => answer.correct && !answer.assisted).length / answers.length
  if (accuracy >= .9 && level < 3) return level === 1 ? 2 : 3
  if (accuracy < .6 && level > 1) return level === 3 ? 2 : 1
  return level
}

export function placementWords(goal: Goal, visible: Word[]): Word[] {
  return ([1, 2, 3] as const).flatMap(level =>
    shuffle(bank[`${goal}-${level}`].filter(word => !visible.includes(word))).slice(0, 2))
}

export function placementLevel(answers: Answer[]): Level {
  const score = answers.filter(answer => answer.correct).length
  return score >= 5 ? 3 : score >= 3 ? 2 : 1
}

export function shuffle<T>(items: T[]) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function questions(words: Word[], mode: Mode, memory: Memory = new Map()): Question[] {
  const counts = { choice: 0, cloze: 0, spelling: 0, listening: 0 }
  return shuffle(words).map((word, index) => {
    // 优先考查这个词仍未通过的题型。其余词优先换题型，并均衡本轮练习量。
    const cost = (skill: Skill) => (memory.get(word)?.scores[skill]?.total ?? 0) * words.length + counts[skill]
    const skill = mode !== 'mixed' ? mode : weakSkill(memory, word) ??
      skills.reduce((best, item) => cost(item) < cost(best) ? item : best)
    counts[skill]++
    if (skill === 'spelling' || skill === 'listening') return { word, skill, reverse: true, options: [] }
    // 即使只重测一个错词，也可从同一分组挑出三个干扰项，优先同词性。
    const pool = shuffle(bank[groupOf.get(word)!])
    const distractors: Word[] = []
    // 同义或互相包含的选项容易产生歧义。优先选同词性，必要时再从全组补齐。
    for (const samePart of [true, false]) {
      for (const other of pool) {
        if (distractors.length === 3) break
        if ((other.pos === word.pos) !== samePart || other === word) continue
        if ([word, ...distractors].some(item => item.meaning.includes(other.meaning) ||
          other.meaning.includes(item.meaning) || item.term.includes(other.term) || other.term.includes(item.term))) continue
        distractors.push(other)
      }
    }
    return { word, skill, reverse: skill === 'cloze' || (mode === 'mixed' ? counts.choice % 2 === 0 : index % 2 === 1),
      options: shuffle([word, ...distractors]) }
  })
}

export function grade({ word, skill, reverse, options }: Question, input: string): Answer {
  const value = input.trim()
  const correct = value.toLowerCase() === (reverse ? word.term : word.meaning)
  const confused = correct ? undefined : options.find(item => value === (reverse ? item.term : item.meaning))
  return { word, skill, input: value, correct, confused }
}

// 对齐漏写、多写和替换的字母。保留两处拼错之间写对的部分。
export function spellingChanges(input: string, term: string) {
  const table = Array.from({ length: input.length + 1 }, (_, i) =>
    Array.from({ length: term.length + 1 }, (_, j) => i + j))
  const matches = (i: number, j: number) => input[i - 1].toLowerCase() === term[j - 1]
  for (let i = 1; i <= input.length; i++) {
    for (let j = 1; j <= term.length; j++) {
      table[i][j] = matches(i, j) ? table[i-1][j-1] :
        1 + Math.min(table[i-1][j], table[i][j-1], table[i-1][j-1])
    }
  }
  const parts: { typed: string; target: string; changed: boolean }[] = []
  let i = input.length, j = term.length
  while (i || j) {
    const score = table[i][j]
    const same = i > 0 && j > 0 && matches(i, j)
    const both = same || (i > 0 && j > 0 && table[i-1][j-1] + 1 === score)
    const remove = i > 0 && table[i-1][j] + 1 === score
    const typed = both || remove ? input[--i] : ''
    const target = both || !remove ? term[--j] : ''
    if (parts[0]?.changed !== !same) parts.unshift({ typed: '', target: '', changed: !same })
    parts[0].typed = typed + parts[0].typed
    parts[0].target = target + parts[0].target
  }
  return parts
}
