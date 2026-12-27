import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, RotateCcw, Volume2, X } from 'lucide-react'
import { goals, levels, type Word } from '../lib/word-bank'
import { grade, modes, needsContext, skillNames, spellingChanges, weakSkill, type Answer, type Deck, type Memory, type Mode, type Profile, type Question } from '../lib/vocabulary'
import WordReport from './WordReport'
import WordPicture from './WordPicture'
import type { WordAudio } from '../lib/word-audio'
import { Example, Pronunciation } from './WordStudy'

export type QuizKind = 'placement' | 'retry' | 'repeat' | 'drill' | 'custom' | 'round'
type QuizProps = {
  questions: Question[]
  mode: Mode
  kind: QuizKind
  audio: WordAudio
  back: () => void
  answer: (answer: Answer) => void
  finish: (answers: Answer[]) => void
}

type Attempt = { input: string; hint: boolean; fallback: boolean; feedback?: Answer }

function FillBlank({ word }: { word: Word }) {
  const start = word.example.toLowerCase().indexOf(word.term)
  return <>{word.example.slice(0, start)}<u>____</u>{word.example.slice(start + word.term.length)}</>
}

function Confusion({ word }: { word: Word }) {
  return <div className="word-confusion">
    <p>你选的是 <b lang="en">{word.term}</b> · {word.meaning}</p>
    <p lang="en">{word.example}</p>
    <p>{word.translation}</p>
  </div>
}

function SpellingFeedback({ answer }: { answer: Answer }) {
  const { input, word } = answer
  if (!input || answer.correct) return null
  const parts = spellingChanges(input, word.term)
  function spelling(side: 'typed' | 'target') {
    return parts.map((part, index) => part.changed ? <mark key={index}>{part[side]}</mark> : part[side])
  }
  return <div className="word-diff" lang="en"><del>{spelling('typed')}</del> → <ins>{spelling('target')}</ins></div>
}

