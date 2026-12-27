import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bot, BookOpen, Check, ChevronDown, Globe, Play, RotateCcw, Volume2, X } from 'lucide-react'
import { maskedWord, usesAudio, wordReading, type Kana, type Mode, type Script } from '../lib/kana'
import type { KanaAudio } from '../lib/kana-audio'
import { contrast } from '../lib/kana-contrast'
import { lessons, type Lesson } from '../lib/kana-lessons'
import { material } from '../lib/materials'
import { pairHint, restore, sameSound, soundHint, soundPartner, supplement, type LessonCache, type SavedLesson } from '../lib/kana-teacher'
import ToolIconButton from './ToolIconButton'

export function SpeakButton({ play, label = '播放读音' }: { play: () => void; label?: string }) {
  return <ToolIconButton className="kana-voice" label={label} onClick={play}><Volume2 size={20} /></ToolIconButton>
}

export function ExampleWord({ item, play }: { item: Kana; play: (entry: Kana) => void }) {
  return <div className="kana-example">
    <span>例词</span>
    <div><b lang="ja">{[...item.word].map((letter, i) =>
      letter === item.hira ? <em key={i}>{letter}</em> : letter)}</b>
      <small>{wordReading(item)}</small>
    </div>
    {item.meaning}
    <SpeakButton label={'朗读例词 ' + item.word} play={() => play(item)} />
  </div>
}

export function ContrastPair({ item, partner, script, audio }: {
  item: Kana; partner: Kana; script: Script; audio: KanaAudio
}) {
  const inContext = sameSound(item, partner)
  return <div className="kana-contrast">
    <div>
      {[item, partner].map(k => <button key={k.index} onClick={() => inContext ? audio.playWord(k) : audio.play(k)}>
        <span lang="ja">{k[script]}</span>{inContext ? k.word : k.romaji}<Volume2 size={16} />
      </button>)}
    </div>
    <p>{pairHint(item, partner, script)}</p>
  </div>
}

const topics = ['发音跟读', '字形辨析', '当场检验'] as const
type Topic = typeof topics[number]

export function useKanaTeacher() {
  const [cache] = useState<LessonCache>(() => new Map())
  const [topic, setTopic] = useState<Topic | null>(null)
  return { cache, topic, setTopic }
}

export type KanaTeacher = ReturnType<typeof useKanaTeacher>

function Pronunciation({ item, lesson, audio, mistake }: { item: Kana; lesson: Lesson; audio: KanaAudio; mistake?: Kana }) {
  const partner = mistake ?? soundPartner(item)
  const inContext = sameSound(item, partner)
  return <>
    <h3>{lesson.focus}</h3>
    <p>{lesson.drill}</p>
    <div className="kana-beats">
      <button onClick={() => audio.play(item)} aria-label={'跟读单音 ' + item.hira}>
        <Volume2 size={16} /><b lang="ja">{item.hira}</b>{item.romaji}
      </button>
      <ArrowRight size={15} />
      <button onClick={() => audio.playWord(item)} aria-label={'跟读整词 ' + item.word}>
        <Volume2 size={16} />
        <span lang="ja">{[...item.word].map((c, i) =>
          <b key={i} data-target={c === item.hira}>{c}</b>)}</span>
        {item.word.length} 拍
      </button>
    </div>
    <div className="kana-listen">
      <span>{inContext ? '同音，听例词' : mistake ? '正确音和你的选择' : '对比听'}</span>
      {[item, partner].map(k => <button key={k.index} onClick={() => inContext ? audio.playWord(k) : audio.play(k)}>
        <Volume2 size={15} />{inContext ? k.word : k.hira + ' ' + k.romaji}
      </button>)}
    </div>
    <p>{soundHint(item, partner)}</p>
  </>
}

const { paths } = material('kana-strokes')

function Diagram({ letter, run }: { letter: string; run: number }) {
  const strokes = paths[letter]
  // 字帖用绝对坐标 M 起笔，静态视图也标出末笔起点。
  const start = /^M([\d.]+),([\d.]+)/.exec(strokes.at(-1)!)
  return <svg key={run} viewBox="0 0 109 109" className="kana-diagram" aria-hidden="true" data-run={run > 0}>
    <g className="kana-outline">{strokes.map(d => <path key={d} d={d} />)}</g>
    {strokes.map((d, i) => <path key={d} d={d} pathLength="1" style={{ animationDelay: i * .8 + 's' }} />)}
    {start && <circle cx={start[1]} cy={start[2]} r="4.5" />}
  </svg>
}

