import type { Ink } from '../paint'

export type SkyColors = {
  name: string
  ink: Ink
  sky: string[]
  clouds: string[]
  light: string
  haze: string
  shore: string
}

export const skies: SkyColors[] = [
  {
    name: '橘色黄昏', ink: ['#ffbd65', '#ff6b76', '#495bd2'],
    sky: ['#101950', '#314db2', '#8e85df', '#fe8d9e', '#ffa563', '#ffdc82'],
    clouds: ['#222457', '#634897', '#d966a5', '#ff976a', '#fff7b6'],
    light: '#ff7732', haze: '#f57287', shore: '#312e64',
  },
  {
    name: '蓝调时刻', ink: ['#81faff', '#2493ed', '#3341a1'],
    sky: ['#040d32', '#0a3483', '#0763c7', '#418be3', '#72dff3', '#ffc8a6'],
    clouds: ['#090d3d', '#21368b', '#2b63ba', '#59c6ff', '#c6f6ff'],
    light: '#1ba7ff', haze: '#3791de', shore: '#113272',
  },
  {
    name: '樱粉晚霞', ink: ['#ffcfaa', '#fc71a9', '#803cbb'],
    sky: ['#270f53', '#6439ad', '#d964c5', '#ff87b4', '#ffa08d', '#ffe69d'],
    clouds: ['#2b175e', '#772a85', '#d74b91', '#ff96ba', '#ffe2b4'],
    light: '#ff508b', haze: '#ff7ca7', shore: '#4c245d',
  },
  {
    name: '午夜霓虹', ink: ['#64edff', '#c552ff', '#25338a'],
    sky: ['#03051a', '#0a1543', '#152768', '#462b8e', '#9148c6', '#ff69b6'],
    clouds: ['#04071d', '#181345', '#28207b', '#7942be', '#ff88e3'],
    light: '#6762ff', haze: '#9b3aea', shore: '#231352',
  },
]

export type Brush = CanvasRenderingContext2D

// 以 1000 × 600 构图，缓存和导出共用两倍分辨率。
export function layer(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  return ctx
}

export function gradient(ctx: Brush, top: number, bottom: number, colors: string[]) {
  const fill = ctx.createLinearGradient(0, top, 0, bottom)
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color))
  return fill
}

export function line(ctx: Brush, color: string, weight: number, x: number, y: number, endX: number, endY: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(endX, endY)
  ctx.lineWidth = weight
  ctx.strokeStyle = color
  ctx.stroke()
}
