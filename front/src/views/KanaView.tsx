import { lazy, Suspense, useRef, useState, type KeyboardEvent } from 'react'
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, ClipboardCheck, Database, Eye, EyeOff, Layers, ListMusic, PenLine, Square } from 'lucide-react'
import ToolShell from '../components/ToolShell'
import ToolIconButton from '../components/ToolIconButton'
import KanaLesson, { ExampleWord, SpeakButton, useKanaTeacher } from '../components/KanaLesson'
import KanaQuiz, { quizState } from '../components/KanaQuiz'
import KanaCourse, { type CourseState } from '../components/KanaCourse'
import { groups, kana, rowOf, usesAudio, type Kana, type Progress, type Script } from '../lib/kana'
import { useKanaAudio, type KanaAudio } from '../lib/kana-audio'
import './KanaView.css'
import '../components/KanaCourse.css'

const KanaWriting = lazy(() => import('../components/KanaWriting'))

function AudioCache({ audio }: { audio: KanaAudio }) {
  const { state, wordState } = audio
  const loading = state === 'loading' || wordState === 'loading'
  const failed = state === 'failed' || wordState === 'failed'
  const ready = state === 'cached' && wordState === 'cached'
  const memory = state === 'memory' || wordState === 'memory'
  const label = loading ? '正在加载读音…' : failed ? (state === 'failed' ? '读音加载失败，重试' : '例词加载失败，重试') :
    ready ? '单音与例词已缓存' : memory ? '读音已载入本页' :
    state === 'cached' ? '46 个读音已缓存' : wordState === 'cached' ? '例词已缓存' : '缓存全部读音'
  return <span className="kana-cache" role="status" data-failed={failed}>
    <button onClick={audio.cacheAll} disabled={loading || ready}
      title="缓存 46 个单音的自然读法、慢读和 46 个例词，合计约 688 KB"><Database size={14} />{label}</button>
  </span>
}

function ScriptSwitch({ script, change }: { script: Script; change: (value: Script) => void }) {
  return <div className="kana-switch" role="group" aria-label="假名类型">
    <button aria-pressed={script === 'hira'} onClick={() => change('hira')}>平假名</button>
    <button aria-pressed={script === 'kata'} onClick={() => change('kata')}>片假名</button>
  </div>
}

function StudyCard({ item, audio, write, recall, reveal, toggle }: {
  item: Kana
  audio: KanaAudio
  write: (script: Script) => void
  recall: boolean
  reveal?: () => void
  toggle: () => void
}) {
  return <>
    <div className="kana-scene">
      <div className="kana-pair" aria-live="polite">
        {(['hira','kata'] as const).map(type =>
          <button key={type} onClick={() => write(type)} title={'练写 ' + item[type]} aria-label={'练写 ' + item[type]}>
            <b lang="ja">{item[type]}</b><span>{type === 'hira' ? '平假名' : '片假名'}<PenLine size={12} /></span>
          </button>)}
      </div>
      <button className="kana-recall" aria-pressed={recall} onClick={toggle}>
        {recall ? <><Eye size={15} />退出回想</> : <><EyeOff size={15} />遮住读音</>}
      </button>
      {reveal ? <button className="kana-reveal" onClick={reveal}><Eye size={16} />揭晓读音</button> :
      <div className="kana-sound">
        <strong>{item.romaji}</strong>
        <SpeakButton play={() => audio.play(item)} />
        <button className="kana-slow" aria-label={'慢读 ' + item.hira} data-playing={audio.playing === 'slow'}
          onClick={() => audio.playSlow(item)}>慢读</button>
      </div>}
    </div>
    {reveal ? <p className="kana-think">先试着读出来，再揭晓答案。切换假名时会自动遮住读音。</p>
      : <ExampleWord item={item} play={audio.playWord} />}
  </>
}

type Page = 'learn' | 'write' | 'quiz' | 'course'

