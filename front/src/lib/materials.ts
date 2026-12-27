type Sentence = {
  group: string; title: string; grammar: string; core: string; explain: string; question: string
  translation?: string; answers: string[]; parts: [string, string, string][]
}

type Materials = {
  'kana-strokes': { paths: Record<string, string[]> }
  'word-expansion': Record<string, string[][]>
  'word-pictures': Record<string, string | number>
  'word-sentences': Sentence[]
  'word-audio': Record<string, number[]>
  'word-audio-packs': Record<string, number[]>
  'word-sentence-cues': [number, number][][]
}

type Name = keyof Materials
const loaded = new Map<Name, Materials[Name]>()
const pending = new Map<Name, Promise<Materials[Name]>>()

export function material<K extends Name>(name: K): Materials[K] {
  const data = loaded.get(name)
  if (!data) throw new Error('学习资料尚未加载')
  return data as Materials[K]
}

export async function loadMaterial<K extends Name>(name: K, origin = ''): Promise<Materials[K]> {
  if (loaded.has(name)) return material(name)
  if (!pending.has(name)) {
    const request = fetch(origin + '/resources/' + name + '.json', origin ? undefined : { signal: AbortSignal.timeout(45000) })
      .then(async response => {
        if (!response.ok) throw new Error('学习资料暂不可用')
        const data = await response.json() as Materials[K]
        loaded.set(name, data)
        return data
      }).finally(() => pending.delete(name))
    pending.set(name, request)
  }
  return await pending.get(name) as Materials[K]
}

// 进入对应单元时并发准备静态数据，音频索引按需单独读取。
export async function prepareMaterials(unit: 'kana' | 'vocabulary', origin = '') {
  const names: Name[] = unit === 'kana' ? ['kana-strokes'] : ['word-expansion', 'word-sentences', 'word-pictures']
  await Promise.all(names.map(name => loadMaterial(name, origin)))
}
