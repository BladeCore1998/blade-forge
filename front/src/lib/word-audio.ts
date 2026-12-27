import { useEffect, useRef, useState } from 'react'
import { loadMaterial } from './materials'
import type { Word } from './word-bank'

const tracks = { terms: 0, slow: 2, examples: 4 }
export type Track = keyof typeof tracks
type Reading = 'sentence' | 'slow-sentence' | 'clauses'
type Clip = { file: string; start: number; duration: number }
const rate = 22050

// 扩展包交错收录全部目标和难度。只读取静态音轨，地址不含单词或作答内容。
async function locate(term: string, track: Track) {
  const i = tracks[track]
  const cues = await loadMaterial('word-audio')
  if (Object.hasOwn(cues, term)) {
    const row = cues[term as keyof typeof cues]
    return { file: track + '-v1', start: row[i], duration: row[i + 1] }
  }
  const extra = await loadMaterial('word-audio-packs')
  const [pack, ...row] = extra[term]
  return { file: 'packs/' + pack + '-' + track, start: row[i], duration: row[i + 1] }
}

async function loadTrack(player: AudioContext, file: string, signal: AbortSignal) {
  const loading = new AbortController()
  const abort = () => loading.abort()
  signal.addEventListener('abort', abort)
  const timer = window.setTimeout(abort, 60000)
  try {
    const response = await fetch('/vocabulary/' + file + '.mp3', { signal: loading.signal })
    if (!response.ok) throw new Error('音频暂不可用')
    return await player.decodeAudioData(await response.arrayBuffer())
  } finally {
    window.clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}

export function useWordAudio() {
  const player = useRef<AudioContext | null>(null)
  const cache = useRef(new Map<string, Promise<AudioBuffer>>())
  const active = useRef<AudioBufferSourceNode | null>(null)
  const request = useRef(0)
  const controller = useRef(new AbortController())
  const [playing, setPlaying] = useState<Track | Reading>()
  const [error, setError] = useState('')

  function stop() {
    request.current++
    active.current?.stop()
    active.current = null
    setPlaying(undefined)
    setError('')
  }

  useEffect(() => {
    const loading = new AbortController()
    controller.current = loading
    return () => {
      request.current++
      loading.abort()
      cache.current.clear()
      active.current?.stop()
      void player.current?.close()
      player.current = null
    }
  }, [])

  async function playClip(track: Track | Reading, clip: () => Clip | Promise<Clip>) {
    stop()
    const id = request.current
    setPlaying(track)
    try {
      const audio = player.current ??= new AudioContext({ sampleRate: rate })
      await audio.resume()
      if (id !== request.current) return
      const { file, start, duration } = await clip()
      if (id !== request.current) return
      // 最多保留最近用过的三条解码音轨，长期刷词不会累计整个语音库。
      const recent = cache.current
      const pending = recent.get(file) ?? loadTrack(audio, file, controller.current.signal)
      recent.delete(file)
      recent.set(file, pending)
      if (recent.size > 3) recent.delete(recent.keys().next().value!)
      let buffer: AudioBuffer
      try {
        buffer = await pending
        if (start + duration > buffer.duration * rate) throw new Error('音频不完整')
      } catch (error) {
        if (recent.get(file) === pending) recent.delete(file)
        throw error
      }
      if (id !== request.current) return
      const source = audio.createBufferSource()
      active.current = source
      source.buffer = buffer
      source.connect(audio.destination)
      source.onended = () => {
        if (id === request.current) {
          active.current = null
          setPlaying(undefined)
        }
      }
      source.start(0, start / rate, duration / rate)
    } catch {
      if (id === request.current) {
        setPlaying(undefined)
        setError('朗读暂不可用，请重试。')
      }
    }
  }

  function play(word: Word, track: Track = 'terms') {
    return playClip(track, () => locate(word.term, track))
  }

  function read(id: number, track: Reading, part = 0) {
    return playClip(track, async () => {
      const sentenceCues = await loadMaterial('word-sentence-cues')
      const index = track === 'sentence' ? 0 : track === 'slow-sentence' ? 1 : 2 + part
      const [start, duration] = sentenceCues[id][index]
      return { file: track + '-v1', start, duration }
    })
  }

  return { play, read, stop, playing, error }
}

export type WordAudio = ReturnType<typeof useWordAudio>
