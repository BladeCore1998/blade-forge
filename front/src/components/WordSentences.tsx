import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Eye, RotateCcw, Volume2 } from 'lucide-react'
import { goals, levels, type Goal, type Level, type Word } from '../lib/word-bank'
import { fillBlank, gradeSentence, lessons, type Lesson, type SentenceMarks, type SentenceResult, type Target } from '../lib/word-sentences'
import { shuffle, type Memory } from '../lib/vocabulary'
import type { WordAudio } from '../lib/word-audio'
import ToolIconButton from './ToolIconButton'
import WordPicture from './WordPicture'
import { Pronunciation } from './WordStudy'
import './WordSentences.css'

type Props = {
  lesson: Lesson
  marks: SentenceMarks
  memory: Memory
  audio: WordAudio
  change: (id: number) => void
  review: (word: Word) => void
  submit: (result: SentenceResult) => void
}

function groupName(lesson: Lesson) {
  const [goal, level] = lesson.group.split('-')
  return goals[goal as Goal] + ' · ' + levels[Number(level) as Level]
}

function SentenceCopy({ lesson, chunk, children }: {
  lesson: Lesson; chunk?: number; children: (target: Target) => ReactNode
}) {
  return <p lang="en" className="sentence-copy">
    {lesson.parts.map((part, i) => <span key={i} data-active={chunk === i}>
      {i > 0 && ' '}{part.tokens.map((token, j) => typeof token === 'string' ? token :
        <span key={j} className="sentence-token">{children(token)}{token.punctuation}</span>)}
    </span>)}
  </p>
}

