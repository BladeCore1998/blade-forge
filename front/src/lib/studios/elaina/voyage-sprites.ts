import { partitionPortrait } from './layers'
import { voyageParts } from './voyage-parts'

// 静止区保留连续的原画像素。只有独立受力的区域需要生成小贴图。
const groups: Record<string, string> = {
  '左后飘发': 'backL', '左后细卷': 'backCurl', '左后卷发': 'backM', '左后内束': 'backI', '右后飘发': 'backR',
  '右侧飞发': 'wispsR', '右后长弧': 'loopR', '左侧飞发': 'wispsL', '帽尖月坠': 'moon', '头顶翘发': 'curl',
  '辫尾发束': 'tip', '辫尾细丝': 'tipFine', '左侧鬓发': 'sideL', '右侧束发': 'sideR',
  '左鬓细弧': 'arcL', '右鬓外卷': 'arcR',
  '左侧刘海': 'bangL', '中央刘海': 'bangC', '右侧刘海': 'bangR',
  '左侧领带飘带': 'tieL', '右侧领带飘带': 'tieR', '领结中心': 'knot', '领口蝴蝶结': 'bow',
}

type Sprite = { canvas: HTMLCanvasElement; x: number; y: number }
export type Textures = Record<string, Sprite>

export function voyageSprites(image: HTMLImageElement): Textures {
  const { pixels, partition, layers } = partitionPortrait('voyage', image)
  const { width: w, height: h } = pixels
  const rgba = new Uint32Array(pixels.data.buffer)
  const names = layers.map(layer => groups[layer.name] ?? 'base')
  const keys = [...new Set(names)]
  const index = names.map(name => keys.indexOf(name))
  const labels = partition.map(id => index[id])
  const boxes = keys.map(() => ({ x: w, y: h, r: 0, b: 0 }))
  for (let i = 0; i < labels.length; i++) {
    if (!rgba[i]) continue
    const x = i % w, y = Math.floor(i / w)
    const part = boxes[labels[i]]
    part.x = Math.min(x, part.x)
    part.y = Math.min(y, part.y)
    part.r = Math.max(x, part.r)
    part.b = Math.max(y, part.b)
  }

  const result: Textures = {}
  keys.forEach((name, id) => {
    // 关节内侧沿遮挡边缘延展底色，贴图独立摆动时不会露出海港。
    // 延展只发生在动画缓存，原画检查和分层包保留原像素。
    const pad = name === 'base' ? 12 : 0
    const box = boxes[id]
    const x = Math.max(0, box.x - pad - 1), y = Math.max(0, box.y - pad - 1)
    const canvas = document.createElement('canvas')
    const width = canvas.width = Math.min(w, box.r + pad + 2) - x
    const height = canvas.height = Math.min(h, box.b + pad + 2) - y
    const ctx = canvas.getContext('2d')!
    // 眉线跨过几缕刘海。单独裁切完整发束，避免发丝摆动时露出断口。
    if (name.startsWith('bang')) {
      const outline = voyageParts.find(([, label]) => groups[label] === name)![2]
      ctx.translate(-x, -y)
      ctx.clip(new Path2D(outline))
      ctx.drawImage(image, 0, 0)
      result[name] = { canvas, x, y }
      return
    }
    const texture = ctx.createImageData(width, height)
    const dest = new Uint32Array(texture.data.buffer)
    const inside = new Uint8Array(dest.length)
    const edge: number[] = []
    for (let v = 0; v < height; v++) {
      for (let u = 0; u < width; u++) {
        const src = (y + v) * w + x + u, n = v * width + u
        if (!rgba[src]) continue
        if (labels[src] === id) {
          dest[n] = rgba[src]
          if (pad && (labels[src-1] !== id || labels[src+1] !== id || labels[src-w] !== id || labels[src+w] !== id)) {
            edge.push(n)
          }
        } else if (pad && pixels.data[src*4+3] > 120) {
          const other = keys[labels[src]]
          // 飘出轮廓的发丝背后应当透明，只延展贴着脸和衣料的区域。
          if (other.startsWith('back') || other.startsWith('wisps') || other === 'loopR' || other === 'moon') continue
          if (other === 'curl' && y+v < 97) continue
          inside[n] = 1
        }
      }
    }
    const offsets = [-width, width, -1, 1, width-1, width+1, -width-1, -width+1]
    let start = 0
    for (let d = 0; d < pad; d++) {
      const end = edge.length
      for (; start < end; start++) {
        const at = edge[start]
        for (const offset of offsets) {
          const to = at + offset
          if (!inside[to]) continue
          inside[to] = 0
          dest[to] = dest[at]
          edge.push(to)
        }
      }
    }
    // 狭窄的遮挡区采用邻域颜色过渡，避免把衣领边缘拉成直条。
    if (pad) {
      for (let pass = 0; pass < 4; pass++) {
        for (const n of edge) {
          const src = (y + Math.floor(n / width)) * w + x + n % width
          if (labels[src] === id) continue
          let r = 0, g = 0, b = 0, count = 0
          for (const off of offsets) {
            const c = dest[n + off]
            if (!c) continue
            r += c & 255
            g += c >> 8 & 255
            b += c >> 16 & 255
            count++
          }
          if (count) dest[n] = 0xff000000 | (b/count << 16) | (g/count << 8) | (r/count | 0)
        }
      }
    }
    // 毛边只在贴图生成时做一次轻微的抗锯齿处理。
    if (!pad) {
      const source = dest.slice()
      for (let i = width; i < dest.length - width; i++) {
        const a = source[i] >>> 24
        if (a === 255 && source[i+1] && source[i-1] && source[i-width] && source[i+width]) continue
        let alpha = a * 8, color = source[i]
        for (const delta of [-1, 1, -width, width]) {
          const value = source[i+delta]
          alpha += value >>> 24
          if (!color) color = value
        }
        dest[i] = (color & 0xffffff) | (Math.round(alpha / 12) << 24)
      }
    }
    ctx.putImageData(texture, 0, 0)
    result[name] = { canvas, x, y }
  })
  return result
}

export function sprite(ctx: CanvasRenderingContext2D, part: Sprite) {
  ctx.drawImage(part.canvas, part.x, part.y)
}

// 沿发束长度积分侧向偏移。分段共享端点，让根部固定、发梢滞后。
export function flex(ctx: CanvasRenderingContext2D, part: Sprite, root: number, middle: number, end: number) {
  const { canvas, x, y } = part
  const { width, height } = canvas
  const base = Math.max(0, Math.min(height, root - y))
  if (base) ctx.drawImage(canvas, 0, 0, width, base, x, y, width, base)
  const step = Math.max(3, Math.ceil((height - base) / 12))
  let prev = 0
  for (let i = base; i < height; i += step) {
    const n = Math.min(step, height - i)
    const t = (i + n - base) / (height - base)
    const next = t * t * ((1 - t) * middle * 3 + t * end)
    const overlap = i ? .42 : 0
    ctx.save()
    ctx.transform(1, 0, (next - prev) / n, 1, x + prev, y + i)
    ctx.drawImage(canvas, 0, i - overlap, width, n + overlap, 0, -overlap, width, n + overlap)
    ctx.restore()
    prev = next
  }
}
