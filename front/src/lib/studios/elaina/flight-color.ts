import type { IrisTone } from './iris'
import type { FlightSettings } from './flight'

type Material = Pick<FlightSettings,'light'|'warmth'>

export function surface(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

// 天光沿亮部落在银发、脸颊与帽边，深色线稿和眼白保留反差。光色改变时只计算一次。
export function flightPortrait(image: HTMLImageElement, tone: IrisTone | null, look: Material,
  region = { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight },
) {
  const c = surface(region.w,region.h)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image,-region.x,-region.y)
  const pixels = ctx.getImageData(0,0,c.width,c.height)
  const data = pixels.data
  const intensity = look.light / 100, warmth = look.warmth / 100
  // 横幅单独合成原画五官，底图只调光色。
  const falloffX = tone ? 3700 : 5100, falloffY = tone ? 1900 : 1140
  for (let i=0; i<data.length; i+=4) {
    const x = i/4%c.width + region.x, y = Math.floor(i/4/c.width) + region.y
    const r=data[i], g=data[i+1], b=data[i+2]
    const eye = tone && ((x-918)**2/529 + (y-441)**2/729 < 1 || (x-784)**2/289 + (y-469)**2/484 < 1)
    if (eye && b > r+7) {
      const tint = tone.name==='藤紫' ? .4 : tone.name==='蓝紫' ? -.12 : .095
      data[i] = r+(b-r)*tint
      continue
    }
    const lum = (.28*r+.57*g+.15*b)/255
    const light = intensity * Math.max(0,1 - y/falloffY) * (1.06 - x/falloffX)
    const lift = 68 * light * lum * (1-lum)
    data[i] = r + lift + (r-lum*255)*light*.22 + warmth*lum*17
    data[i+1] = g + lift*.81 + (g-lum*255)*light*.17 + warmth*lum*4
    data[i+2] = b + lift*1.07 + (b-lum*255)*light*.25 - warmth*lum*18
  }
  ctx.putImageData(pixels,0,0)
  return c
}
