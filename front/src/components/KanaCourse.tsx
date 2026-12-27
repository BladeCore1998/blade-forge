import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, Check, CircleCheck, ListMusic, RotateCcw, Square, Volume2 } from 'lucide-react'
import { alternate, groups, kana, rowOf, type Kana, type Script } from '../lib/kana'
import { guidedRound, type Round } from '../lib/kana-round'
import KanaLesson, { ExampleWord } from './KanaLesson'
import KanaQuestion, { CourseSteps, type Practice } from './KanaQuestion'

export type CourseState = {
  second: 'listening' | 'pair'
  round: Round | null
}

type Props = Practice & {
  item: Kana
  select: (item: Kana) => void
  script: Script
  switcher: ReactNode
  state: CourseState
  change: (state: CourseState) => void
}

const rows = groups.map((_, i) => kana.filter(k => k.group === i))

export default function KanaCourse({ item, select, script, switcher, state, change, ...practice }: Props) {
  const { progress, audio, teacher } = practice
  const { round, second } = state
  const title = useRef<HTMLHeadingElement>(null)
  const row = rows[item.group]
  const following = audio.playing === 'row'
  const complete = round && !round.deck[round.index]

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    title.current?.scrollIntoView({ block: 'nearest' })
  }, [complete])

  function study(entry: Kana) {
    audio.stop()
    select(entry)
    change({ ...state, round: null })
  }

  function start(pool: Kana[]) {
    audio.stop()
    change({ ...state, round: guidedRound(pool, round?.script ?? script, second) })
  }

  if (round && !complete) return <KanaQuestion {...practice} round={round}
    change={next => change({ ...state, round: next })} reset={() => study(round.deck[0].answer)} />

  if (round) {
    const { deck, attempts, initialCount } = round
    const group = deck[0].answer.group
    const tested = deck.slice(0, initialCount / 2).map(q => q.answer).sort((a, b) => a.index - b.index)
    const pending = tested.filter(k => progress[k.index] !== 'known')
    const first = attempts.slice(0, initialCount).filter(a => a.correct).length
    const extra = attempts.slice(initialCount)
    const next = rows[group + 1]?.[0] ?? kana.find(k => progress[k.index] !== 'known' && k.group !== group)
    const mastered = rowOf(tested[0]).every(k => progress[k.index] === 'known')
    return <section className="kana-panel kana-test kana-score">
      <h2 ref={title} tabIndex={-1}>{groups[group]} · {mastered ? '全行已掌握' : '带练完成'}</h2>
      <strong>{tested.length - pending.length} / {tested.length}</strong>
      <span>本轮掌握的假名</span>
      <p>首次答对 {first} / {initialCount} 题
        {extra.length > 0 && <> · 复练答对 {extra.filter(a => a.correct).length} / {extra.length} 题</>}
      </p>
      <div className="kana-summary">
        {tested.map(entry => <button key={entry.index} onClick={() => audio.play(entry)}>
          <span lang="ja">{entry.hira} {entry.kata}</span>
          <b>{entry.romaji}<Volume2 size={14} /></b>
          {progress[entry.index] === 'known' ? <small><CircleCheck size={14} />已掌握</small>
            : <small data-review>{progress[entry.index] === 'once' ? '再对一次' : '需复习'}</small>}
        </button>)}
      </div>
      <div className="kana-settings">
        <button onClick={() => study(pending[0] ?? rows[group][0])}>回到跟读</button>
        {next && <button className={pending.length ? '' : 'kana-primary'} onClick={() => study(next)}>
          继续学 {groups[next.group]}<ArrowRight size={15} /></button>}
        {!!pending.length && <button className="kana-primary" onClick={() => start(pending)}>
          <RotateCcw size={15} />巩固 {pending.length} 个音</button>}
        {!next && !pending.length && <button className="kana-primary" onClick={() => start(rows[group])}>
          <RotateCcw size={15} />再练本行</button>}
      </div>
    </section>
  }

  return <div className="kana-course">
    <section className="kana-panel kana-path" aria-label="分行进度">
      <h2>分行速记<small>已掌握</small></h2>
      {rows.map((entries, i) => {
        const count = entries.filter(k => progress[k.index] === 'known').length
        return <button key={i} aria-pressed={i === item.group} onClick={() => study(entries[0])}>
          <small>{String(i + 1).padStart(2, '0')}</small>{groups[i]}
          <span>{count === entries.length ? <Check size={16} /> : count + ' / ' + entries.length}</span>
        </button>
      })}
    </section>
    <section className="kana-detail kana-test" aria-label="分行带练">
      <div className="kana-panel kana-card">
        <div className="kana-split">
          <h2 ref={title} tabIndex={-1}>
            <span>{groups[item.group]}</span>
            <select aria-label="选择练习行" value={item.group} onChange={event => study(rows[Number(event.target.value)][0])}>
              {groups.map((name, i) => <option key={name} value={i}>{name}</option>)}
            </select>
          </h2>
          {switcher}
        </div>
        <CourseSteps stage={0} second={second} />
        <div className="kana-deck">
          {row.map(entry => <button key={entry.index} aria-pressed={item === entry}
            onClick={() => { select(entry); void audio.play(entry) }}>
            <b lang="ja">{entry[script]}</b><span lang="ja">{entry[alternate(script)]}</span>
            <small>{entry.romaji}</small>
          </button>)}
        </div>
        <ExampleWord item={item} play={audio.playWord} />
        <div className="kana-start">
          <button onClick={() => following ? audio.stop() : audio.play(item, select)}>
            {following ? <><Square size={16} />停止跟读</> : <><ListMusic size={17} />整行跟读</>}
          </button>
          <select aria-label="第二轮题型" value={second} onChange={event =>
            change({ ...state, second: event.target.value === 'pair' ? 'pair' : 'listening' })}>
            <option value="listening">认字 + 听辨</option>
            <option value="pair">认字 + 配对</option>
          </select>
          <button className="kana-primary" onClick={() => start(row)}>
            开始带练 · {row.length * 2} 题<ArrowRight size={16} />
          </button>
        </div>
        <p className="kana-legend">点假名跟读，记住后开始两轮练习。答错的音会在最后单独复练。</p>
      </div>
      <KanaLesson key={item.index} item={item} script={script} audio={audio} teacher={teacher} />
    </section>
  </div>
}
