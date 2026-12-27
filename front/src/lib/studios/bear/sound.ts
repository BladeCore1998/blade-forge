import { randomSource, tau } from '../paint'
import type { Action } from './chat'
import { bites, type Motion } from './motion'

export type Channel = 'music' | 'effects'
export const defaultMusicLevel = 40

// maimai.mp3 每格是一声独立的语气音，首尾留白。时间对应动作的进度，音量以轻哼为基准。
export const voiceSlot = 1.2
export const reactions: Record<Action, { at: number; slots: number[]; level: number }> = {
  confused:  { at: .12, slots: [0, 14], level: .6 }, // 第二声跟着歪头上扬
  angry:     { at: .17, slots: [1, 16], level: .65 }, // 抱臂时轻哼
  surprised: { at: .04, slots: [2], level: .48 },
  sad:       { at: .2,  slots: [3, 15], level: .49 },
  laugh:     { at: .12, slots: [4], level: .64 },
  wave:      { at: .12, slots: [5], level: .57 },
  hug:       { at: .33, slots: [6], level: .58 },
  dance:     { at: .12, slots: [7], level: .53 },
  snack:     { at: bites[0] + .035, slots: [8], level: .55 },
  sleep:     { at: .18, slots: [9], level: .44 },
  nod:       { at: .13, slots: [10], level: .62 },
  shy:       { at: .33, slots: [11], level: .57 },
  jump:      { at: .11, slots: [12], level: .5 },
  pet:       { at: .05, slots: [13], level: .57 },
}

// 只有雨夜环境声使用合成备份。动作音素材缺失时保持安静。
export function rainSample(rate: number) {
  const rand = randomSource(151)
  const data = new Float32Array(11 * rate)
  let low = 0, mid = 0
  for (let i = 0; i < data.length; i++) {
    const n = rand() * 2 - 1
    low += (n - low) * (370 / rate)
    mid += (n - mid) * (4900 / rate)
    data[i] = (.17 * low + .081 * mid + .009 * n) * (.9 + .1 * Math.sin(i * tau / data.length))
  }
  for (let i = 0; i < 480; i++) {
    const start = Math.floor(rand() * data.length)
    const pitch = 450 + rand() * 1450
    const level = .043 * rand() ** 3
    for (let j = 0; j < rate * .034 && start + j < data.length; j++) {
      const t = j / rate
      const drop = Math.sin(t * tau * pitch) + (rand() - .5) * 2
      data[start + j] += level * drop * Math.exp(-t * 270)
    }
  }
  for (let i = 0; i < data.length; i++) {
    data[i] *= Math.min(1, i / 80, (data.length - i - 1) / 80)
  }
  return data
}

