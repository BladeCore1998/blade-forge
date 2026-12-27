import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { allWords } from './vocabulary'
import { diagramFor } from '../components/WordDiagram'
import { material } from './materials'
import { pictureFor } from './word-pictures'

it('5000 个词的场景、图形和数字标记与 RustFS 对象清单一致', () => {
  const entries = material('word-pictures')
  expect(Object.keys(entries).sort()).toEqual(allWords.map(word => word.term).sort())
  const files = new Set<string>()
  const scenes = new Set<number>()
  for (const {term} of allWords) {
    const art = pictureFor(term, 'full')
    const value = entries[term as keyof typeof entries]
    if (typeof value === 'number') {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(32)
      expect(art.main).toBe('/api/v1/vocabulary/pictures/card/scenes/' + value + '.webp')
      files.add('/api/v1/vocabulary/pictures/' + (value < 16 ? 'travel' : 'life') + '.webp')
      scenes.add(value)
    } else {
      expect(art.main).toBeTruthy()
      files.add(art.main!)
      if (art.detail) files.add(art.detail)
      if (art.number) expect(art.number).toMatch(/^[0-9¼]+$/)
    }
  }
  expect(scenes.size).toBe(32)
  const prefix = '/api/v1/vocabulary/pictures/'
  expect(files.size).toBe(893)
  expect([...files].every(path => path.startsWith(prefix))).toBe(true)
  // 上传并逐一回读核对后，按对象相对路径排序，以换行符拼接。
  const manifest = [...files].map(path => path.slice(prefix.length)).sort().join('\n')
  expect(createHash('sha256').update(manifest).digest('hex'))
    .toBe('2eee5ff40f472063d4f7d15746ed0a3df2f8096872cd46f6d1d7c4bd57658886')
})

it('小图和词卡分别取图，放大普通图形时才请求原图', () => {
  expect(pictureFor('apple', 'thumb').main).toMatch(/\/thumb\/objects\/1f34e.webp$/)
  expect(pictureFor('apple').main).toMatch(/\/card\/objects\/1f34e.webp$/)
  expect(pictureFor('apple', 'full').main).toBe('/api/v1/vocabulary/pictures/objects/1f34e.webp')
  expect(pictureFor('journey', 'thumb').main).toMatch(/\/thumb\/scenes\/0.webp$/)
  expect(pictureFor('journey', 'full')).toEqual(pictureFor('journey'))
  expect(pictureFor('jam', 'thumb').detail).toBe(pictureFor('apple', 'thumb').main)
})

it('图示与词库义项对应', () => {
  const terms = allWords.filter(w => diagramFor(w.term))
  expect(terms.length).toBeGreaterThan(130)
  expect(diagramFor('above')).not.toBe(diagramFor('below'))
  expect(diagramFor('right')).toBeUndefined()
  expect(diagramFor('orange')).toBeUndefined()
  expect(diagramFor('quarter')).toBeTruthy()
})
