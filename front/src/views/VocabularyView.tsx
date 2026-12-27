import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, ChevronDown, Cpu, GraduationCap, MessagesSquare, Plane, RefreshCw, SlidersHorizontal } from 'lucide-react'
import ToolShell from '../components/ToolShell'
import WordStudy from '../components/WordStudy'
import WordQuiz, { QuizResult, type QuizKind } from '../components/WordQuiz'
import WordLibrary from '../components/WordLibrary'
import WordSentences from '../components/WordSentences'
import { applySentence, lessons, matchingLesson, type SentenceMarks } from '../lib/word-sentences'
import { useWordAudio } from '../lib/word-audio'
import { goals, levels, type Goal, type Level, type Word } from '../lib/word-bank'
import { getPlans, nextLevel, placementLevel, placementWords, questions, recommend, record, selfAssess, type Answer, type Deck, type Memory,
  type Mode, type Plans, type Profile, type Question } from '../lib/vocabulary'
import './VocabularyView.css'

const initial: Profile = { goal: 'travel', level: 1, size: 5 }
const icons = { travel: Plane, daily: MessagesSquare, work: BriefcaseBusiness, study: GraduationCap }
const tips = {
  travel: '从问路、乘车到住宿，试着把词放进一段旅行对话。',
  daily: '用这些词说说今天的生活，再试着向朋友提问。',
  work: '模拟一次工作沟通，用新词写一封简短邮件。',
  study: '先回想词义，再从例句里找出帮助理解它的线索。',
}
type Quiz = {
  questions: Question[]
  kind: QuizKind
  mode: Mode
  target: Level
  fromRound: boolean
  answers?: Answer[]
}

