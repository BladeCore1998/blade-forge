import { material } from './materials'

const root = '/api/v1/vocabulary/pictures/'
const pictures = material('word-pictures')

// 场景按序号单独读取。图形仅在放大时使用原图，场景的词卡版已经保留了整个单元格的分辨率。
export function pictureFor(term: string, size: 'thumb' | 'card' | 'full' = 'card') {
  const value = pictures[term]
  if (typeof value === 'number') {
    return { main: root + (size === 'thumb' ? 'thumb' : 'card') + '/scenes/' + value + '.webp', scene: true }
  }
  const [main, detail] = value.split(' ')
  const prefix = root + (size === 'full' ? '' : size + '/') + 'objects/'
  const file = (symbol: string) =>
    prefix + Array.from(symbol, c => c.codePointAt(0)!.toString(16)).join('-') + '.webp'
  const number = detail && /^[0-9¼]+$/.test(detail) ? detail : undefined
  return {
    main: file(main), detail: detail && !number ? file(detail) : undefined, number,
  }
}
