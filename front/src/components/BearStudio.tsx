import { useEffect, useRef, useState } from 'react'
import { CloudRain, LoaderCircle, Music2, Pause, Play, Sun, Volume2, VolumeX } from 'lucide-react'
import { gestures, type Action } from '../lib/studios/bear/chat'
import { duration, type Motion } from '../lib/studios/bear/motion'
import { defaultMusicLevel, type Channel } from '../lib/studios/bear/sound'
import { startStage, type Act, type Perform, type Weather } from '../lib/studios/bear/stage'
import type { Target } from '../lib/studios/bear/scene'
import StudioScreen from './StudioScreen'
import BearChat from './BearChat'
import './BearStudio.css'

const moves = Object.keys(gestures) as Action[]
const hints: Record<Target, string> = {
  cushion: '把爱心拖到麦麦怀里',
  dance: '点耳朵，跳一支舞', wave: '碰爪爪，和你打招呼', snack: '拖给麦麦，或点一下投喂',
  jump: '戳戳脚掌，弹起来', hug: '点肚子，送你一个抱抱', nod: '点鼻尖，麦麦会点头',
  shy: '轻点害羞，左右揉一揉', pet: '松开手，麦麦会坐好', confused: '碰蝴蝶结，麦麦会歪头',
}
const sayings: Record<Exclude<Motion, 'idle'>, string> = {
  wave: '嗨，你来啦', hug: '抱紧啦～', nod: '我在听呢', dance: '扭一扭～',
  sleep: '呼……呼……', shy: '脸好烫呀', jump: '好耶！', pet: '好舒服呀～',
  snack: '啊呜，真香！', think: '让我想一想…',
  confused: '咦？怎么回事呀？', angry: '哼，气成小面包了！', surprised: '哇！真的吗？',
  sad: '有一点点委屈……', laugh: '哈哈，肚皮都笑颤了！',
}

