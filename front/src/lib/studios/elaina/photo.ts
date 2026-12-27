import type { Scene } from '../elaina'

export const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

// 分别从亮部与暗部取色。与中性的暖白、深蓝混合，避免鲜艳的背景把肤色染得过重。
export function palette(pixels: Uint8ClampedArray) {
  const light = [0, 0, 0], shade = [0, 0, 0]
  let whites = 0, blacks = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const luma = (.213 * pixels[i] + .715 * pixels[i + 1] + .072 * pixels[i + 2]) / 255
    const high = .01 + luma ** 3
    const low = .01 + (1 - luma) ** 3
    whites += high
    blacks += low
    for (let c = 0; c < 3; c++) {
      light[c] += pixels[i + c] * high
      shade[c] += pixels[i + c] * low
    }
  }
  function mix(sum: number[], weight: number, neutral: number[], amount: number) {
    return '#' + sum.map((n, i) => Math.round(n / weight * amount + neutral[i] * (1 - amount))
      .toString(16).padStart(2, '0')).join('')
  }
  const dark = blacks > whites
  return {
    light: mix(light, whites, [255, 243, 225], .48),
    shade: mix(shade, blacks, [31, 45, 87], .55) + (dark ? '58' : '2d'),
    ink: mix(shade, blacks, [43, 40, 61], .29),
  }
}

function resize(source: HTMLImageElement | HTMLCanvasElement, edge: number) {
  const ratio = Math.min(1, edge / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * ratio))
  canvas.height = Math.max(1, Math.round(source.height * ratio))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error()
  ctx.fillStyle = '#fff9ef'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

export async function readPhoto(file: File): Promise<Scene> {
  if (!photoTypes.includes(file.type) || file.size > 25 * 1024 * 1024) throw new Error()
  const url = URL.createObjectURL(file)
  try {
    const source = new Image()
    source.src = url
    await source.decode()
    const image = resize(source, 2560)
    const preview = resize(image, 300)
    const sample = resize(preview, 32)
    const pixels = sample.getContext('2d')!.getImageData(0, 0, sample.width, sample.height)
    return {
      id: 'photo', name: '我的照片', location: 'My Journey', greeting: '经过这里的时候，很想和你分享眼前的风景。',
      focus: .5, petal: '#f6889a', effect: 'petals', ...palette(pixels.data),
      photo: { image, thumb: preview.toDataURL('image/jpeg', .83) },
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