export default function KanaView() {
  const [page, setPage] = useState<Page>('learn')
  const [item, setItem] = useState(kana[0])
  const [script, setScript] = useState<Script>('hira')
  const [roman, setRoman] = useState(true)
  const [revealed, setRevealed] = useState(false)
  const [quiz, setQuiz] = useState(() => quizState(item, script))
  const [course, setCourse] = useState<CourseState>({ second: 'listening', round: null })
  const [progress, setProgress] = useState<Progress>({})
  const teacher = useKanaTeacher()
  const audio = useKanaAudio()
  const top = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const chart = useRef<HTMLElement>(null)
  const row = rowOf(item)
  const known = kana.filter(k => progress[k.index] === 'known').length
  const mistakes = kana.filter(k => progress[k.index] === 'review').length
  const mastered = progress[item.index] === 'known'
  const writing = page === 'write'
  const testing = page === 'quiz'
  const hidden = !writing && !roman && !revealed
  const practice = { audio, teacher, progress, update: setProgress }
  const switcher = <ScriptSwitch script={script} change={setScript} />

  function open(next: Page, review?: Kana) {
    audio.stop()
    setRevealed(!!review)
    const current = page === 'quiz' ? quiz.round : page === 'course' ? course.round : null
    const checked = current?.attempts[current.index]
    if (review) setItem(review)
    else if (current && checked && (next === 'learn' || next === 'write')) {
      setItem(checked.answer)
      setScript(current.script)
    }
    const session = next === 'quiz' ? quiz.round : next === 'course' ? course.round : null
    const prompt = session && session.index === session.attempts.length ? session.deck[session.index] : undefined
    if (prompt && usesAudio(prompt.mode)) void audio.playPrompt(prompt)
    setPage(next)
    top.current?.scrollIntoView({ block: 'nearest' })
  }

  function quickQuiz(scope: 'mistakes' | 'row') {
    setQuiz(quizState(item, script, scope))
    audio.stop()
    setPage('quiz')
    top.current?.scrollIntoView({ block: 'nearest' })
  }

  function toggle() {
    audio.stop()
    setRevealed(false)
    setRoman(!roman)
  }

  function reveal() {
    setRevealed(true)
    void audio.play(item)
  }

  function select(next: Kana) {
    setItem(next)
    setRevealed(false)
    if (roman || writing) void audio.play(next)
    else audio.stop()
  }

  function step(delta: number) {
    select(kana[(item.index + delta + kana.length) % kana.length])
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, entry: Kana) {
    const directions = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']
    if (!directions.includes(event.key)) return
    event.preventDefault()
    const target = event.currentTarget
    const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown'
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
    // 跳过や行和わ行的空格，最后一行的拨音独占整行。
    let next = kana[entry.index + delta]
    while (vertical && next && next.column && entry.column && next.column !== entry.column) {
      next = kana[next.index + delta]
    }
    if (next) {
      target.parentElement?.querySelector<HTMLButtonElement>('[data-index="' + next.index + '"]')?.focus()
      select(next)
    }
  }

  return <ToolShell unit="kana">
    <div className="kana-workspace">
      <div className="kana-bar" ref={top}>
        <div className="kana-pages" role="group" aria-label="学习模式">
          <button aria-pressed={page === 'learn'} onClick={() => open('learn')}><BookOpen size={17} />假名学习</button>
          <button aria-pressed={page === 'course'} onClick={() => page !== 'course' && open('course')}
            data-paused={!!course.round?.deck[course.round.index]}><Layers size={17} />分行速记</button>
          <button aria-pressed={writing} onClick={() => open('write')}><PenLine size={17} />笔顺练习</button>
          <button aria-pressed={testing} data-paused={!!quiz.round?.deck[quiz.round.index]} onClick={() => !testing && open('quiz')}><ClipboardCheck size={17} />随堂测验</button>
        </div>
        <div className="kana-progress">
          已掌握 <b>{known} / {kana.length}</b>
          <progress aria-label="掌握进度" max={kana.length} value={known} />
          {!testing && mistakes > 0 && <button onClick={() => quickQuiz('mistakes')}>错题 {mistakes}</button>}
        </div>
        <AudioCache audio={audio} />
      </div>
      {page === 'course' ? <KanaCourse {...practice} item={item} select={setItem} script={script} switcher={switcher}
        state={course} change={setCourse} />
        : testing ? <KanaQuiz {...practice} item={item} script={script} switcher={switcher}
          state={quiz} change={setQuiz} review={entry => open('learn', entry)} />
        : <div className="kana-study">
        <section className="kana-panel kana-chart" ref={chart} aria-label="五十音图">
          <div className="kana-split">
            <h2>五十音图</h2>
            {switcher}
            <ToolIconButton label={roman ? '隐藏罗马字' : '显示罗马字'} onClick={toggle}>
              {roman ? <Eye size={18} /> : <EyeOff size={18} />}
            </ToolIconButton>
          </div>
          <div className="kana-grid">
            {kana.map(entry => <button key={entry.index} data-index={entry.index} data-status={progress[entry.index]}
              style={{ gridColumn: entry.column || '1 / -1' }}
              aria-pressed={entry === item} tabIndex={entry === item ? 0 : -1}
              onKeyDown={event => move(event, entry)}
              onClick={() => {
                if (entry === item && hidden) reveal()
                else select(entry)
                if (matchMedia('(max-width: 820px)').matches) card.current?.scrollIntoView({ block: 'start' })
              }}>
              <span lang="ja">{entry[script]}</span>
              {roman && <small>{entry.romaji}</small>}
              {entry.hira === 'ん' && <small>拨音</small>}
              {progress[entry.index] === 'known' && <Check size={12} aria-label="已掌握" />}
              {progress[entry.index] === 'review' && <i aria-label="需复习" />}
            </button>)}
          </div>
          <p className="kana-legend">同一音连对两次自动标为掌握，答错后列入复习。</p>
        </section>
        <section className="kana-detail" ref={card} aria-label={writing ? '笔顺与描摹' : '学习卡片'}>
          <div className="kana-panel kana-card">
            <div className="kana-split">
              <h2>{groups[item.group]}<small>{row.indexOf(item) + 1} / {row.length}</small></h2>
              <button className="kana-jump" onClick={() => chart.current?.scrollIntoView()}>音图</button>
              {writing ? <>
                <SpeakButton play={() => audio.play(item)} />
                <div className="kana-switch" role="group" aria-label="选择练写字形">
                  {(['hira','kata'] as const).map(type =>
                    <button key={type} lang="ja" aria-pressed={script === type} onClick={() => setScript(type)}>{item[type]}</button>)}
                </div>
              </> : <>
                <div className="kana-repeat">
                  <button onClick={() => audio.playing === 'row' ? audio.stop() : audio.play(item, setItem)}>
                    {audio.playing === 'row' ? <><Square size={15} />停止跟读</> : <><ListMusic size={17} />整行跟读</>}
                  </button>
                  <select aria-label="每音跟读次数" title="第 2 遍慢读，第 3 遍回到自然读法" value={audio.repeats} disabled={audio.playing === 'row'}
                    onChange={event => audio.setRepeats(Number(event.target.value))}>
                    {[1, 2, 3].map(n => <option key={n} value={n}>{n} 次</option>)}
                  </select>
                </div>
                <button onClick={() => quickQuiz('row')}><ClipboardCheck size={16} />本行测验</button>
              </>}
            </div>
            {writing
              ? <Suspense fallback={<p role="status">正在准备字帖…</p>}>
                <KanaWriting key={item[script]} letter={item[script]} />
              </Suspense>
              : <StudyCard item={item} audio={audio} recall={!roman} reveal={hidden ? reveal : undefined} toggle={toggle}
                  write={type => { setScript(type); open('write') }} />}
            <div className="kana-step">
              <button onClick={() => step(-1)}><ChevronLeft size={17} />上一音</button>
              <button aria-pressed={mastered} onClick={() => setProgress({ ...progress, [item.index]: mastered ? undefined : 'known' })}>
                <CircleCheck size={17} />{mastered ? '已掌握' : '标为掌握'}
              </button>
              <button className="kana-primary" onClick={() => step(1)}>下一音<ChevronRight size={17} /></button>
            </div>
          </div>
          {!hidden && <KanaLesson key={item.index} item={item} script={script} audio={audio} teacher={teacher} />}
        </section>
      </div>}
      <a className="kana-credits" href="/kana/credits.txt" target="_blank" rel="noreferrer">
        合成读音 · VOICEVOX Nemo　笔顺 · KanjiVG
      </a>
    </div>
  </ToolShell>
}
