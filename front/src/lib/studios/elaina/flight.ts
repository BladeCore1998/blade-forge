import { flightMotion } from './flight-motion'
import { flightHair } from './flight-hair'
import { flightView } from './flight-view'
import { flightSky } from './flight-sky'
import { drawFlightEyes, eyelids } from './flight-face'
import { flightPortrait, surface } from './flight-color'
import { rigPanorama } from './flight-panorama'
import { flightPose } from './flight-wind'
import { brimLight } from './flight-hat'
import type { TravelerOptions } from '../traveler/motion'
import type { IrisTone } from './iris'
import type { Shot } from './voyage'
import type { Crop } from '../elaina'

export const flightArt = { id: 'flight', name: '云上飞行' }
export const flightDefaultLight = 54
export const flightDefaultSky = 76
export const flightDefaultHat = 62
export const flightDefaultRide = 68
export type FlightSettings = { light: number; sky: number; hat: number; ride: number; crop: Crop; warmth: number }
export { flightPortrait }

export type FlightRenderer = (ctx: CanvasRenderingContext2D, time: number, options: TravelerOptions, tone: IrisTone,
  shot: Shot, look: FlightSettings, width: number, height: number) => void

export function rigFlight(image: HTMLImageElement, full?: { panorama: HTMLImageElement; clouds: HTMLImageElement }): FlightRenderer {
  if (full) return rigPanorama(image, full.panorama, full.clouds)
  const w = image.naturalWidth, h = image.naturalHeight
  const move = flightMotion(w,h)
  const sky = flightSky()
  const skin = eyelids()
  const sheet = surface(w,h)
  const stage = sheet.getContext('2d', { willReadFrequently: true })!
  let last = ''
  let source: ImageData
  let hair: ReturnType<typeof flightHair> | undefined
  let portrait: HTMLCanvasElement
  return (ctx, time, options, tone, shot, look, width, height) => {
    const key = [tone.name,look.light,look.warmth].join('-')
    if (last !== key) {
      portrait = flightPortrait(image,tone,look)
    }
    // 发丝停住时直接使用原画像素。分离发束只改动动画的工作副本。
    if (last !== key || !!hair !== !!options.breeze) {
      source = portrait.getContext('2d')!.getImageData(0,0,w,h)
      hair = options.breeze ? flightHair(source) : undefined
      last = key
    }
    const pose = flightPose(time,options,look.hat)
    if (!options.breeze && !options.breathing && !look.hat) stage.drawImage(portrait,0,0)
    else stage.putImageData(move(source,pose),0,0)
    sky(portrait,stage,time,look.sky)
    brimLight(stage,pose)
    hair?.(stage,pose)
    drawFlightEyes(stage,pose,skin,portrait)
    const view = flightView({ width, height }, shot, look.crop)
    ctx.drawImage(sheet, view.x, view.y, view.w, view.h)
  }
}
