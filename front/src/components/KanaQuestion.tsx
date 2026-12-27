import { useEffect, useRef } from 'react'
import { ArrowRight, AudioLines, Check, Headphones, Keyboard, Languages, TextCursorInput, Volume2, X } from 'lucide-react'
import { alternate, groups, maskedWord, optionText, record, usesAudio, wordReading, type Kana, type Mode, type Progress } from '../lib/kana'
import type { KanaAudio } from '../lib/kana-audio'
import { contrast } from '../lib/kana-contrast'
import { advance, submit, type Round } from '../lib/kana-round'
import KanaLesson, { ContrastPair, SpeakButton, type KanaTeacher } from './KanaLesson'

export const types = [
  { id: 'reading', label: '看字选音', detail: '看假名，选择罗马字', icon: TextCursorInput },
  { id: 'listening', label: '听音辨字', detail: '听读音，选择假名', icon: Headphones },
  { id: 'pair', label: '平片配对', detail: '找出另一种假名', icon: Languages },
  { id: 'typing', label: '默写读音', detail: '看假名，输入罗马字', icon: Keyboard },
  { id: 'word', label: '听词补字', detail: '听例词，补全假名', icon: AudioLines },
] as const

export type Practice = {
  audio: KanaAudio
  teacher: KanaTeacher
  progress: Progress
  update: (value: Progress) => void
}

export function CourseSteps({ stage, second }: { stage: number; second: Mode }) {
  const steps = ['跟读', '认字', second === 'pair' ? '配对' : '听辨']
  if (stage === 3) steps.push('复练')
  return <ol className="kana-stages" aria-label="带练步骤">
    {steps.map((text, i) => <li key={text} aria-current={i === stage ? 'step' : undefined} data-done={i < stage}>
      {i < stage ? <Check size={15} /> : <span>{i + 1}</span>}{text}
    </li>)}
  </ol>
}

type Props = Practice & {
  round: Round
  change: (round: Round) => void
  reset: () => void
  compare?: boolean
}

