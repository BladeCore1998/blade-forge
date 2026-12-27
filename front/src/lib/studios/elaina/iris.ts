export const irisTones = [
  { name: '紫罗兰', color: '#9060dd', hue: .48, depth: .98 },
  { name: '蓝紫', color: '#7162ce', hue: .23, depth: 1.05 },
  { name: '藤紫', color: '#bc7fe2', hue: .68, depth: .79 },
] as const

export type IrisTone = typeof irisTones[number]

// 以原画的像素坐标约束选色范围，避免误染蓝色发带、领结和背景。
type Box = [x: number, y: number, width: number, height: number]
export const eyeWindows: Record<string, Box[]> = {
  voyage: [[410, 225, 20, 23], [463, 215, 21, 24]],
  witch: [[895, 378, 44, 45], [997, 365, 24, 39]],
  letter: [[787, 307, 54, 54]],
  festival: [[832, 312, 54, 55], [955, 292, 32, 53]],
  lamp: [[692, 437, 49, 41], [815, 414, 47, 43]],
  cover: [[424, 152, 33, 33], [497, 141, 20, 31]],
}

export function tintIris(pixels: Uint8ClampedArray, tone: IrisTone) {
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2]
    // 只提取虹膜原有的青蓝色，保留深色瞳孔、白色反光和暖色皮肤。
    const chroma = Math.max(g, b) - r
    if (chroma < 5 || b < r || b < 45 || !pixels[i + 3]) continue
    const mix = Math.min(1, (chroma - 4) / 14)
    const light = .24 * r + .58 * g + .18 * b
    const span = Math.min(chroma * 1.32 + 15, light * 1.38, (255 - light) * 1.7) * tone.depth
    const low = light - span * .5
    pixels[i] = r + (low + tone.hue * span - r) * mix
    pixels[i + 1] = g + (low - g) * mix
    pixels[i + 2] = b + (low + span - b) * mix
  }
}

export function renderPortrait(image: HTMLImageElement, id: string, tone: IrisTone, solid = false) {
  const boxes = eyeWindows[id]
  if (!boxes && !solid) return image
  const canvas = document.createElement('canvas')
  const w = canvas.width = image.naturalWidth
  const h = canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return image
  ctx.drawImage(image, 0, 0)
  // 内置立绘的实色区域 Alpha 为 252–254。合成时补足遮挡，避免背景从脸上透出。
  // 仅在换装或换瞳色时执行，透明贴纸和分层导出仍使用原始透明度。
  if (solid) {
    const pixels = ctx.getImageData(0, 0, w, h)
    for (let i = 3; i < pixels.data.length; i += 4) {
      if (pixels.data[i] >= 252) pixels.data[i] = 255
    }
    ctx.putImageData(pixels, 0, 0)
  }
  const sx = w / (id === 'cover' ? 800 : id === 'voyage' ? 864 : 1536)
  const sy = h / (id === 'cover' ? 480 : id === 'voyage' ? 1152 : 1024)
  for (const [x, y, width, height] of boxes ?? []) {
    const left = Math.floor(x * sx), top = Math.floor(y * sy)
    const patch = ctx.getImageData(left, top, Math.ceil((x + width) * sx) - left, Math.ceil((y + height) * sy) - top)
    tintIris(patch.data, tone)
    ctx.putImageData(patch, left, top)
  }
  return canvas
}

// 小图只在解码后替换显示源，保留原始 src 作为不支持 Canvas 时的回退。
export function tintThumbnail(image: HTMLImageElement, id: string) {
  if (image.srcset) return
  const rendered = renderPortrait(image, id, irisTones[0])
  if (rendered instanceof HTMLCanvasElement) image.srcset = rendered.toDataURL()
}