function Characters({ item, lesson, script, partner, audio }: {
  item: Kana; lesson: Lesson; script: Script; partner: Kana; audio: KanaAudio
}) {
  const [run, setRun] = useState(0)
  const inContext = sameSound(item, partner)
  return <>
    <div className="kana-glyphs">
      {(['hira', 'kata'] as const).map(form => <div key={form}>
        <b lang="ja">{item[form]}</b>
        <span>{form === 'hira' ? '平假名' : '片假名'}</span>
        <p>{lesson[form]}</p>
      </div>)}
    </div>
    <div className="kana-split kana-compare-title">
      <h3>圆点是末笔起点</h3>
      <button onClick={() => setRun(run + 1)}><Play size={14} />对照演示</button>
    </div>
    <div className="kana-traces">
      {[item, partner].map(k => <button key={k.index} onClick={() => inContext ? audio.playWord(k) : audio.play(k)}
        aria-label={inContext ? '对照例词 ' + k.word : '对照读音 ' + k[script]}>
        <Diagram letter={k[script]} run={run} />
        <span><Volume2 size={15} />{inContext ? k.word : k[script] + ' ' + k.romaji}</span>
      </button>)}
    </div>
    <p>{pairHint(item, partner, script)}</p>
  </>
}

function Checkpoint({ item, script, partner, audio }: {
  item: Kana; script: Script; partner: Kana; audio: KanaAudio
}) {
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState('')
  const [reverse, setReverse] = useState(() => Math.random() < .5)
  const [target, setTarget] = useState(item)
  const lesson = lessons[item.hira]
  const options = step ? [target[script], (target === item ? partner : item)[script]] : [lesson.right, lesson.wrong]
  const right = options[0]
  const correct = picked === right
  const next = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  function move() {
    setStep(1 - step)
    setReverse(Math.random() < .5)
    setPicked('')
    if (!step) {
      const chosen = Math.random() < .5 ? item : partner
      setTarget(chosen)
      void audio.playWord(chosen)
    } else audio.stop()
    heading.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (picked) next.current?.focus({ preventScroll: true })
  }, [picked])

  return <div className="kana-check">
    <h3 ref={heading} tabIndex={-1}><small>{step + 1} / 2</small>
      {step ? '选出空缺处对应的' + (script === 'hira' ? '平假名' : '片假名') : lesson.question}
    </h3>
    {step === 1 && <button className="kana-check-word" onClick={() => audio.playWord(target)}>
      <Volume2 size={17} /><b lang="ja">{picked ? target.word : maskedWord(target)}</b>{target.meaning}
    </button>}
    <div className="kana-check-choices">
      {(reverse ? options.reverse() : options).map(value => <button key={value} disabled={!!picked}
        data-mark={picked && (value === right ? 'right' : value === picked ? 'wrong' : undefined)}
        onClick={() => setPicked(value)}>
        {picked && value === right ? <Check size={16} /> : picked === value ? <X size={16} /> : null}
        {value}
      </button>)}
    </div>
    {picked ? <>
      <p role="status"><strong>{correct ? '答对了' : '正确答案是「' + right + '」'}</strong>
        {step ? target.word + '（' + wordReading(target) + '）。' + pairHint(target, target === item ? partner : item, script) : lesson.reason}
      </p>
      <button className="kana-primary" onClick={move} ref={next}>
        {step ? <><RotateCcw size={15} />再练一次</> : <>听词辨字<ArrowRight size={15} /></>}
      </button>
    </> : <p className="kana-check-note">这两题帮你核对理解，不改变掌握进度。</p>}
  </div>
}