export default function BearStudio({ title }: { title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<ReturnType<typeof startStage> | null>(null)
  const [desk, setDesk] = useState<boolean | null>(null)
  const [paused, setPaused] = useState(false)
  const [audio, setAudio] = useState({ music: true, effects: true })
  const [level, setLevel] = useState(defaultMusicLevel)
  const [loadingMusic, setLoadingMusic] = useState(true)
  const musicRequest = useRef(0)
  const [error, setError] = useState('')
  const [weather, setWeather] = useState<Weather>('day')
  const [hover, setHover] = useState<Target>()
  const [act, setAct] = useState<Act & { index: number }>({ motion: 'idle', index: 0, step: 0, line: '' })
  const { motion, index } = act
  const saying = act.source ? act.line : motion === 'idle' ? '' : sayings[motion]

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) {
      setError('当前浏览器无法绘制画布')
      return
    }
    const current = startStage(ctx, {
      desk: setDesk, weather: setWeather, hover: setHover,
      motion: next => setAct(prev => ({ ...next, index: prev.index + 1 })),
    })
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    function preference() {
      current.pause(reduce.matches)
      setPaused(reduce.matches)
    }
    preference()
    reduce.addEventListener('change', preference)
    stage.current = current
    void changeAudio('music', true, defaultMusicLevel)
    void changeAudio('effects', true, defaultMusicLevel)
    return () => {
      reduce.removeEventListener('change', preference)
      current.stop()
      stage.current = null
    }
  }, [])

  const perform: Perform = (name, source, solo) => stage.current?.play(name, source, solo)
  function shuffle() {
    const choices = moves.filter(action => action !== motion)
    perform(choices[Math.floor(Math.random() * choices.length)])
  }
  async function changeAudio(channel: Channel, on: boolean, volume: number) {
    const currentStage = stage.current
    if (!currentStage) return
    const music = channel === 'music'
    const request = music ? ++musicRequest.current : 0
    if (music) setLoadingMusic(on)
    setAudio(current => ({ ...current, [channel]: on }))
    setError('')
    try {
      await currentStage.audio(channel, on, volume)
    } catch {
      if (stage.current !== currentStage) return
      setAudio(current => ({ ...current, [channel]: false }))
      setError(music ? '背景音乐加载失败，点击音符重试' : '麦麦的声音暂时无法播放，点击喇叭重试')
    } finally {
      if (music && request === musicRequest.current) setLoadingMusic(false)
    }
  }
  const toggle = paused ? '播放' : '暂停'
  return (
    <div className="studio bear">
      <StudioScreen
        title={title} hint={hover ? hints[hover] : '点耳朵、鼻尖或脚掌试试'}
        action={<>
          <div className="bear-weather" role="group" aria-label="窗外天气">
            <button aria-pressed={weather === 'day' || weather === 'error'} onClick={() => stage.current?.weather(false)}>
              <Sun />晴日
            </button>
            <button aria-label="雨夜" aria-pressed={weather === 'rain'} aria-busy={weather === 'loading'}
              disabled={!desk || weather === 'loading'} onClick={() => stage.current?.weather(true)}>
              <CloudRain />{weather === 'loading' ? '加载中' : '雨夜'}
            </button>
          </div>
          <div className="bear-music">
            <button className="bear-audio" aria-label="背景音乐 · 窗边小调" aria-pressed={audio.music}
              aria-busy={loadingMusic} title={audio.music ? '关闭《窗边小调》' : '播放《窗边小调》'}
              onClick={() => changeAudio('music', !audio.music, level)}>
              {loadingMusic ? <LoaderCircle /> : <Music2 />}
              <span>音乐</span>
            </button>
            {audio.music && <input type="range" aria-label="背景音乐音量" aria-valuetext={level + '%'}
              min={0} max={100} step={1} value={level} disabled={loadingMusic} title={'音乐音量 ' + level + '%'}
              onChange={event => {
                const next = event.target.valueAsNumber
                setLevel(next)
                stage.current?.volume(next)
              }} />}
          </div>
          <button className="bear-audio" aria-label="互动音效和雨声" aria-pressed={audio.effects}
            title={audio.effects ? '关闭麦麦的语气音和雨声' : '开启麦麦的语气音和雨声'} onClick={() => changeAudio('effects', !audio.effects, level)}>
            {audio.effects ? <Volume2 /> : <VolumeX />}
          </button>
          <button aria-label={toggle} title={toggle + '动作和音效'} onClick={() => {
            stage.current?.pause(!paused)
            setPaused(!paused)
          }}>
            {paused ? <Play /> : <Pause />}
          </button>
        </>}
        shuffle={shuffle} shuffleLabel="随机动作" error={error}
      >
        <canvas
          ref={canvas} width={2000} height={1200} tabIndex={0} role="button"
          aria-label="摸摸麦麦，按回车或空格键互动，方向键切换动作"
          onPointerDown={event => {
            if (event.isPrimary && event.button === 0) stage.current?.down(event.pointerId, event.clientX, event.clientY)
          }}
          onPointerMove={event => {
            if (event.isPrimary) stage.current?.move(event.pointerId, event.clientX, event.clientY)
          }}
          onPointerUp={event => stage.current?.up(event.pointerId, event.clientX, event.clientY)}
          onPointerCancel={event => stage.current?.cancel(event.pointerId)}
          onLostPointerCapture={event => stage.current?.cancel(event.pointerId)}
          onPointerLeave={() => stage.current?.leave()}
          onClick={event => { if (event.detail === 0) perform('shy') }}
          onKeyDown={event => {
            const key = event.key
            if (key === ' ' || key === 'Enter') {
              event.preventDefault()
              if (!event.repeat) perform('shy')
            } else if (key.startsWith('Arrow')) {
              event.preventDefault()
              const step = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1
              const position = moves.findIndex(item => item === motion)
              const start = position === -1 && step === -1 ? 0 : position
              perform(moves[(start + step + moves.length) % moves.length])
            }
          }}
        />
        {saying && <span key={index} className="bear-saying" aria-hidden="true"
          style={{ animationDuration: duration[motion] + 's', animationName: paused ? 'none' : undefined }}>{saying}</span>}
        {weather === 'error' && <div className="bear-retry" role="alert">
          雨夜背景加载失败
          <button onClick={() => stage.current?.weather(true)}>重试</button>
        </div>}
        {desk === false && <div className="bear-retry" role="alert">
          桌面背景加载失败
          <button onClick={() => { setDesk(null); stage.current?.load() }}>重试</button>
        </div>}
      </StudioScreen>
      <BearChat perform={perform} act={act} night={weather === 'rain'} />
    </div>
  )
}
