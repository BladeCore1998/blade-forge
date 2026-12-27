import { alternate, kana, matchesReading, optionText, questionFor, questions,
  type Kana, type Mode, type Script } from './kana'
import { contrast } from './kana-contrast'

type Question = ReturnType<typeof questionFor>
type Attempt = { answer: Kana; correct: boolean; choice?: Kana; text: string }

export type Round = {
  guided: boolean
  script: Script
  deck: Question[]
  initialCount: number
  index: number
  attempts: Attempt[]
  draft: string
}

export function newRound(pool: Kana[], mode: Mode, script: Script, limit = pool.length, compare = false): Round {
  const target = mode === 'pair' ? alternate(script) : script
  const deck = questions(pool, mode, limit, compare ? k => contrast(k, target)?.partner : undefined)
  return { guided: false, script, deck, initialCount: deck.length, index: 0, attempts: [], draft: '' }
}

// 每次从剩下的题里挑最近最久没见过的音，能隔开两题就保留原本的随机顺序。
function spaced(previous: Question[], queue: Question[]) {
  const deck = [...previous]
  while (queue.length) {
    const last = deck.at(-1)?.answer
    const before = deck.at(-2)?.answer
    let i = queue.findIndex(q => q.answer !== last && q.answer !== before)
    if (i < 0) i = queue.findIndex(q => q.answer !== last)
    deck.push(queue.splice(Math.max(0, i), 1)[0])
  }
  return deck
}

export function guidedRound(pool: Kana[], script: Script, second: 'listening' | 'pair'): Round {
  const round = newRound(pool, 'reading', script)
  const deck = spaced(round.deck, questions(pool, second))
  return { ...round, guided: true, deck, initialCount: deck.length }
}

// 两轮结束后一次性补题。第一轮错、第二轮对，只补第一轮。第二轮错则再检验两种能力。
// 已经补过的题不再自动追加，始终在每音最多四题内结束。
function corrections(deck: Question[], attempts: Attempt[]) {
  const first = deck.slice(0, deck.length / 2)
  const pool = first.map(q => q.answer)
  const extra: Question[] = []
  for (const [i, { answer }] of first.entries()) {
    const j = deck.findIndex(q => q.answer === answer && q.mode !== 'reading')
    if (!attempts[j].correct) extra.push(questionFor(answer, pool, deck[j].mode, attempts[j].choice))
    if (!attempts[i].correct || !attempts[j].correct) {
      extra.push(questionFor(answer, pool, 'reading', attempts[i].choice))
    }
  }
  return spaced(deck, extra)
}

export function submit(round: Round, input?: Kana | string): Round {
  const { script, deck, index, guided } = round
  if (round.attempts[index] || !deck[index]) return round
  const { mode, answer } = deck[index]
  const choice = typeof input === 'string' ? undefined : input
  const text = typeof input === 'string' ? input.trim() : choice ? optionText(choice, mode, script) : ''
  const correct = mode === 'typing' ? matchesReading(answer, text) : choice === answer
  const partner = choice ?? (text ? kana.find(k => matchesReading(k, text)) : undefined)
  const attempts = [...round.attempts, { answer, correct, text, choice: partner }]
  const extend = guided && attempts.length === round.initialCount
  return { ...round, attempts, draft: '', deck: extend ? corrections(deck, attempts) : deck }
}

export function advance(round: Round): Round {
  if (!round.attempts[round.index]) return round
  return { ...round, index: round.index + 1 }
}