export default function VocabularyView() {
  const [profile, setProfile] = useState(initial)
  const [memory, setMemory] = useState<Memory>(new Map())
  const [deck, setDeck] = useState(() => recommend(initial, memory))
  const [index, setIndex] = useState(0)
  const [rated, setRated] = useState(new Set<Word>())
  const [mode, setMode] = useState<Mode>('choice')
  const [quiz, setQuiz] = useState<Quiz>()
  const [library, setLibrary] = useState<'all' | 'review'>()
  const [reading, setReading] = useState(false)
  const [lessonId, setLessonId] = useState<number>()
  const [marks, setMarks] = useState<SentenceMarks>(new Map())
  const [custom, setCustom] = useState(false)
  const audio = useWordAudio()
  const [expanded, setExpanded] = useState(false)
  const [plans, setPlans] = useState<Plans>()
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const request = useRef<AbortController | null>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const [focusRequest, setFocusRequest] = useState(0)
  const waiting = deck.words.filter(word => memory.get(word)?.mark === 'review')
  const corrected = deck.words.filter(word => memory.get(word)?.mark === 'corrected')
  const focusWords = waiting.length ? waiting : corrected

  useEffect(() => () => request.current?.abort(), [])

  function cancel() {
    request.current?.abort()
    request.current = null
    setPending(false)
  }

  function focusWorkspace() {
    setExpanded(false)
    setFocusRequest(value => value + 1)
  }

  // 在新内容提交时恢复焦点，避免下一帧抢走用户刚移到报告标题上的焦点。
  useLayoutEffect(() => {
    if (!focusRequest) return
    workspace.current?.focus({ preventScroll: true })
    workspace.current?.scrollIntoView({ block: 'start' })
  }, [focusRequest])

  function learn(next: Profile, group: Deck, manual = false) {
    cancel()
    audio.stop()
    setCustom(manual)
    setLessonId(undefined)
    setDeck(group)
    setProfile(next)
    setQuiz(undefined)
    setIndex(0)
    setRated(new Set())
  }

  function showLesson(id: number) {
    cancel()
    audio.stop()
    setLessonId(id)
    setReading(true)
    focusWorkspace()
  }

  function adjust(changes: Partial<Profile>) {
    const next = { ...profile, ...changes }
    if (next.goal === profile.goal && next.level === profile.level && next.size === profile.size && !custom) return
    learn(next, recommend(next, memory, plans))
  }

  async function toggleAgent() {
    if (pending) return cancel()
    setNotice('')
    if (!quiz && deck.tip) {
      setPlans(undefined)
      learn(profile, recommend(profile, memory))
      return
    }
    if (!quiz && plans?.[`${profile.goal}-${profile.level}`]) {
      learn(profile, recommend(profile, memory, plans))
      return
    }
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    const timer = window.setTimeout(() => controller.abort(), 30000)
    try {
      const data = await getPlans(controller.signal)
      if (request.current !== controller) return
      setPlans(data)
      if (!quiz) learn(profile, recommend(profile, memory, data))
    } catch (e) {
      if (request.current !== controller) return
      setNotice(e instanceof Error && e.message === 'not_configured'
        ? 'Agent 未配置，已使用本地推荐。' : 'Agent 暂时不可用，已使用本地推荐。')
    } finally {
      window.clearTimeout(timer)
      if (request.current === controller) cancel()
    }
  }

  function test(words: Word[], kind: QuizKind = custom ? 'custom' : 'round', chosen?: Mode) {
    cancel()
    const quizMode = kind === 'placement' ? 'choice' : chosen ?? quiz?.mode ?? mode
    const items = questions(words, quizMode, memory)
    if (items[0].skill === 'listening') void audio.play(items[0].word)
    else audio.stop()
    setQuiz({ questions: items, kind, mode: quizMode, target: quiz?.target ?? profile.level,
      fromRound: kind === 'round' || (kind !== 'drill' && !!quiz?.fromRound) })
    setExpanded(false)
  }

  function practice(words: Word[], mode: Mode) {
    test(words, 'drill', mode)
  }

  function mark(review: boolean) {
    cancel()
    audio.stop()
    const word = deck.words[index]
    setMemory(previous => selfAssess(previous, word, review))
    const seen = new Set(rated).add(word)
    setRated(seen)
    const next = deck.words.findIndex((item, i) => i > index && !seen.has(item))
    if (seen.size === deck.words.length) test(deck.words)
    else setIndex(next < 0 ? deck.words.findIndex(item => !seen.has(item)) : next)
  }

  function finish(answers: Answer[]) {
    if (!quiz) return
    const target = quiz.kind === 'placement' ? placementLevel(answers)
      : quiz.kind === 'round' ? nextLevel(profile.level, answers) : quiz.target
    setQuiz({ ...quiz, target, answers })
    focusWorkspace()
  }

  function back() {
    cancel()
    audio.stop()
    setQuiz(undefined)
    if (rated.size === deck.words.length) {
      setRated(new Set())
      setIndex(0)
    }
    focusWorkspace()
  }

  function results(answers: Answer[], { target, kind, fromRound }: Quiz) {
    const suggested = { ...profile, level: target }
    const misses = answers.filter(answer => !answer.correct || answer.assisted).map(answer => answer.word)
    const next = fromRound ? recommend(suggested, memory, plans, deck.words, misses)
      : recommend(suggested, memory, plans)
    return <QuizResult answers={answers} current={profile} suggested={suggested} deck={next}
      memory={memory} practice={practice}
      kind={kind} restart={test} back={back} accept={() => { learn(suggested, next); focusWorkspace() }}
      agent={!next.tip && <>
        <button onClick={toggleAgent}><Cpu size={16} />{pending ? '取消推荐' : 'Agent 推荐'}</button>
        <p role="status">{pending ? '正在挑选优先词…' : notice || (plans ? '本组暂无有效的 Agent 推荐，沿用本地选词。' : '')}</p>
      </>} />
  }

  return <ToolShell unit="vocabulary">
    {!quiz && <div className="word-modes" role="group" aria-label="学习模式">
      <button aria-pressed={!reading} onClick={() => {
        if (reading) { audio.stop(); setReading(false); focusWorkspace() }
      }}>单词速记</button>
      <button aria-pressed={reading} onClick={() => {
        if (!reading) showLesson(lessonId ?? matchingLesson(profile, deck.words, memory, marks).id)
      }}>长难句精读</button>
      <span>{lessons.length} 句 · 每句 5 词</span>
    </div>}
    <div className="word-space" ref={workspace} tabIndex={-1}>
      {reading && lessonId !== undefined ?
        <WordSentences key={lessonId} lesson={lessons[lessonId]} marks={marks} memory={memory} audio={audio}
          change={showLesson} review={word => setMemory(previous => selfAssess(previous, word, true))}
          submit={result => {
            setMemory(previous => applySentence(previous, result, marks.has(lessonId)))
            setMarks(previous => new Map(previous).set(lessonId, result.passed ? 'passed' : 'review'))
          }} /> :
        quiz?.answers ? results(quiz.answers, quiz) : quiz ?
        <WordQuiz questions={quiz.questions} mode={quiz.mode} kind={quiz.kind} audio={audio}
          answer={answer => setMemory(previous => record(previous, answer, quiz.kind === 'retry' || quiz.kind === 'repeat'))}
          back={back} finish={finish} /> : <>
        <WordStudy goal={profile.goal} words={deck.words} memory={memory} rated={rated} index={index} audio={audio}
          openLibrary={review => { cancel(); audio.stop(); setLibrary(review ? 'review' : 'all') }}
          select={i => { cancel(); audio.stop(); setIndex(i) }} mark={mark} mode={mode} setMode={setMode}
          start={() => test(deck.words)} practice={practice} />
        {library && <WordLibrary memory={memory} review={library === 'review'} close={() => setLibrary(undefined)}
          study={words => {
            setLibrary(undefined)
            learn(profile, { words, reviews: words.filter(item => memory.get(item)?.mark === 'review').length, tip: '' }, true)
            focusWorkspace()
          }} />}
        <aside className="word-aside word-coach" aria-label="选词助手">
          <header>
            <h2><SlidersHorizontal size={18} />选词助手</h2>
            <span>{custom ? '自选词单' : deck.tip ? 'Agent 推荐' : '本地推荐'}</span>
          </header>
          <button className="word-collapse" aria-expanded={expanded} aria-controls="word-settings" onClick={() => setExpanded(!expanded)}>
            <SlidersHorizontal size={16} />{custom ? '自选词单' : goals[profile.goal] + ' · ' + levels[profile.level]} · {deck.words.length} 词
            <span>{deck.tip ? 'Agent 推荐' : '选词与摸底'}</span><ChevronDown size={16} />
          </button>
          <div id="word-settings" className={expanded ? 'open' : ''}>
            <fieldset><legend>学习目标</legend>
              <div className="word-goals">
                {(Object.keys(goals) as Goal[]).map(goal => {
                  const Icon = icons[goal]
                  return <button key={goal} aria-pressed={profile.goal === goal} onClick={() => adjust({ goal })}>
                    <Icon size={16} />{goals[goal]}
                  </button>
                })}
              </div>
            </fieldset>
            <fieldset><legend>当前水平
              <button className="word-text" onClick={() => test(placementWords(profile.goal, deck.words), 'placement')}>
                6 题摸底<ArrowRight size={14} />
              </button>
            </legend>
              <div>{([1, 2, 3] as Level[]).map(level => <button key={level} aria-pressed={profile.level === level}
                onClick={() => adjust({ level })}>{levels[level]}</button>)}</div>
            </fieldset>
            <fieldset><legend>每组词量</legend>
              <div>{[5, 8, 10].map(size => <button key={size} aria-pressed={profile.size === size}
                onClick={() => adjust({ size })}>{size} 词</button>)}</div>
            </fieldset>
            <div className="word-planner">
              <button className="word-primary" onClick={toggleAgent}><Cpu size={17} />
                {pending ? '取消推荐' : deck.tip ? '切回本地选词' : 'Agent 推荐'}
              </button>
              <button onClick={() => learn(profile, recommend(profile, memory, plans, deck.words))}>
                <RefreshCw size={15} />换一组
              </button>
            </div>
            <div className="word-advice" role="status">
              {pending ? 'Agent 正在为各组挑选优先词，继续学习可取消。' : <>
                {notice && <p>{notice}</p>}
                {!notice && plans && !plans[`${profile.goal}-${profile.level}`] && !custom &&
                  <p>本组暂无有效的 Agent 推荐，沿用本地选词。</p>}
                <div className="word-plan-title">
                  <strong>{focusWords.length ? waiting.length ? '重点复习' : '隔组复测' : '本组练习'}</strong>
                  <span>{custom ? '自选词单' : goals[profile.goal] + ' · ' + levels[profile.level]}</span>
                </div>
                <p>{focusWords.length > 0 &&
                  <>先试着回想 <b>{focusWords.slice(0, 2).map(word => word.term).join('、')}</b>{focusWords.length > 2 ? ' 等词' : ''}。 </>}
                  {custom ? '自选词单可直接测验，调整选词条件后恢复推荐。' : deck.tip || tips[profile.goal]}</p>
                {!plans && <small>Agent 从 5000 个单词中挑选，答题记录不上传。</small>}
              </>}
            </div>
            <button className="word-done" onClick={focusWorkspace}>回到词卡<ArrowRight size={16} /></button>
          </div>
        </aside>
      </>}
    </div>
  </ToolShell>
}
