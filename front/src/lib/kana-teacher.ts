import { kana, type Kana, type Script } from './kana'
import { contrast } from './kana-contrast'
import { lessons } from './kana-lessons'

export function soundPartner(item: Kana) {
  return kana.find(other => other.hira === lessons[item.hira].near)!
}

export function sameSound(item: Kana, other: Kana) {
  return item !== other && [item, other].every(k => k.hira === 'お' || k.hira === 'を')
}

function pronunciation(item: Kana, other: Kana) {
  const first = lessons[item.hira]
  const second = lessons[other.hira]
  if (first.near === other.hira) return first.difference
  if (second.near === item.hira) return second.difference
  const pair = [item.hira, other.hira]
  if (pair.includes('し') && pair.includes('つ')) {
    return 'し 从摩擦声开始，接 i。つ 先挡一下气，再接短促的 u。轮流读时注意开头有没有停顿。'
  }
  if (pair.includes('そ') && pair.includes('ん')) {
    return 'そ 从 s 的摩擦声起音，随后圆唇发 o。ん 占一拍，只保留鼻音，不加元音。'
  }
}

export function soundHint(item: Kana, other: Kana) {
  // 选错的音不一定是教材预设的近音。回退到两个音各自的发音动作。
  const cue = (k: Kana) => k.hira + ' ' + k.hint.split('。')[0] + '。'
  return pronunciation(item, other) ?? (cue(item) + cue(other))
}

export function pairHint(item: Kana, other: Kana, script: Script) {
  const writing = contrast(item, script, other)?.hint
  const sound = pronunciation(item, other)
  if (sameSound(item, other) && sound && script === 'hira') return sound
  const shapes = writing ?? (item[script] + ' ' + lessons[item.hira][script] + other[script] + ' ' + lessons[other.hira][script])
  return shapes + (sound ?? '')
}

export type Supplement = {
  romaji: string
  word: string
  meaning: string
  partner: string
  sound: string
  memory: string
}
export type SavedLesson = { lesson: Supplement; persistent: boolean }
export type LessonCache = Map<Kana, Promise<SavedLesson>>

const cacheName = 'blade-forge-kana'
export const supplementKey = (item: Kana) => '/kana/supplements/v3/' + item.romaji

// 不信任旧版本或手工改过的缓存。网络响应与缓存命中使用同一套校验。
export function parseSupplement(item: Kana, data: unknown): Supplement {
  if (!data || typeof data !== 'object') throw new Error('invalid')
  const { romaji, word, meaning, partner, sound, memory } = data as Record<string, unknown>
  const peer = kana.find(k => k.hira === partner || k.kata === partner)
  if (romaji !== item.romaji || !peer || peer === item || typeof partner !== 'string' ||
      typeof word !== 'string' || !/^[ぁ-ゖ]{1,12}$/u.test(word) || !word.includes(item.hira) ||
      typeof meaning !== 'string' || !/^[一-鿿]{1,20}$/u.test(meaning)) throw new Error('invalid')

  const letter = peer.hira === partner ? item.hira : item.kata
  function valid(text: unknown, allowed: string): text is string {
    return typeof text === 'string' && text.trim().length >= 15 && text.length <= 100 &&
      !/[<>\p{So}\n\r`]|https?:\/\/|www\.|\*\*|\[[^\]]*\]\(/iu.test(text) &&
      (text.match(/[一-鿿]/gu)?.length ?? 0) >= 6 &&
      (text.match(/[ぁ-ゖァ-ヺ]/gu) ?? []).every(c => allowed.includes(c))
  }
  if (!valid(sound, word) || !valid(memory, letter + partner) || sound === memory ||
      sound.replaceAll('・', '').match(/[ぁ-ゖ]+/gu)?.some(group => !word.includes(group)) ||
      !/嘴|口|唇|舌|腭|齿|牙|鼻|喉|气|声|拍|下巴|发音|元音|开合/u.test(sound) ||
      !/听|看|镜|感受|感觉|观察|检查|核对|注意|确认|敲|摸|触|体会|比较|对比|留意/u.test(sound) ||
      !/遮|盖|挡|写|画|选|填|补|找|圈|指|闭眼|回想|判断/u.test(memory) ||
      !/笔|画|点|横|竖|弯|弧|撇|捺|折|钩|圈|挑|斜|侧|长短|起收|助词|对象/u.test(memory) ||
      !sound.includes(item.hira) || !memory.includes(letter) || !memory.includes(partner)) throw new Error('invalid')
  return { romaji, word, meaning, partner, sound, memory }
}

async function readSaved(item: Kana): Promise<SavedLesson | undefined> {
  try {
    const storage = await window.caches.open(cacheName)
    const saved = await storage.match(supplementKey(item))
    if (saved?.ok) return { lesson: parseSupplement(item, await saved.json()), persistent: true }
  } catch {
    // 缓存损坏或禁用了存储时，仅由用户主动触发在线补充。
  }
}

// 打开讲解时只读本地副本，不预取模型结果。慢速读取不能替换后来发出的主动请求。
export async function restore(cache: LessonCache, item: Kana) {
  const pending = cache.get(item)
  if (pending) return pending
  const saved = await readSaved(item)
  if (saved && !cache.has(item)) cache.set(item, Promise.resolve(saved))
  return cache.get(item)
}

async function loadSupplement(item: Kana): Promise<SavedLesson> {
  // 跨标签页等待结束后再读一次，此时上个标签页可能已完成写入。
  const saved = await readSaved(item)
  if (saved) return saved
  const response = await fetch('/api/v1/kana/lessons/' + item.romaji, { signal: AbortSignal.timeout(20000), cache: 'no-store' })
  if (response.status === 503) throw new Error('unconfigured')
  if (!response.ok) throw new Error('unavailable')
  const lesson = parseSupplement(item, await response.json())
  try {
    const storage = await window.caches.open(cacheName)
    await storage.put(supplementKey(item), Response.json(lesson))
    return { lesson, persistent: true }
  } catch {
    return { lesson, persistent: false }
  }
}

async function singleRequest(item: Kana) {
  let started = false
  try {
    if (navigator.locks) {
      return await navigator.locks.request(supplementKey(item), () => {
        started = true
        return loadSupplement(item)
      })
    }
  } catch (error) {
    // 仅锁本身不可用时降级，请求已发出时绝不自动重试。
    if (started) throw error
  }
  return loadSupplement(item)
}

export function supplement(cache: LessonCache, item: Kana) {
  const pending = cache.get(item)
  if (pending) return pending
  const request = singleRequest(item).catch(error => {
    cache.delete(item)
    throw error
  })
  cache.set(item, request)
  return request
}