export default function WordQuiz({ questions, mode, kind, audio, back, answer, finish }: QuizProps) {
  const [attempts, setAttempts] = useState<Attempt[]>(() =>
    questions.map(() => ({ input: '', hint: false, fallback: false })))
  const [index, setIndex] = useState(0)
  const question = questions[index]
  const { word, reverse, options, skill } = question
  const { feedback, input, hint, fallback } = attempts[index]
  const answers = attempts.flatMap(item => item.feedback ? [item.feedback] : [])
  const remaining = questions.length - answers.length
  const correct = answers.filter(a => a.correct && !a.assisted).length
  const score = useRef<HTMLElement>(null)
  const prompt = useRef<HTMLHeadingElement>(null)
  const spelling = useRef<HTMLInputElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const listening = skill === 'listening'
  const cloze = skill === 'cloze'
  const title = kind === 'placement' ? '水平摸底' : kind === 'retry' ? '错词重测' :
    kind === 'drill' ? '专项练习' : kind === 'repeat' ? '整组重测' : modes[mode]

  function update(changes: Partial<Attempt>) {
    setAttempts(previous => previous.map((item, i) => i === index ? { ...item, ...changes } : item))
  }

  useEffect(() => {
    if (listening && !feedback && audio.error) update({ fallback: true })
  }, [index, listening, feedback, audio.error])

  useEffect(() => {
    const element = feedback ? next.current : spelling.current ?? prompt.current
    element?.focus({ preventScroll: true })
    if (!feedback) score.current?.scrollIntoView({ block: 'start' })
    element?.scrollIntoView({ block: 'nearest' })
  }, [feedback, index])

  function submit(value: string) {
    if (feedback) return
    audio.stop()
    const result = { ...grade(question, value), assisted: hint || fallback }
    update({ feedback: result, input: value })
    answer(result)
  }

  function goTo(i: number) {
    if (i === index) {
      const target = feedback ? next.current : spelling.current ?? prompt.current
      target?.focus()
      return
    }
    audio.stop()
    if (!attempts[i].feedback && questions[i].skill === 'listening') void audio.play(questions[i].word)
    setIndex(i)
  }

  function advance() {
    if (!remaining) {
      audio.stop()
      return finish(answers)
    }
    // 从当前位置往后找，跳到末题先答时再回到前面漏掉的题。
    const after = attempts.findIndex((item, i) => i > index && !item.feedback)
    goTo(after < 0 ? attempts.findIndex(item => !item.feedback) : after)
  }

  return <>
    <section className="word-sheet word-quiz" aria-label="随堂测验" onKeyDown={event => {
      if (feedback || event.altKey || event.ctrlKey || event.metaKey || event.repeat || !options.length) return
      const choice = options['abcd'.indexOf(event.key.toLowerCase())]
      if (choice) { event.preventDefault(); submit(reverse ? choice.term : choice.meaning) }
    }}>
      <header className="word-bar">
        <button className="word-text" onClick={back}><ArrowLeft size={16} />返回词卡</button>
        <span>{title} · 第 {index + 1} / {questions.length} 题</span>
      </header>
      <div className="word-track" aria-hidden="true">
        {attempts.map(({ feedback: done }, i) => <span key={i} data-current={i === index}
          data-mark={done ? done.correct && !done.assisted ? 'known' : 'review' : undefined} />)}
      </div>
      <div className="word-question">
        <p>{listening ? '听发音，写出英文单词' : cloze ? '选择最适合填入空格的单词' :
          skill === 'spelling' ? '根据释义拼写单词' : reverse ? '选择对应的英文单词' : '选择正确的中文释义'}</p>
        {listening ? !feedback && <div className="word-listen">
          <button aria-pressed={audio.playing === 'terms'} onClick={() => audio.play(word)}><Volume2 size={22} />重播发音</button>
          <button aria-pressed={audio.playing === 'slow'} onClick={() => audio.play(word, 'slow')}>慢读</button>
        </div> : <h2 ref={prompt} tabIndex={-1} className={cloze ? 'word-cloze' : ''} lang={reverse && !cloze ? 'zh' : 'en'}>
          {cloze ? <FillBlank word={word} /> : reverse ? word.meaning : word.term}
        </h2>}
        {fallback && !feedback && <p role="alert">本题已显示释义「{word.meaning}」，答对后仍需复习听写。</p>}
        {(skill === 'spelling' || fallback) && needsContext(word) && !feedback &&
          <p className="word-context" lang="en"><FillBlank word={word} /></p>}
        {!options.length ? <form onSubmit={event => { event.preventDefault(); if (input.trim()) submit(input) }}>
          <input aria-label="拼写单词" ref={spelling} value={input} onChange={event => update({ input: event.target.value })}
            autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={45}
            readOnly={!!feedback} placeholder="输入英文单词" />
          {!feedback && <button className="word-primary" disabled={!input.trim()}>提交</button>}
        </form> : <div className="word-options">
          {options.map((option, i) => {
            const value = reverse ? option.term : option.meaning
            const right = feedback && option === word
            const wrong = feedback && !right && value === feedback.input
            return <button key={option.term} disabled={!!feedback} onClick={() => submit(value)}
              className={right ? 'right' : wrong ? 'wrong' : ''}>
              <span>{'ABCD'[i]}</span>{value}{right && <Check size={17} />}{wrong && <X size={17} />}
            </button>
          })}
        </div>}
        {!feedback ? <>
          {hint && <div className="word-hint" role="status">{cloze ? word.translation :
            `首字母 ${word.term[0]}，共 ${word.term.length} 个字母`} · 本题将加入复习</div>}
          <div className="word-helpers">
            {(cloze || !options.length) && !hint && <button className="word-text" onClick={() => {
              update({ hint: true })
              spelling.current?.focus()
            }}>{cloze ? '看例句翻译' : '提示首字母'}</button>}
            <button className="word-text" onClick={() => submit('')}>不认识，查看答案</button>
          </div>
        </> : <div className="word-response">
          <div role="status">
            <WordPicture word={word} />
            <strong className={feedback.correct && !feedback.assisted ? 'right' : 'wrong'}>
              {feedback.correct ? <><CircleCheck size={18} />{feedback.assisted ? '提示后答对' : '答对了'}</> : <><CircleX size={18} />需复习</>}
            </strong>
            <b>{word.term} · {word.meaning}</b>
            {!options.length && <SpellingFeedback answer={feedback} />}
            <Pronunciation word={word} audio={audio} />
            <Example word={word} audio={audio} />
            {(!feedback.correct || feedback.assisted) && <div className="word-note">{word.note}</div>}
            {feedback.confused && <Confusion word={feedback.confused} />}
          </div>
          <button ref={next} className="word-primary" onClick={advance}>{remaining ? '下一题' : '查看结果'}<ArrowRight size={16} /></button>
        </div>}
      </div>
    </section>
    <aside className="word-aside word-score" ref={score} aria-label="本轮进度">
      <h2>本轮进度{questions.length > 1 && <small>点击题号切换</small>}</h2>
      <div className="word-counts">
        <span>独立答对 <b>{correct}</b></span><span>待复习 <b>{answers.length - correct}</b></span><span>未答 <b>{remaining}</b></span>
      </div>
      <ol>{attempts.map(({ feedback: done, input, hint, fallback }, i) => {
        const passed = done?.correct && !done.assisted
        const draft = !done && !!input.trim()
        const status = done ? passed ? '独立答对' : '待复习' : draft ? '未提交' : '未答'
        const label = '第 ' + (i + 1) + ' 题，' + status + (!done && (hint || fallback) ? '，已用提示' : '')
        return <li key={i}>
          <button aria-label={label} title={label} aria-current={i === index ? 'step' : undefined}
            data-state={done ? passed ? 'passed' : 'review' : draft ? 'draft' : undefined}
            onClick={() => goTo(i)}>
            {i + 1}
            {done && (passed ? <Check size={14} /> : <RotateCcw size={13} />)}
          </button>
        </li>
      })}</ol>
      <p>{kind === 'placement' ? '每档难度各两题。遇到生词可以选「不认识」，完成后推荐起步难度。' :
        kind === 'retry' || kind === 'repeat' ? '错词答对后标为已订正，稍后将穿插复测。重测不改变推荐难度。' :
        mode === 'mixed' ? '优先练习薄弱题型，已通过的词会换个方式考。听写题会自动播放。' :
        mode === 'choice' ? '可按 A、B、C、D 选答案，按 Enter 继续。' : '需要时可查看提示。用过提示的词会留在待复习列表中。'}</p>
    </aside>
  </>
}

