import { backgroundSize, bounds, camera, limitPerson, type Composition } from '../elaina'
import { bloom, randomSource, tau } from '../paint'
import { illuminate } from './lighting'
import { drift, landscapeLight } from './landscape'
import { drawTraveler } from '../traveler'
import { drawVoyage, type Voyage } from './voyage'
import type { TravelerOptions } from '../traveler/motion'
import { postcard } from './postcard'
import type { Sticker } from './sticker'

type Backdrop = HTMLImageElement | HTMLCanvasElement

// 虚化仅在换景和拖动虚化滑杆时重算。移动、缩放用同一张风景，不改变取景边界。
export function soften(image: Backdrop, blur: number) {
  if (!blur) return image
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return image
  const radius = blur * image.height / 10000
  const supportsBlur = typeof ctx.filter === 'string'
  const sample = Math.max(1, supportsBlur ? radius / 5 : radius * 2)
  canvas.width = Math.max(1, Math.round(image.width / sample))
  canvas.height = Math.max(1, Math.round(image.height / sample))
  if (supportsBlur) ctx.filter = 'blur(' + radius / sample + 'px)'
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  if (supportsBlur) {
    // 滤镜会将边缘与透明黑混合，用原图补足边缘的 Alpha。
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'destination-over'
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  return canvas
}

function petal(ctx: CanvasRenderingContext2D, tint: string) {
  const fill = ctx.createLinearGradient(-1, 0, .8, .4)
  fill.addColorStop(0, tint)
  fill.addColorStop(.65, '#ffe5e9')
  fill.addColorStop(1, '#fffdf1')
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(-1, .1)
  ctx.bezierCurveTo(-.52, -.27, .15, -.86, .94, -.39)
  ctx.quadraticCurveTo(.94, -.2, .77, -.08)
  ctx.quadraticCurveTo(.97, -.1, 1, .03)
  ctx.bezierCurveTo(.6, .65, -.14, .48, -1, .1)
  ctx.fill()
  ctx.fillStyle = tint + '7a'
  ctx.beginPath()
  ctx.moveTo(-1, .1)
  ctx.quadraticCurveTo(0, .05, .7, -.09)
  ctx.quadraticCurveTo(-.06, .36, -1, .1)
  ctx.fill()
}

function atmosphere(ctx: CanvasRenderingContext2D, picture: Composition, time: number) {
  const { width, height } = bounds(picture.format)
  const { scene, effect, amount } = picture
  const unit = Math.min(width, height)
  const random = randomSource(357 + scene.id.charCodeAt(0) * 13)
  for (let i = 0; i < amount; i++) {
    const u = random()
    const v = random()
    const depth = random()
    const angle = random() * tau
    const opacity = .63 + random() * .36
    const particle = drift(effect, time, u, v, depth, angle, scene.id)
    const px = particle.x * width
    const py = particle.y * height
    const alpha = opacity * particle.opacity
    const size = unit * (.007 + depth ** 2 * .023)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(px, py)
    if (effect === 'petals') {
      ctx.rotate(particle.angle)
      ctx.scale(size, size * (.8 + depth * .4) * particle.fold)
      petal(ctx, scene.petal)
    } else if (effect === 'lights') {
      ctx.globalCompositeOperation = 'screen'
      bloom(ctx, 0, 0, size * 2.5, i % 4 ? '#ffc04d' : '#7affbd', alpha * .81)
      bloom(ctx, 0, 0, size * .66, '#fffdb2', alpha)
      ctx.fillStyle = '#fffccb'
      ctx.beginPath()
      ctx.arc(0, 0, size * .21, 0, tau)
      ctx.fill()
    } else {
      bloom(ctx, 0, 0, size * .95, '#e7f5ff', alpha * .8)
      ctx.globalAlpha = alpha * (depth > .91 ? .52 : 1)
      ctx.fillStyle = '#ffffffcc'
      ctx.beginPath()
      ctx.arc(0, 0, size * (depth > .91 ? .36 : .24), 0, tau)
      ctx.fill()
    }
    ctx.restore()
  }
}

function backdropCrop(picture: Composition, background: Backdrop) {
  const { width, height } = bounds(picture.format)
  const bg = camera(picture).background
  const size = backgroundSize(background.width / background.height, picture.format, bg.zoom)
  return {
    x: (1 - size.x) * width * bg.x, y: (1 - size.y) * height * bg.y,
    w: size.x * width, h: size.y * height,
  }
}

type Still = { person: Backdrop; sticker: Sticker }

function portraitFrame(picture: Composition, person: Backdrop) {
  const { format, portrait } = picture
  const { width, height } = bounds(format)
  const point = limitPerson(portrait, format, camera(picture).person, picture.transparent)
  const h = height * format.scale * point.zoom / 100
  return { x: point.x * width, y: point.y * height, h, w: h * person.width / person.height }
}

type Frame = ReturnType<typeof portraitFrame>

// 同一套环境光分别烘入风景和立绘，提灯的光晕可跨过人物轮廓。
function colorLayer(ctx: CanvasRenderingContext2D, picture: Composition, face?: Frame) {
  const { scene, portrait, mirror, warmth } = picture
  const { width, height } = bounds(picture.format)
  ctx.save()
  if (face) {
    const { x, y, h, w } = face
    const vignette = ctx.createRadialGradient(width / 2, height * .46, 0, width / 2, height * .46, Math.hypot(width, height) * .54)
    vignette.addColorStop(.47, '#27152f00')
    vignette.addColorStop(1, '#24112f37')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    bloom(ctx, width * .08, height * .12, width * .54, scene.light, .22)
    if (portrait.id === 'lamp') {
      const lampX = x + (mirror ? 1 : -1) * w * .185
      bloom(ctx, lampX, y + h * .219, h * .31, '#ffa535', .65)
    }
    ctx.restore()
  }
  illuminate(ctx, picture, width, height, face)
  if (warmth) {
    ctx.globalAlpha = Math.abs(warmth) / 450
    ctx.fillStyle = warmth > 0 ? '#ffa348' : '#5c89fb'
    ctx.fillRect(0, 0, width, height)
  }
  ctx.restore()
}

function createPortrait(picture: Composition, { person, sticker }: Still, face: Frame) {
  const { format, portrait, warmth, mirror, scene, transparent } = picture
  const { width, height } = bounds(format)
  const { x, y, h, w } = face
  const layer = document.createElement('canvas')
  layer.width = width
  layer.height = height
  const ctx = layer.getContext('2d')
  if (!ctx) return null
  const draw = (image: Backdrop, pad = 0) => {
    ctx.save()
    ctx.translate(x, y)
    if (mirror) ctx.scale(-1, 1)
    ctx.drawImage(image, -w * portrait.eyeX - pad, -h * portrait.eyeY - pad, w + 2 * pad, h + 2 * pad)
    ctx.restore()
  }
  draw(person)
  ctx.globalCompositeOperation = 'source-atop'
  if (!transparent) {
    const shade = ctx.createLinearGradient(0, 0, width, height)
    shade.addColorStop(0, scene.light + '26')
    shade.addColorStop(.4, scene.shade.slice(0, 7) + '12')
    shade.addColorStop(1, scene.shade)
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
    colorLayer(ctx, picture, face)
    // 光晕可能超出轮廓，用原画透明度裁回发丝之间的空隙。
    ctx.globalCompositeOperation = 'destination-in'
    draw(person)
  } else {
    if (warmth) {
      ctx.globalAlpha = Math.abs(warmth) / 450
      ctx.fillStyle = warmth > 0 ? '#ffa348' : '#5c89fb'
      ctx.fillRect(0, 0, width, height)
    }
    if (sticker && picture.outline) {
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-over'
      draw(sticker.mask(picture.outline), sticker.pad * h / person.height)
    }
  }
  return layer
}

// 取景或配色变化时才合成两张静态图。每帧只在二者之间绘制风景动画。
export function createLandscape(picture: Composition, background: Backdrop | null, still?: Still) {
  const { format } = picture
  const face = still && portraitFrame(picture, still.person)
  const foreground = still && face && createPortrait(picture, still, face)
  if (still && !foreground) return null
  const { left, top, width, height } = bounds(format)
  const crop = background && backdropCrop(picture, background)
  const base = document.createElement('canvas')
  base.width = format.width
  base.height = format.height
  const ctx = base.getContext('2d')
  if (!ctx) return null
  ctx.save()
  ctx.translate(left, top)
  ctx.beginPath()
  ctx.rect(0, 0, width, height)
  ctx.clip()
  if (background && crop) ctx.drawImage(background, crop.x, crop.y, crop.w, crop.h)
  if (background) colorLayer(ctx, picture, face)
  ctx.restore()
  const stamp = format.key === 'card' ? postcard(ctx, picture) : null
  const round = format.key === 'square' && picture.round
  return (target: CanvasRenderingContext2D, time: number, actor?: TravelerOptions | Voyage) => {
    target.clearRect(0, 0, format.width, format.height)
    target.save()
    if (round) {
      target.beginPath()
      target.arc(width / 2, height / 2, width / 2, 0, tau)
      target.clip()
    }
    target.drawImage(base, 0, 0)
    target.translate(left, top)
    target.beginPath()
    target.rect(0, 0, width, height)
    target.clip()
    if (crop) {
      target.save()
      target.translate(crop.x, crop.y)
      landscapeLight(target, picture.scene.id, crop.w, crop.h, time)
      target.restore()
      atmosphere(target, picture, foreground && picture.scene.photo ? 0 : time)
    }
    if (foreground) target.drawImage(foreground, 0, 0)
    else if (actor) {
      if ('model' in actor) drawVoyage(target, width, height, time, actor)
      else drawTraveler(target, width, height, time, actor)
    }
    target.restore()
    stamp?.(target)
  }
}