export default function WordSentences({ lesson, marks, memory, audio, change, review, submit }: Props) {
  const [view, setView] = useState<{ testing: boolean; grammar: boolean }>()
  const testing = view?.testing
  const [attempt, setAttempt] = useState(0)
  const [selected, setSelected] = useState(0)
  const [chunk, setChunk] = useState<number>()
  const [translated, setTranslated] = useState(false)
  const [simple, setSimple] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const grammarPanel = useRef<HTMLElement>(null)
  const { id, parts, words } = lesson
  const word = words[selected]
  const marked = memory.get(word)?.mark === 'review'
  const passed = [...marks.values()].filter(mark => mark === 'passed').length
  const pending = [...marks].filter(([, mark]) => mark === 'review').map(([id]) => id)
  const next = () => change((id + 1) % lessons.length)

  function switchView(test: boolean, grammar = false) {
    audio.stop()
    setView({ testing: test, grammar })
    setChunk(undefined)
    setSimple(false)
  }

  // 视图切换后立即定位，避免下一帧抢走首个选词按钮的键盘焦点。
  useLayoutEffect(() => {
    if (!view) return
    const target = view.grammar ? grammarPanel.current : heading.current
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }, [view])

  function pick(index: number) {
    audio.stop()
    setChunk(undefined)
    setSelected(index)
    setSimple(false)
  }

  function hear(track: 'sentence' | 'slow-sentence' | 'clauses', part?: number) {
    if (audio.playing === track && chunk === part) return audio.stop()
    setSimple(false)
    setChunk(part)
    void audio.read(id, track, part)
  }

  return <>
    <section className="word-sheet sentence-reader" aria-label="长难句精读">
      <header className="sentence-heading">
        <h2 ref={heading} tabIndex={-1}><span>{String(id + 1).padStart(2, '0')}</span>{lesson.title}</h2>
        {testing ? <button className="word-text" onClick={() => switchView(false)}>返回精读</button> :
          <div className="sentence-pager">
            <ToolIconButton label="上一句" onClick={() => change((id + lessons.length - 1) % lessons.length)}>
              <ChevronLeft size={18} />
            </ToolIconButton>
            <label>
              句子目录<ChevronDown size={15} />
              <select aria-label="选择长难句" value={id} onChange={e => change(Number(e.target.value))}>
                {lessons.filter((_, index) => index % 3 === 0).map(first =>
                  <optgroup key={first.group} label={groupName(first)}>
                    {lessons.slice(first.id, first.id + 3).map(item =>
                      <option key={item.id} value={item.id}>
                        {item.id + 1} · {item.title} · {item.grammar}{marks.has(item.id) ? marks.get(item.id) === 'passed' ? '（已通过）' : '（待复习）' : ''}
                      </option>)}
                  </optgroup>)}
              </select>
            </label>
            <ToolIconButton label="下一句" onClick={next}><ChevronRight size={18} /></ToolIconButton>
          </div>}
      </header>
      {testing ? <SentenceTest key={attempt} lesson={lesson} submit={submit} back={() => switchView(false, true)} next={next}
        retry={() => { setAttempt(attempt + 1); switchView(true) }} /> : <>
        <div className="sentence-paper">
          <div className="sentence-meta">
            <span>{groupName(lesson)}</span>
            <button className="word-text" onClick={() => switchView(false, true)}>
              {lesson.grammar}<ChevronDown size={14} />
            </button>
          </div>
          {simple ? <p className="sentence-copy" lang="en">{lesson.core}</p> :
            <SentenceCopy lesson={lesson} chunk={chunk}>{token =>
              <button aria-pressed={selected === token.index && chunk === undefined}
                onClick={() => pick(token.index)}>{token.text}</button>}
            </SentenceCopy>}
          {translated && !simple && <p className="sentence-translation">{lesson.translation}</p>}
          <div className="sentence-tools">
            <button className="word-text" aria-pressed={audio.playing === 'sentence'} onClick={() => hear('sentence')}>
              <Volume2 size={17} />朗读整句
            </button>
            <button className="word-text" aria-pressed={audio.playing === 'slow-sentence'} onClick={() => hear('slow-sentence')}>慢读整句</button>
            <button className="word-text" aria-pressed={translated && !simple} onClick={() => {
              setTranslated(simple || !translated)
              setSimple(false)
            }}><Eye size={15} />译文</button>
            <button className="word-text" aria-pressed={simple} onClick={() => {
              audio.stop()
              setChunk(undefined)
              setSimple(!simple)
            }}>{simple ? '还原整句' : '只看主干'}</button>
          </div>
        </div>
        <div className="sentence-entry">
          <WordPicture word={word} />
          <div aria-live="polite">
            <h3><b lang="en">{word.term}</b><i>{word.pos}</i>{word.meaning}</h3>
            <Pronunciation word={word} audio={audio} />
          </div>
          <button disabled={marked} onClick={() => review(word)}>
            {marked ? <Check size={16} /> : <RotateCcw size={16} />}{marked ? '已加入复习' : '加入复习'}
          </button>
          <p className="sentence-note">{word.note}</p>
        </div>
      </>}
    </section>
    {!testing && <>
      <aside className="word-aside sentence-focus" aria-label="本句学习">
        <header><h2>本句重点词</h2><span>{words.length} 词</span></header>
        <div className="sentence-terms">
          {words.map((item, i) => <button key={item.term} aria-pressed={i === selected} onClick={() => pick(i)}>
            <b lang="en">{item.term}</b><span>{item.meaning}</span>
          </button>)}
        </div>
        <button className="word-primary" onClick={() => switchView(true)}>开始练习<ArrowRight size={16} /></button>
        <p className="sentence-sub">5 处选词填空 · 1 道语法题</p>
        <div className="sentence-stats">
          <span>已通过 {passed} / {lessons.length} 句</span>
          <button className="word-text" disabled={!pending.length} onClick={() => {
            const target = pending[(pending.indexOf(id) + 1) % pending.length]
            if (target === id) switchView(true)
            else change(target)
          }}>复习错句 {pending.length}</button>
        </div>
      </aside>
      <section className="word-sheet sentence-grammar" ref={grammarPanel} tabIndex={-1} aria-label="语法拆解">
        <header><h2><BookOpen size={17} />语法拆解</h2><strong>{lesson.grammar}</strong></header>
        <div className="sentence-core">
          <span>主干</span><p lang="en">{lesson.core}</p>
        </div>
        <p className="sentence-rule">{lesson.explain}</p>
        {parts.map((part, i) => <div key={i} className="sentence-part" data-active={chunk === i}>
          <button className="sentence-locate" aria-pressed={i === chunk} onClick={() => {
            audio.stop()
            setSimple(false)
            setChunk(chunk === i ? undefined : i)
          }}>
            <span>{part.role}</span><span lang="en">{part.text}</span><small>{part.translation}</small>
          </button>
          <ToolIconButton label={'朗读第 ' + (i + 1) + ' 段'} aria-pressed={audio.playing === 'clauses' && chunk === i}
            onClick={() => hear('clauses', i)}><Volume2 size={17} /></ToolIconButton>
        </div>)}
        <footer><button className="word-text" onClick={next}>换一句<ChevronRight size={16} /></button>
          <button onClick={() => switchView(true)}>练习本句<ArrowRight size={16} /></button></footer>
      </section>
    </>}
  </>
}