export function createSound(ctx: AudioContext) {
  const requests = new Map<Channel, AbortController>()
  const effects = ctx.createGain(), music = ctx.createGain(), duck = ctx.createGain()
  effects.connect(ctx.destination)
  music.connect(duck).connect(ctx.destination)
  let track: AudioBufferSourceNode | undefined
  let rain: AudioBufferSourceNode | undefined
  let showers: Promise<AudioBuffer> | undefined
  let voices: AudioBuffer | undefined
  let voice: { source: AudioBufferSourceNode; gain: GainNode } | undefined
  const nextSlot = new Map<Action, number>()
  let running = ctx.state === 'running', audible = true, wet = false
  let last = 0

  // 浏览器可能让首次 resume 一直等待手势。素材先解码，交互时再唤醒同一个音频环境。
  function resume() {
    if (running && ctx.state === 'suspended') void ctx.resume().catch(() => {})
  }
  const gestures = ['pointerdown', 'pointerup', 'keydown', 'click']
  for (const event of gestures) document.addEventListener(event, resume, true)

  async function load(name: string, signal: AbortSignal) {
    const response = await fetch('/studios/bear/' + name + '.mp3', { signal })
    if (!response.ok) throw new Error('未能加载声音素材')
    return ctx.decodeAudioData(await response.arrayBuffer())
  }

  function rainFallback() {
    const data = rainSample(ctx.sampleRate)
    const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
    buffer.getChannelData(0).set(data)
    return buffer
  }

  function loop(buffer: AudioBuffer, output: GainNode) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(output)
    source.start()
    return source
  }

  const ambience = ctx.createGain()
  ambience.gain.value = 0
  ambience.connect(effects)
  async function weather() {
    const signal = requests.get('effects')?.signal
    if (!wet || !signal) {
      ambience.gain.setTargetAtTime(0, ctx.currentTime, .14)
      rain?.stop(ctx.currentTime + .9)
      rain = undefined
      return
    }
    showers ??= load('showers', signal)
    const buffer = await showers.catch(() => undefined)
    if (!wet || signal.aborted || rain) return
    rain = loop(buffer ?? rainFallback(), ambience)
    ambience.gain.setTargetAtTime(buffer ? .29 : .65, ctx.currentTime, .34)
  }

  // 快速切换动作时，先让上一声淡出。暂停或关声音后也不续播残留的半声。
  function hush() {
    if (!voice) return
    const now = ctx.currentTime
    voice.gain.gain.setTargetAtTime(0, now, .008)
    voice.source.stop(now + .05)
    voice = undefined
    duck.gain.cancelScheduledValues(now)
    duck.gain.setTargetAtTime(1, now, .1)
  }

  function react(action: Action) {
    if (!voices) return
    const { slots, level } = reactions[action]
    const index = nextSlot.get(action) ?? 0
    nextSlot.set(action, (index + 1) % slots.length)
    const now = ctx.currentTime
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = voices
    gain.gain.value = level
    source.connect(gain).connect(effects)
    voice = { source, gain }
    source.onended = () => {
      if (voice?.source === source) voice = undefined
    }
    source.start(now, slots[index] * voiceSlot, voiceSlot)
    if (track) {
      duck.gain.cancelScheduledValues(now)
      duck.gain.setTargetAtTime(.8, now, .04)
      duck.gain.setTargetAtTime(1, now + .48, .18)
    }
  }

  function disable(channel: Channel) {
    requests.get(channel)?.abort()
    requests.delete(channel)
    if (channel === 'music') {
      music.gain.setTargetAtTime(0, ctx.currentTime, .027)
      track?.stop(ctx.currentTime + .16)
      track = undefined
    } else {
      hush()
      effects.gain.setTargetAtTime(0, ctx.currentTime, .012)
      showers = voices = undefined
      void weather()
    }
  }

  function volume(level: number) {
    music.gain.setTargetAtTime(level / 100, ctx.currentTime, .04)
  }

  return {
    volume, disable,
    get empty() { return requests.size === 0 },
    async enable(channel: Channel, level: number) {
      const request = new AbortController()
      requests.set(channel, request)
      const { signal } = request
      try {
        if (channel === 'music') {
          const buffer = await load('windowsill', signal)
          if (signal.aborted) return
          music.gain.value = 0
          track = loop(buffer, music)
          volume(level)
        } else {
          void weather()
          const buffer = await load('maimai', signal)
          if (!signal.aborted) voices = buffer
        }
      } catch (error) {
        if (!signal.aborted) throw error
      }
    },
    sync(visible: boolean, raining: boolean, paused = false) {
      // 暂停动作时仍可听音乐。隐藏页面时两路都挂起并保留播放位置。
      const active = visible && (!paused || requests.has('music'))
      if (active !== running) {
        running = active
        if (running) resume()
        else void ctx.suspend()
      }
      audible = visible && !paused
      if (!audible) hush()
      effects.gain.setTargetAtTime(audible && requests.has('effects') ? 1 : 0, ctx.currentTime, .015)
      if (wet !== raining) {
        wet = raining
        void weather()
      }
    },
    start() {
      hush()
      last = 0
    },
    update(action: Motion, progress: number) {
      if (audible && action !== 'idle' && action !== 'think') {
        const { at } = reactions[action]
        if (last < at && progress >= at) react(action)
      }
      last = progress
    },
    close() {
      for (const event of gestures) document.removeEventListener(event, resume, true)
      for (const channel of requests.keys()) disable(channel)
      if (ctx.state === 'running') setTimeout(() => void ctx.close(), 170)
      else void ctx.close()
    },
  }
}
