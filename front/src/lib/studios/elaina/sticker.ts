// 两遍扫描估算像素到人物轮廓的距离。只在开启描边或换装时计算，移动和缩放复用同一张蒙版。
export function outlineDistances(alpha: Uint8ClampedArray, width: number) {
  // 周围已留出透明边距，水平步长为 3，对角步长为 4。
  const distance = new Uint16Array(alpha.length / 4)
  distance.fill(65535)
  for (let i = width + 1; i < distance.length - width - 1; i++) {
    if (alpha[i * 4 + 3] >= 96) distance[i] = 0
    else distance[i] = Math.min(65535, distance[i - 1] + 3, distance[i - width] + 3,
      distance[i - width - 1] + 4, distance[i - width + 1] + 4)
  }
  for (let i = distance.length - width - 2; i > width; i--) {
    distance[i] = Math.min(distance[i], distance[i + 1] + 3, distance[i + width] + 3,
      distance[i + width + 1] + 4, distance[i + width - 1] + 4)
  }
  return distance
}

export const maxOutline = 20

export function prepareSticker(person: HTMLImageElement) {
  const unit = person.naturalHeight / 1000
  const pad = Math.ceil(maxOutline * unit) + 2
  const canvas = document.createElement('canvas')
  canvas.width = person.naturalWidth + 2 * pad
  canvas.height = person.naturalHeight + 2 * pad
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(person, pad, pad)
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const distance = outlineDistances(data.data, canvas.width)
  data.data.fill(255)
  let last = 0
  return {
    pad,
    mask(size: number) {
      if (last !== size) {
        const edge = size * unit + .5
        for (let i = 0; i < distance.length; i++) {
          data.data[i * 4 + 3] = 255 * (edge - distance[i] / 3)
        }
        ctx.putImageData(data, 0, 0)
        last = size
      }
      return canvas
    },
  }
}

export type Sticker = ReturnType<typeof prepareSticker>
