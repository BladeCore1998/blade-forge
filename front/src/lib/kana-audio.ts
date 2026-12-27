import { useEffect, useRef, useState } from 'react'
import { kana, rowOf, type Kana, type Mode } from './kana'

type Status = 'idle' | 'loading' | 'cached' | 'memory' | 'failed'
type Reading = 'single' | 'slow' | 'word'
type Track = Reading | 'row'

const audioVersion = 3

// 单音轨前半是自然读法，后半是单独合成的慢读。例词轨按整词切分。
function useRecording(name: 'basic' | 'words', seconds: number) {
  const url = `/kana/${name}-v${audioVersion}.mp3`
  const duration = kana.length * seconds * (name === 'basic' ? 2 : 1)
  const [state, setState] = useState<Status>('idle')
  const pending = useRef<Promise<AudioBuffer> | null>(null)

  useEffect(() => {
    let active = true
    async function inspect() {
      try {
        const cache = await window.caches.open('blade-forge-kana')
        const hit = await cache.match(url)
        if (active && hit?.ok) setState(previous => previous === 'idle' ? 'cached' : previous)
      } catch {
        // 没有持久存储权限时，仍可通过播放按需载入。
      }
    }
    void inspect()
    return () => { active = false }
  }, [url])

  async function read(context: AudioContext) {
    async function decode(response: Response) {
      if (!response.ok) throw new Error('读音文件不可用')
      const buffer = await context.decodeAudioData(await response.arrayBuffer())
      if (Math.abs(buffer.duration - duration) > .1) throw new Error('读音长度不符')
      return buffer
    }

    let cache: Cache | undefined
    try {
      cache = await window.caches.open('blade-forge-kana')
      const response = await cache.match(url)
      if (response) {
        const buffer = await decode(response)
        setState('cached')
        return buffer
      }
    } catch {
      // 禁用持久化或副本损坏时，从本站重新读取。
    }
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
    const copy = cache && response.clone()
    const buffer = await decode(response)
    if (cache && copy) {
      try {
        await cache.put(url, copy)
        setState('cached')
        // 新音轨可用后才清理对应的旧副本，保留另一条音轨和 Agent 讲解。
        for (let version = 1; version < audioVersion; version++) {
          void cache.delete(`/kana/${name}-v${version}.mp3`).catch(() => {})
        }
        return buffer
      } catch {
        // 空间不足时仍可复用已解码的音频。
      }
    }
    setState('memory')
    return buffer
  }

  function load(player: AudioContext) {
    if (!pending.current) {
      setState('loading')
      pending.current = read(player).catch(error => {
        pending.current = null
        setState('failed')
        throw error
      })
    }
    return pending.current
  }

  return { load, state, seconds }
}

export function useKanaAudio() {
  const context = useRef<AudioContext | null>(null)
  const basic = useRecording('basic', 1)
  const words = useRecording('words', 1.5)
  const source = useRef<{ clip: AudioBufferSourceNode; gain: GainNode } | null>(null)
  const version = useRef(0)
  const [playing, setPlaying] = useState<Track>()
  const [blocked, setBlocked] = useState(false)
  const [repeats, setRepeats] = useState(1)

  function stop() {
    version.current++
    if (source.current) {
      // 快速切换时给上一段留 16 毫秒收音，避免在波形中间硬切。
      const { clip, gain } = source.current
      const now = clip.context.currentTime
      gain.gain.setValueAtTime(1, now)
      gain.gain.linearRampToValueAtTime(0, now + .016)
      clip.stop(now + .016)
    }
    source.current = null
    setPlaying(undefined)
  }

  useEffect(() => () => {
    version.current++
    source.current?.clip.stop()
    void context.current?.close()
  }, [])

  async function unlock() {
    try {
      const player = context.current ??= new AudioContext()
      await player.resume()
      setBlocked(false)
      return player
    } catch {
      setBlocked(true)
    }
  }

  async function cacheAll() {
    const player = await unlock()
    if (player) await Promise.allSettled([basic.load(player), words.load(player)])
  }

  async function play(item: Kana, follow?: (current: Kana) => void, reading: Reading = 'single') {
    stop()
    const request = version.current
    setPlaying(follow ? 'row' : reading)
    const player = await unlock()
    if (request !== version.current) return
    if (!player) return stop()
    const recording = reading === 'word' ? words : basic
    try {
      const buffer = await recording.load(player)
      // 三遍依次为自然、慢读、自然，听辨题始终使用自然读法。
      const queue = follow ? rowOf(item).flatMap(k =>
        Array.from({ length: repeats }, (_, i) => ({ current: k, slow: i === 1 })))
        : [{ current: item, slow: reading === 'slow' }]
      function next() {
        if (request !== version.current || !player) return
        const entry = queue.shift()
        if (!entry) {
          source.current = null
          setPlaying(undefined)
          return
        }
        const { current, slow } = entry
        follow?.(current)
        const clip = player.createBufferSource()
        const gain = player.createGain()
        source.current = { clip, gain }
        clip.buffer = buffer
        clip.connect(gain)
        gain.connect(player.destination)
        clip.onended = () => {
          gain.disconnect()
          next()
        }
        const index = current.index + (slow ? kana.length : 0)
        // 只缩短自然跟读的尾部留白，不改变语速和音高。
        clip.start(0, index * recording.seconds, follow && !slow ? .85 : recording.seconds)
      }
      next()
    } catch {
      if (request === version.current) stop()
    }
  }

  return {
    play, stop, playing, repeats, setRepeats, cacheAll,
    playSlow: (item: Kana) => play(item, undefined, 'slow'),
    playWord: (item: Kana) => play(item, undefined, 'word'),
    playPrompt: ({ answer, mode }: { answer: Kana; mode: Mode }) => play(answer, undefined, mode === 'word' ? 'word' : 'single'),
    state: blocked ? 'failed' as const : basic.state, wordState: blocked ? 'failed' as const : words.state,
  }
}

export type KanaAudio = ReturnType<typeof useKanaAudio>