export default function KanaQuestion({ round, change, reset, compare, audio, progress, update, teacher }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const { index, deck, attempts, script, initialCount, guided, draft } = round
  const question = deck[index]
  const { mode, answer, choices } = question
  const attempt = attempts[index]
  const type = types.find(t => t.id === mode)!
  const extra = index >= initialCount
  const answerScript = mode === 'pair' ? alternate(script) : script
  const partner = compare && attempt?.correct
    ? choices.find(entry => entry !== answer && contrast(answer, answerScript, entry))
    : attempt && !attempt.correct ? attempt.choice : undefined
  const sound = mode === 'word' ? audio.wordState : audio.state
  const listening = usesAudio(mode)
  const waiting = listening && sound !== 'cached' && sound !== 'memory'

  useEffect(() => {
    const target = attempt ? nextButton.current : input.current ?? title.current
    target?.focus({ preventScroll: true })
    const anchor = attempt ? target : title.current
    anchor?.scrollIntoView({ block: 'nearest' })
  }, [index, attempt])

  function choose(value?: Kana | string) {
    if (attempt || waiting) return
    const result = submit(round, value)
    change(result)
    update(record(progress, answer, result.attempts[index].correct))
  }

  function next() {
    audio.stop()
    change(advance(round))
    const following = deck[index + 1]
    if (following && usesAudio(following.mode)) void audio.playPrompt(following)
  }

  return <section className="kana-panel kana-test" onKeyDown={event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || attempt || mode === 'typing') return
    if (listening && event.key.toLowerCase() === 'r') void audio.playPrompt(question)
    if (/^[1-4]$/.test(event.key)) choose(choices[Number(event.key) - 1])
  }}>
    <div className="kana-split">
      <h2 ref={title} tabIndex={-1}>{guided && <span>{groups[answer.group]}</span>}{type.label}
        <small>{extra ? '错音复练 ' : '第 '}{extra ? index + 1 - initialCount : index + 1} / {extra ? deck.length - initialCount : initialCount} 题</small></h2>
      <button onClick={reset}>{guided ? '结束带练' : '重新选题'}</button>
    </div>
    {guided
      ? <CourseSteps stage={extra ? 3 : mode === 'reading' ? 1 : 2} second={deck[initialCount - 1].mode} />
      : <progress max={deck.length} value={attempts.length} aria-label="测验进度" />}
    <div className="kana-prompt" data-word={mode === 'word'}>
      {mode === 'word' && <div className="kana-blank">
        <b lang="ja">{attempt ? answer.word : maskedWord(answer)}</b>
        <span>{attempt && wordReading(answer) + ' · '}{answer.meaning}</span>
      </div>}
      {listening
        ? <button onClick={() => audio.playPrompt(question)} aria-keyshortcuts="R" title="按 R 重听">
          <Volume2 size={mode === 'word' ? 20 : 29} />{mode === 'word' ? '重听例词' : '重听读音'}</button>
        : <b lang="ja">{answer[script]}</b>}
      <span>{mode === 'word' ? '选出空缺处对应的' + (script === 'hira' ? '平假名' : '片假名') : type.detail}
        {listening && <kbd>R 重听</kbd>}</span>
      {waiting && sound === 'failed' && <span role="alert">读音不可用，点重听重试。</span>}
    </div>
    {mode === 'typing' ? <form className="kana-typing" onSubmit={event => {
      event.preventDefault()
      if (draft.trim()) choose(draft)
    }}>
      <input ref={input} aria-label="罗马字答案" placeholder="输入罗马字" value={attempt ? attempt.text : draft}
        autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={12} disabled={!!attempt}
        onChange={event => change({ ...round, draft: event.target.value })} />
      <button className="kana-primary" type="submit" disabled={!!attempt || !draft.trim()}>确认答案</button>
    </form>
      : <div className="kana-choices">
        {choices.map((entry, i) => <button key={entry.index} lang={mode === 'reading' ? 'en' : 'ja'}
          disabled={!!attempt || waiting} onClick={() => choose(entry)} data-key={i + 1} aria-keyshortcuts={String(i + 1)}
          aria-label={optionText(entry, mode, script)}
          data-result={attempt ? entry === answer ? 'right' : entry === attempt.choice ? 'wrong' : undefined : undefined}>
          {optionText(entry, mode, script)}
          {attempt && (entry === answer ? <Check size={18} /> : attempt.choice === entry ? <X size={18} /> : null)}
        </button>)}
      </div>}
    {!attempt ? <button className="kana-pass" disabled={waiting} onClick={() => choose()}>不记得，查看答案</button>
      : <>
        <div className="kana-split kana-answer">
          <div role="status">
            <strong>{attempt.correct ? '答对了' : '正确答案'}</strong>
            <span lang="ja">{answer.hira} ／ {answer.kata}</span> {answer.romaji}
            <SpeakButton play={() => audio.play(answer)} />
            <small>{progress[answer.index] === 'known' ? '已掌握' : attempt.correct ? '再对一次即可掌握' : guided && !extra ? '已加入错题，稍后再练' : '已加入错题'}</small>
          </div>
          <button className="kana-primary" ref={nextButton} onClick={next}>
            {index === deck.length - 1 ? '查看成绩' : guided && index + 1 === initialCount ? '复练错音' : '下一题'}<ArrowRight size={15} />
          </button>
        </div>
        {partner &&
          <div className="kana-compare">
            <span>{attempt.correct ? '易混辨析' : '对比听听 · 正确答案和你的答案'}</span>
            <ContrastPair item={answer} partner={partner} audio={audio} script={answerScript} />
          </div>}
        <KanaLesson key={index} item={answer} script={answerScript} audio={audio} teacher={teacher}
          quiz={mode} mistake={attempt.correct ? undefined : attempt.choice} />
      </>}
  </section>
}
