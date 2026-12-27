import type { IrisTone } from './iris'
import type { FlightSettings, rigFlight } from './flight'
import type { TravelerOptions } from '../traveler/motion'
import { voyageDefaults, voyagePose } from './voyage-motion'
import { voyageParts } from './voyage-parts'
import { drawExpression } from './voyage-face'
import { flex, sprite, voyageSprites } from './voyage-sprites'

export type Shot = 'bust' | 'face' | 'full'
export type Voyage = ({ model: ReturnType<typeof rigVoyage> } |
  { model: ReturnType<typeof rigFlight>; flight: FlightSettings }) & {
  options: TravelerOptions
  iris: IrisTone
  shot: Shot
}

// 分层导出取无风、睁眼的姿态，保留原画笑容和源图像素坐标。
export function restPortrait(image: HTMLImageElement, irisTexture: HTMLImageElement, tone: IrisTone) {
  const c = document.createElement('canvas')
  c.width = image.naturalWidth
  c.height = image.naturalHeight
  const ctx = c.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  drawExpression(ctx, voyagePose(0, voyageDefaults), tone, irisTexture)
  for (const [, name, path] of voyageParts) {
    if (!name.endsWith('刘海')) continue
    ctx.save()
    ctx.clip(new Path2D(path))
    ctx.drawImage(image, 0, 0)
    ctx.restore()
  }
  return c
}

export function rigVoyage(image: HTMLImageElement, irisTexture: HTMLImageElement) {
  const parts = voyageSprites(image)
  return function draw(ctx: CanvasRenderingContext2D, time: number, settings: TravelerOptions, iris: IrisTone) {
    const pose = voyagePose(time, settings)
    const { chest, air } = pose
    const show = (name: string) => sprite(ctx, parts[name])
    const swing = (name: string, x: number, y: number, angle: number) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.translate(-x, -y)
      show(name)
      ctx.restore()
    }
    const wave = (name: string, root: number, delay: number, reach: number) =>
      flex(ctx, parts[name], root, air(delay) * reach * .39, air(delay + .38) * reach)

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    wave('backCurl',405,.34,7)
    wave('backL',419,.41,13)
    wave('backM',431,.64,11)
    wave('backI',423,.78,9)
    wave('backR',438,.95,7)
    // 两端都在袖口和头发后面的发丝，只让弧线中段起伏。
    flex(ctx, parts.wispsL, 261, air(.43) * 5, 0)
    wave('wispsR',269,.55,4)
    wave('loopR',263,.79,14)
    show('base')
    // 呼吸只作用于蝴蝶结和两条垂带。颈部、手腕、肩线和帽檐全程固定。
    ctx.save()
    ctx.translate(435, 338 - chest * 1.45)
    ctx.scale(1 + chest * .016, 1 + chest * .025)
    ctx.translate(-435,-338)
    swing('tieL',429,346, .021 * air(.61) + .015 * chest)
    swing('tieR',439,346, .018 * air(.44) - .019 * chest)
    show('bow')
    show('knot')
    ctx.restore()
    swing('moon',326,114,air(.81)*.079)
    swing('curl',439,97,air(.24)*.044)
    drawExpression(ctx,pose,iris,irisTexture)
    wave('bangL',213,.12,1.3)
    wave('bangC',194,.23,2.05)
    wave('bangR',189,.39,1.5)
    wave('tip',366,.55,6.4)
    wave('tipFine',366,.8,8)
    wave('sideL',291,.46,5.2)
    wave('arcL',320,.65,6.3)
    wave('sideR',326,.69,5.6)
    wave('arcR',340,.87,3.6)
    ctx.restore()
  }
}

export function drawVoyage(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, live: Voyage) {
  if ('flight' in live) return live.model(ctx,time,live.options,live.iris,live.shot,live.flight,width,height)
  const { model, options, iris, shot } = live
  const tall = width < height, wide = width > height
  const focal = shot === 'face' ? 311 : shot === 'full' ? 1140 : tall ? 775 : 472
  const scale = height / focal
  const center = wide ? .565 : .493
  const eye = shot === 'face' ? .53 : shot === 'full' ? .196 : tall ? .307 : .452
  ctx.save()
  ctx.translate(width * center, height * eye)
  ctx.scale(scale,scale)
  ctx.translate(-446,-232)
  model(ctx,time,options,iris)
  ctx.restore()
}
