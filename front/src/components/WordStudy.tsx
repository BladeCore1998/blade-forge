import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff, RotateCcw, Volume2 } from 'lucide-react'
import type { Goal, Word } from '../lib/word-bank'
import { modes, reviewWords, skillNames, weakSkill, type Memory, type Mode } from '../lib/vocabulary'
import WordReport from './WordReport'
import type { WordAudio } from '../lib/word-audio'
import ToolIconButton from './ToolIconButton'
import WordPicture from './WordPicture'

export function Pronunciation({ word, audio }: { word: Word; audio: WordAudio }) {
  return <div className="word-sound">
    <span lang="en">/{word.ipa}/</span>
    <ToolIconButton label={'朗读 ' + word.term} aria-pressed={audio.playing === 'terms'}
      onClick={() => audio.play(word)}><Volume2 size={18} /></ToolIconButton>
    <button className="word-text" aria-pressed={audio.playing === 'slow'} onClick={() => audio.play(word, 'slow')}>慢读</button>
    {audio.error && <small role="alert">{audio.error}</small>}
  </div>
}

export function Example({ word, audio }: { word: Word; audio: WordAudio }) {
  const start = word.example.toLowerCase().indexOf(word.term)
  const end = start + word.term.length
  return <div className="word-example">
    <p lang="en">{word.example.slice(0, start)}<strong>{word.example.slice(start, end)}</strong>{word.example.slice(end)}
      <ToolIconButton label="朗读例句" aria-pressed={audio.playing === 'examples'} onClick={() => audio.play(word, 'examples')}>
        <Volume2 size={16} />
      </ToolIconButton>
    </p>
    <p>{word.translation}</p>
  </div>
}

type StudyProps = {
  goal: Goal
  words: Word[]
  audio: WordAudio
  memory: Memory
  index: number
  rated: Set<Word>
  select: (index: number) => void
  mark: (review: boolean) => void
  mode: Mode
  setMode: (mode: Mode) => void
  start: () => void
  practice: (words: Word[], mode: Mode) => void
  openLibrary: (review: boolean) => void
}

export default function WordStudy({ goal, words, audio, memory, index, rated, select, mark, mode, setMode, start, practice, openLibrary }: StudyProps) {
  const word = words[index]
  const [hide, setHide] = useState(false)
  const [notes, setNotes] = useState(false)
  const [revealed, setRevealed] = useState<Word>()
  const face = useRef<HTMLDivElement>(null)
  const concealed = hide && revealed !== word
  const reviewCount = reviewWords(memory).length
  const passed = [...memory.values()].filter(item => item.mark === 'passed').length
  const weak = weakSkill(memory, word)
  const otherSkills = words.map(item => weakSkill(memory, item)).filter(skill => skill && skill !== mode)

  function move(to: number) {
    if (to < 0 || to >= words.length) return
    setRevealed(undefined)
    select(to)
    requestAnimationFrame(() => face.current?.scrollIntoView({ block: 'nearest' }))
  }

  return <section className="word-study" aria-label="单词学习"
    onKeyDown={event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.target instanceof HTMLSelectElement) return
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        move(index + (event.key === 'ArrowRight' ? 1 : -1))
      }
    }}>
    <div className="word-sheet">
      <header className="word-bar">
        <div className="word-counter">
          <ToolIconButton label="上一个单词" onClick={() => move(index - 1)} disabled={index === 0}><ChevronLeft size={19} /></ToolIconButton>
          <span><b>{String(index + 1).padStart(2, '0')}</b> / {String(words.length).padStart(2, '0')}</span>
          <ToolIconButton label="下一个单词" onClick={() => move(index + 1)} disabled={index === words.length - 1}><ChevronRight size={19} /></ToolIconButton>
        </div>
        <button className="word-text" aria-pressed={hide} onClick={() => { setHide(!hide); setRevealed(undefined) }}>
          {hide ? <EyeOff size={16} /> : <Eye size={16} />}遮住释义
        </button>
      </header>
      <div className="word-track" aria-hidden="true">
        {words.map((item, i) => <span key={item.term} data-current={i === index} data-mark={rated.has(item) && memory.get(item)?.mark} />)}
      </div>
      <div className="word-face" ref={face} data-goal={goal} aria-live="polite" aria-atomic="true">
        {concealed && <div className="word-art" />}
        <div className="word-content">
          <div className="word-info">
            {weak && <span className="word-focus">{memory.get(word)?.mark === 'corrected' ? '隔组复测' : '重点复习'} · {skillNames[weak]}</span>}
            <h2 lang="en" style={{ fontSize: 'clamp(19px, ' + 155 / Math.max(10, word.term.length) + 'cqw, 76px)' }}>{word.term}</h2>
            <Pronunciation audio={audio} word={word} />
            {concealed
              ? <button className="word-reveal" onClick={() => setRevealed(word)}><Eye size={17} />查看释义与例句</button>
              : <div className="word-meaning"><i>{word.pos}</i>{word.meaning}
                <button className="word-text" aria-expanded={notes} onClick={() => setNotes(!notes)}>
                  用法提示<ChevronDown size={14} />
                </button>
              </div>}
          </div>
          {!concealed && <>
            <WordPicture word={word} />
            <Example audio={audio} word={word} />
          </>}
        </div>
      </div>
      {notes && !concealed && <div className="word-note" aria-live="polite">{word.note}</div>}
      <div className="word-actions">
        <button onClick={() => { setRevealed(undefined); mark(true) }}><RotateCcw size={17} />需复习</button>
        <button className="word-primary" onClick={() => { setRevealed(undefined); mark(false) }}><Check size={18} />记住了</button>
      </div>
    </div>
    <div className="word-list">
      <header><h3>本组单词 <small>已看 {rated.size}/{words.length}</small></h3>
        <div className="word-start">
          <select aria-label="测验题型" value={mode} onChange={event => setMode(event.target.value as Mode)}>
            {Object.entries(modes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button onClick={start}>开始测验<ArrowRight size={16} /></button>
        </div>
      </header>
      {mode === 'mixed' ? <p className="word-mix-hint">按每个词的薄弱项选题，新词轮换词义、填空、拼写和听写。</p> :
        otherSkills.length > 0 && <div className="word-mix-hint">
          本组有 {otherSkills.length} 个词还需练习{[...new Set(otherSkills)].map(skill => skill && skillNames[skill]).join('、')}。
          <button className="word-text" onClick={() => setMode('mixed')}>切换到智能混练<ArrowRight size={14} /></button>
        </div>}
      <div role="group" aria-label="本组单词">
        {words.map((item, i) => {
          const state = memory.get(item)?.mark
          return <button key={item.term} aria-current={i === index ? 'true' : undefined}
            onClick={() => move(i)} data-mark={state}>
            {state === 'review' || state === 'corrected' ? <RotateCcw size={13} aria-label={state === 'review' ? '需复习' : '已订正'} />
              : state ? <Check size={14} aria-label={state === 'passed' ? '已通过' : '已记住'} />
              : <span>{String(i + 1).padStart(2, '0')}</span>}
            {item.term}
          </button>
        })}
      </div>
      <footer>
        <button onClick={() => openLibrary(false)}><BookOpen size={16} />浏览词库</button>
        <span>已通过 <b>{passed}</b></span>
        <button className="word-weak" onClick={() => openLibrary(true)}>待复习 <b>{reviewCount}</b><ChevronRight size={14} /></button>
      </footer>
      <WordReport memory={memory} practice={practice} />
    </div>
  </section>
}
