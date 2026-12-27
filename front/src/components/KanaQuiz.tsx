import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { groups, kana, priorityPractice, rowOf, usesAudio, type Kana, type Mode, type Script } from '../lib/kana'
import { newRound, type Round } from '../lib/kana-round'
import KanaQuestion, { types, type Practice } from './KanaQuestion'

const sizes = groups.map((_, i) => kana.filter(k => k.group === i).length)

export type QuizState = {
  mode: Mode
  scope: string
  rows: number[]
  round: Round | null
}

export function quizState(item: Kana, script: Script, scope = 'focus'): QuizState {
  return { mode: 'reading', scope, rows: [item.group], round: scope === 'row' ? newRound(rowOf(item), 'reading', script) : null }
}

type Props = Practice & {
  item: Kana
  script: Script
  switcher: ReactNode
  state: QuizState
  change: (value: QuizState) => void
  review: (item: Kana) => void
}

export default function KanaQuiz({ item, script, switcher, state, change, review, ...practice }: Props) {
  const { progress, audio } = practice
  const { round, mode, scope, rows } = state
  const title = useRef<HTMLHeadingElement>(null)
  const remaining = kana.filter(k => progress[k.index] !== 'known')
  const mistakes = kana.filter(k => progress[k.index] === 'review')
  const selected = kana.filter(k => rows.includes(k.group))
  const pool = scope === 'row' ? rowOf(item) : scope === 'mistakes' ? mistakes : scope === 'new' ? remaining :
    scope === 'rows' ? selected : kana
  const forMode = (next: Mode) => next === 'typing' && scope === 'contrast' ? 'ten' : scope

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    title.current?.scrollIntoView({ block: 'nearest' })
  }, [round?.index])

  function begin(retry?: Kana[], nextMode = mode) {
    const source = retry ?? (scope === 'focus' ? priorityPractice(progress) : pool)
    const short = scope === 'ten' || scope === 'contrast'
    const next = newRound(source, nextMode, round?.script ?? script, !retry && short ? 10 : source.length, scope === 'contrast')
    change({ ...state, scope: forMode(nextMode), mode: nextMode, round: next })
    if (usesAudio(nextMode)) void audio.playPrompt(next.deck[0])
  }

  function reset() {
    audio.stop()
    change({ ...state, scope: pool.length || scope === 'rows' ? scope : 'focus', round: null })
  }

  if (!round) return <section className="kana-panel kana-test kana-setup">
    <h2 ref={title} tabIndex={-1}>选择测验方式</h2>
    <div className="kana-modes">
      {types.map(({ id, label, detail, icon: Icon }) =>
        <button key={id} aria-pressed={mode === id} onClick={() => change({ ...state, scope: forMode(id), mode: id })}>
          <Icon size={22} /><strong>{label}</strong><span>{detail}</span>
        </button>)}
    </div>
    <div className="kana-settings">
      {switcher}
      <label>出题范围
        <select value={scope} onChange={event => change({ ...state, scope: event.target.value })}>
          <option value="focus">重点练习 · 10 题</option>
          {mode !== 'typing' && <option value="contrast">易混辨析 · 10 题</option>}
          <option value="ten">随机 10 题</option>
          <option value="row">{groups[item.group]} · {rowOf(item).length} 题</option>
          <option value="rows">自选行 · {selected.length} 题</option>
          <option value="all">全部 46 题</option>
          <option value="new" disabled={!remaining.length}>未掌握 · {remaining.length} 题</option>
          <option value="mistakes" disabled={!mistakes.length}>错题复习 · {mistakes.length} 题</option>
        </select>
      </label>
      <button className="kana-primary" disabled={!pool.length} onClick={() => begin()}>开始测验<ArrowRight size={16} /></button>
    </div>
    {scope === 'rows' && <div className="kana-pick" role="group" aria-label="选择要练习的行">
      {groups.map((name, i) => {
        const picked = rows.includes(i)
        return <button key={name} aria-pressed={picked} onClick={() =>
          change({ ...state, rows: picked ? rows.filter(g => g !== i) : [...rows, i] })}>
          {name}<small>{kana.filter(k => k.group === i && progress[k.index] === 'known').length} / {sizes[i]}</small>
        </button>
      })}
    </div>}
    <p className="kana-legend">
      {scope === 'rows' && (rows.length ? '已选 ' + rows.length + ' 行，数字表示各行掌握进度。' : '请至少选择一行。')}
      {scope === 'focus' && '优先练错题和只答对过一次的假名。'}
      {scope === 'contrast' && '选项中会加入容易看混的假名，答完可以对照跟读。'}
      同一音连对两次自动标为掌握，答错后列入复习。
    </p>
  </section>

  const { deck, index, attempts } = round
  if (!deck[index]) {
    const wrong = attempts.filter(a => !a.correct)
    const first = deck[0].answer
    const nextGroup = kana.find(k => k.group === first.group + 1)
    const correct = deck.length - wrong.length
    const success = !wrong.length
    const fullRow = scope === 'row' && deck.length === rowOf(first).length
    return <section className="kana-panel kana-test kana-score">
      <h2 ref={title} tabIndex={-1}>测验完成</h2>
      <strong>{correct} / {deck.length}</strong>
      <span>正确率 {Math.round(correct / deck.length * 100)}% · 本轮已掌握 {deck.filter(q => progress[q.answer.index] === 'known').length} 个</span>
      <p>{success ? '全部答对了！换一种题型再试试。' : '点击错题回到学习卡片，或集中再练一次。'}</p>
      {!success && <div className="kana-wrong">
        {wrong.map(({ answer, text }) => <button key={answer.index} onClick={() => review(answer)}>
          <span lang="ja">{answer.hira} ／ {answer.kata}</span> {answer.romaji}
          <small>{text ? '你的答案 ' + text : '未作答'}</small>
        </button>)}
      </div>}
      <div className="kana-settings">
        <button onClick={reset}>重新选题</button>
        <button onClick={() => begin(deck.map(q => q.answer))}>再练本轮</button>
        {success && fullRow && nextGroup &&
          <button onClick={() => review(nextGroup)}>继续学 {groups[nextGroup.group]}</button>}
        {success
          ? <button className="kana-primary" onClick={() =>
            begin(deck.map(q => q.answer), mode === 'listening' ? 'word' : mode === 'word' ? 'typing' : 'listening')}>
            {mode === 'listening' ? '听词补字' : mode === 'word' ? '默写本轮' : '听辨本轮'}<ArrowRight size={16} />
          </button>
          : <button className="kana-primary" onClick={() => begin(wrong.map(w => w.answer))}>
            <RotateCcw size={15} />重练错题（{wrong.length}）</button>}
      </div>
    </section>
  }

  return <KanaQuestion {...practice} round={round} change={next => change({ ...state, round: next })}
    reset={reset} compare={scope === 'contrast'} />
}