type TestProps = Pick<Props, 'lesson' | 'submit'> & { back: () => void; next: () => void; retry: () => void }

function SentenceTest({ lesson, submit, back, next, retry }: TestProps) {
  const [pool] = useState(() => shuffle(lesson.words))
  const [options] = useState(() => shuffle(lesson.answers))
  const [choices, setChoices] = useState<(Word | null)[]>(() => lesson.words.map(() => null))
  const [active, setActive] = useState(0)
  const [grammar, setGrammar] = useState<string>()
  const [result, setResult] = useState<SentenceResult>()
  const summary = useRef<HTMLDivElement>(null)
  const blanks = choices.filter(word => !word).length

  function pick(word: Word) {
    const filled = fillBlank(choices, active, word)
    setChoices(filled)
    const next = filled.findIndex((item, i) => !item && i > active)
    setActive(next >= 0 ? next : Math.max(0, filled.indexOf(null)))
  }

  function check() {
    if (result) return
    const outcome = gradeSentence(lesson, choices, grammar)
    setResult(outcome)
    submit(outcome)
  }

  useLayoutEffect(() => {
    if (!result) return
    summary.current?.focus({ preventScroll: true })
    summary.current?.scrollIntoView({ block: 'nearest' })
  }, [result])

  return <div className="sentence-test">
    {result && <div className="sentence-summary" ref={summary} tabIndex={-1} role="status">
      <strong className={result.passed ? '' : 'wrong'}>{result.passed ? '本句已通过' : '本句待复习'}</strong>
      <span>词汇 {result.hits} / 5</span><span>语法 {result.grammarCorrect ? '正确' : '待复习'}</span>
    </div>}
    <h3>选词填空 <small>{result ? '原句中的正确答案' : '选择空格，再选下方单词'}</small></h3>
    <SentenceCopy lesson={lesson}>{({ text, index: k }) => result ?
      <b className={result.answers[k].correct ? 'right' : 'wrong'}>{text}</b> :
      <button aria-label={'第 ' + (k + 1) + ' 空，' + (choices[k]?.term ?? '未填')}
        aria-pressed={active === k} onClick={() => setActive(k)}>{choices[k]?.term ?? k + 1}</button>}
    </SentenceCopy>
    {result ? <>
      <p className="sentence-translation">{lesson.translation}</p>
      {result.answers.map((answer, i) => !answer.correct && <div className="sentence-miss" key={answer.word.term}>
        <span>第 {i + 1} 空</span><del>{answer.input || '未填'}</del> → <b>{answer.word.term}</b> {answer.word.meaning}
      </div>)}
    </> : <div className="sentence-bank">
      {pool.map(word => <button key={word.term} lang="en" data-used={choices.includes(word)} onClick={() => pick(word)}>
        {word.term}
      </button>)}
      <button className="word-text" disabled={blanks === choices.length}
        onClick={() => { setChoices(choices.map(() => null)); setActive(0) }}>重填</button>
    </div>}
    <h3>语法判断</h3>
    <p className="sentence-question">{lesson.question}</p>
    <div className="sentence-choices">
      {options.map((item, i) => <button key={item} disabled={!!result} aria-pressed={grammar === item}
        className={result ? item === lesson.answers[0] ? 'right' : item === grammar ? 'wrong' : '' : ''}
        onClick={() => setGrammar(item)}>
        <span>{'ABC'[i]}</span>{item}{!!result && item === lesson.answers[0] && <Check size={16} />}
      </button>)}
    </div>
    {result ? <>
      <div className="word-note"><b>{lesson.grammar}</b><p>{lesson.explain}</p></div>
      <div className="word-actions">
        <button onClick={back}>查看拆解</button>
        <button onClick={retry}>再练一次</button>
        <button className="word-primary" onClick={next}>学习下一句<ArrowRight size={16} /></button>
      </div>
    </> : <>
      <p className="sentence-sub">{blanks ? '未填的 ' + blanks + ' 个词将加入复习。' : '已填完 5 个空。'}{!grammar && '语法题尚未作答。'}</p>
      <button className="word-primary" onClick={check}>核对答案<Check size={17} /></button>
    </>}
  </div>
}