type ResultProps = {
  answers: Answer[]
  current: Profile
  suggested: Profile
  deck: Deck
  kind: QuizKind
  memory: Memory
  practice: (words: Word[], mode: Mode) => void
  agent: ReactNode
  restart: (words: Word[], kind: QuizKind) => void
  back: () => void
  accept: () => void
}

export function QuizResult({ answers, current, suggested, deck, kind, memory, practice, agent, restart, back, accept }: ResultProps) {
  const misses = answers.filter(answer => !answer.correct || answer.assisted)
  const score = answers.length - misses.length
  const change = suggested.level - current.level
  const percent = Math.round(score / answers.length * 100)
  return <>
    <section className="word-sheet word-result" aria-label="测验结果">
      <header className="word-bar"><button className="word-text" onClick={back}><ArrowLeft size={16} />返回词卡</button>测验结果</header>
      <div className="word-result-body">
        <div className="word-summary">
          <div className="word-percent" style={{ background: `conic-gradient(var(--accent) ${percent}%, var(--line) 0)` }}><b>{percent}%</b></div>
          <div><h2>{misses.length ? `还有 ${misses.length} 个词待复习` : kind === 'retry' ? '错词已全部订正' : '全部答对！'}</h2>
            <p>独立答对 {score} / {answers.length} 题{answers.some(a => a.assisted) && ' · 提示后答对计入复习'}</p></div>
        </div>
        {misses.length > 0 && <ul>{misses.map(answer => {
          const { word, input, assisted, correct, skill, confused } = answer
          return <li key={word.term}>
            <details><summary><b>{word.term}</b><span>{word.meaning}</span>
              <small>{skillNames[skill]} · {assisted && correct ? '提示后答对' : input ? '你的答案 · ' + input : '未作答'}</small>
            </summary>
              {(skill === 'spelling' || skill === 'listening') && <SpellingFeedback answer={answer} />}
              <div className="word-note">{word.note}</div>
              {confused && <Confusion word={confused} />}
            </details>
          </li>
        })}</ul>}
        <div className="word-actions">
          {misses.length > 0 && <button onClick={() => restart(misses.map(a => a.word), 'retry')}><RotateCcw size={16} />只测错词</button>}
          <button onClick={() => restart(answers.map(a => a.word), 'repeat')}>再测一次</button>
        </div>
        <WordReport memory={memory} practice={practice} expanded />
      </div>
    </section>
    <aside className="word-aside word-suggestion">
      <h2>{deck.tip ? 'Agent 推荐' : '下一组建议'}</h2>
      <h3>{goals[suggested.goal]} · {levels[suggested.level]}</h3>
      <p>{kind === 'placement' ? `摸底答对 ${score} 题，建议从「${levels[suggested.level]}」开始。` :
        kind === 'retry' || kind === 'repeat' ? '沿用首次测验建议，已订正的词会在后续练习中复测。' :
        kind === 'drill' ? '专项练习不改变推荐难度。' :
        kind === 'custom' ? '自选词测验保留原有难度。' :
        change > 0 ? '正确率达到 90%，试试更难的词。' : change < 0 ? '正确率低于 60%，先回到上一档巩固。' : '保持当前难度，继续巩固。'}
        {deck.reviews > 0 && `本组含 ${deck.reviews} 个复习词。`}</p>
      {deck.tip && <p>{deck.tip}</p>}
      <div>{deck.words.map(word => {
        const skill = weakSkill(memory, word)
        return <span key={word.term}><b lang="en">{word.term}</b>{skill && <small> · {skillNames[skill]}</small>}</span>
      })}</div>
      {agent}
      <button className="word-primary" onClick={accept}>学习下一组<ArrowRight size={16} /></button>
    </aside>
  </>
}