function Extra({ item, cache }: { item: Kana; cache: LessonCache }) {
  const [saved, setSaved] = useState<SavedLesson>()
  const [loading, setLoading] = useState(() => cache.has(item))
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    const request = attempt ? supplement(cache, item) : restore(cache, item)
    request.then(result => {
      if (active) setSaved(result)
    }, reason => {
      if (!active) return
      setError(reason instanceof Error && reason.message === 'unconfigured'
        ? '尚未配置在线 Agent，内置讲解仍可使用。'
        : reason instanceof Error && reason.message === 'invalid'
          ? '补充讲解未通过核对，已保留内置讲解。' : '在线补充暂时不可用，可以继续使用内置讲解。')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt, item, cache])

  const lesson = saved?.lesson
  return <div className="kana-extra" aria-live="polite">
    {saved && lesson ? <>
      <h3><Globe size={15} />Agent 补充讲解<small>{saved.persistent ? '已缓存' : '仅本页可用'}</small></h3>
      <div className="kana-extra-word">
        <b lang="ja">{[...lesson.word].map((c, i) => <span key={i}>
          {i > 0 && '・'}{c === item.hira ? <em>{c}</em> : c}
        </span>)}</b>
        {lesson.meaning}<small>{lesson.word.length} 拍</small>
      </div>
      <p><strong>发音自查</strong>{lesson.sound}</p>
      <p><strong>记忆练习</strong>{lesson.memory}</p>
    </> : <>
      {error && <p className="kana-notice">{error}</p>}
      <button onClick={() => {
        setLoading(true)
        setError('')
        setAttempt(attempt + 1)
      }} disabled={loading}>
        <Globe size={15} />{loading ? '正在获取补充讲解…' : error ? '重试在线讲解' : '在线换个讲法'}
      </button>
    </>}
  </div>
}

export default function KanaLesson({ item, teacher, script, audio, mistake, quiz }: {
  item: Kana; teacher: KanaTeacher; script: Script; audio: KanaAudio; mistake?: Kana; quiz?: Mode
}) {
  // 学习卡片切换时保留正在看的栏目。测验每题独立，答题前不会出现讲解。
  const [questionTopic, setQuestionTopic] = useState<Topic | null>(null)
  const topic = quiz ? questionTopic : teacher.topic
  const change = quiz ? setQuestionTopic : teacher.setTopic
  const panel = useRef<HTMLElement>(null)
  const lesson = lessons[item.hira]
  const pair = contrast(item, script)
  const partner = mistake ?? pair?.partner ?? soundPartner(item)
  function toggle() {
    if (topic) change(null)
    else {
      change(mistake && quiz && !usesAudio(quiz) && quiz !== 'typing' ? '字形辨析' : '发音跟读')
      requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start' }))
    }
  }

  return <section className="kana-lesson" aria-label="假名讲解" ref={panel}>
    <div className="kana-split">
      <h3>{topic ? <><Bot size={18} />{item.hira} ／ {item.kata} <small>{item.romaji}</small></>
        : <><BookOpen size={17} />发音提示</>}</h3>
      <button className="kana-agent" onClick={toggle} aria-expanded={!!topic}>
        {topic ? <>收起讲解<ChevronDown size={16} /></> : <><Bot size={18} />Agent 讲解</>}
      </button>
    </div>
    {topic ? <div className="kana-explanation">
      <div className="kana-topics" role="group" aria-label="Agent 讲解栏目">
        {topics.map(name => <button key={name} aria-pressed={topic === name} onClick={() => change(name)}>{name}</button>)}
      </div>
      {topic === '发音跟读' && <Pronunciation mistake={mistake} item={item} lesson={lesson} audio={audio} />}
      {topic === '字形辨析' && <Characters key={script} item={item} lesson={lesson} script={script} partner={partner} audio={audio} />}
      {topic === '当场检验' && <Checkpoint key={script} item={item} script={script} partner={partner} audio={audio} />}
      {topic !== '当场检验' && <div className="kana-teacher-footer">
        <small>46 音讲解已内置</small>
        <Extra item={item} cache={teacher.cache} />
      </div>}
    </div> : <>
      <p>{item.hint}</p>
      {!quiz && pair && <details className="kana-confusion">
        <summary>易混辨析 <span lang="ja">{item[script]} ／ {pair.partner[script]}</span><ChevronDown size={16} /></summary>
        <ContrastPair item={item} partner={pair.partner} script={script} audio={audio} />
      </details>}
    </>}
  </section>
}
