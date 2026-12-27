import { flightView, panorama } from './flight-view'
import { flightPortrait, surface } from './flight-color'
import { drawFlightEyes, eyelids } from './flight-face'
import { flightPose, type FlightPose } from './flight-wind'
import { panoramaMotion } from './panorama-motion'
import { ridePose, ridingLayers } from './flight-ride'
import { cloudLayers } from './panorama-clouds'
import type { FlightRenderer } from './flight'

type Context = CanvasRenderingContext2D
const { width: w, height: h } = panorama
const face = { x: 720, y: 372, w: 272, h: 216 }

// 双眼对准横幅上的 (949,334) 和 (1006,322)。保留竖画原来的眼睛、睫毛和笑容，
// 过渡仅落在脸颊和额前，银发、下颌线和帽檐直接采用连续的横幅线稿。
function expression() {
  const skin = eyelids()
  const { x, y, w, h } = face
  const mask = surface(w,h).getContext('2d')!
  mask.translate(-x,-y)
  mask.filter = 'blur(4px)'
  mask.fill(new Path2D('M737 444L778 416L803 427L842 443L867 402L914 388L973 414L975 450L948 501L908 536L873 568L826 571L772 523L752 482Z'))
  const layer = surface(w,h).getContext('2d')!
  layer.translate(-x,-y)
  return (ctx: Context, portrait: HTMLCanvasElement, pose: FlightPose, view: ReturnType<typeof flightView>) => {
    layer.drawImage(portrait,x,y)
    drawFlightEyes(layer,pose,skin,portrait,x,y)
    layer.save()
    layer.globalCompositeOperation = 'destination-in'
    layer.drawImage(mask.canvas,x,y)
    layer.restore()
    const scale = view.w / panorama.width
    ctx.save()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(layer.canvas,view.x+(613.4+x*.428)*scale,view.y+(133.1+y*.428)*scale,
      w*.428*scale,h*.428*scale)
    ctx.restore()
  }
}

// 沿左上角的日光移动光束和微尘。近处的水汽从靴子下方掠过，远处的云影移动较慢。
function atmosphere(ctx: Context, phase: number, sky: number) {
  if (!sky) return
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.translate(270,80)
  ctx.rotate(-.64+.054*Math.sin(phase))
  for (const [offset,width,angle] of [[-34,46,.26],[4,15,-.15],[56,86,-.38]]) {
    ctx.save()
    ctx.rotate(angle)
    ctx.translate(offset,0)
    ctx.scale(width,736)
    const beam = ctx.createRadialGradient(0,0,0,0,0,1)
    beam.addColorStop(0,'#fff8e7')
    beam.addColorStop(1,'#fffbea00')
    ctx.fillStyle = beam
    ctx.globalAlpha = sky*(.085+.04*Math.sin(phase*2+angle))
    ctx.fillRect(-1,0,2,1)
    ctx.restore()
  }
  ctx.restore()

  ctx.save()
  ctx.fillStyle = '#fffef6'
  for (let i=0; i<50; i++) {
    const u = (phase/(2*Math.PI) + i*.618034)%1
    const x = (i*263%1780)-208 + (240+i%3*102)*u
    const y = 74 + (i*117%854) - 58*u + Math.cos(phase*2+i)*6
    if (x>737 && x<1128 && y>247 && y<752) continue
    ctx.globalAlpha = sky*.8*Math.sin(u*Math.PI)**2
    ctx.beginPath()
    ctx.arc(x,y,.65+(i%5)*.31,0,2*Math.PI)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'screen'
  for (const [x,y,span,height,lag] of [[1185,797,365,35,.1],[323,851,423,57,.6],[1540,571,297,24,.4]]) {
    const u = (phase/(2*Math.PI) + lag)%1
    ctx.save()
    ctx.translate(x+(u-.5)*870,y+(u-.5)*-201)
    ctx.rotate(-.23)
    ctx.scale(span,height)
    const mist = ctx.createRadialGradient(0,0,0,0,0,1)
    mist.addColorStop(0,'#fffaff')
    mist.addColorStop(1,'#fffaff00')
    ctx.globalAlpha = .32*sky*Math.sin(u*Math.PI)**2
    ctx.fillStyle = mist
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  ctx.restore()
}

function project(ctx: Context, stage: Context, view: ReturnType<typeof flightView>, width: number, height: number) {
  const sheet = stage.canvas
  const {x,y,w:vw,h:vh} = view
  const scale = vw / w
  if (vw < width-.01) {
    // 超宽屏只向外延伸远景，中央人物、魔女帽与两只靴子始终保持等比。
    const left = Math.round(x+354*scale), right = Math.round(x+1416*scale)
    ctx.drawImage(sheet,0,0,354,h,0,y,left+1,vh)
    ctx.drawImage(sheet,1416,0,w-1416,h,right-1,y,width-right+1,vh)
    ctx.drawImage(sheet,354,0,1062,h,left,y,right-left,vh)
    return
  }
  if (vh < height-.01) {
    // 长屏上下只续接画稿自身的高空与云海，接合带在帽尖上方、靴底下方。
    const margin = 96*scale
    const span = y+margin
    // 日光和远空的取样范围都避开帽檐与鸟翼。拖到日光入镜时平滑过渡到蓝天。
    const sun = Math.max(0, Math.min(1, (-x/scale-258)/179))
    if (sun < 1) {
      const sw = Math.min(405,192*width/span), sh = sw*span/width
      ctx.drawImage(sheet,1188,192-sh,sw,sh,0,0,width,span)
    }
    if (sun > 0) {
      const sw = Math.min(594,214*width/span), sh = sw*span/width
      const sx = Math.min(594-sw,270-sw*.4)
      ctx.save()
      ctx.globalAlpha = sun
      ctx.drawImage(sheet,sx,214-sh,sw,sh,0,0,width,span)
      ctx.restore()
    }
    const cloudW = Math.min(314,298*width/span), cloudH = cloudW*span/width
    ctx.drawImage(sheet,1358,737-cloudH,cloudW,cloudH,0,height-span,width,span)
    stage.save()
    stage.globalCompositeOperation = 'destination-in'
    const alpha = stage.createLinearGradient(0,0,0,h)
    const edge = margin/vh
    for (const [t,color] of [[0,'#0000'],[.25,'#0003'],[.75,'#000c'],[1,'#000']] as const) {
      alpha.addColorStop(t*edge,color)
      alpha.addColorStop(1-t*edge,color)
    }
    stage.fillStyle = alpha
    stage.fillRect(0,0,w,h)
    stage.restore()
  }
  ctx.drawImage(sheet,x,y,vw,vh)
}

export function rigPanorama(original: HTMLImageElement, artwork: HTMLImageElement, skyArt: HTMLImageElement): FlightRenderer {
  const move = panoramaMotion()
  const drawFace = expression()
  const stage = surface(w,h).getContext('2d',{willReadFrequently:true})!
  let lighting = '', iris = ''
  let source: ImageData, portrait: HTMLCanvasElement
  let rider: ReturnType<typeof ridingLayers>, clouds: ReturnType<typeof cloudLayers>
  return (ctx,time,options,tone,shot,look,width,height) => {
    const key = [look.light,look.warmth].join('-')
    if (key !== lighting) {
      const art = flightPortrait(artwork,null,look)
      source = art.getContext('2d')!.getImageData(0,0,w,h)
      rider = ridingLayers(art)
      clouds = cloudLayers(flightPortrait(skyArt,null,look),art)
    }
    if (key !== lighting || tone.name !== iris) {
      portrait = flightPortrait(original,tone,look,face)
      lighting = key
      iris = tone.name
    }
    const pose = flightPose(time,options,look.hat)
    const phase = time%8*Math.PI/4, sky = look.sky/100
    const ride = ridePose(phase,look.ride)
    const layered = sky || look.ride
    stage.putImageData(move(layered ? clouds.foreground : source,{pose,phase,sky,pitch:ride.pitch}),0,0)
    if (layered) {
      clouds.behind(stage,phase,sky)
      rider(stage,ride)
    }
    clouds.inFront(stage,phase,sky)
    atmosphere(stage,phase,sky)
    const view = flightView({width,height},shot,look.crop)
    project(ctx,stage,view,width,height)
    // 最后按输出分辨率绘制五官，放大或导出时不会先缩小再放大。
    drawFace(ctx,portrait,pose,view)
  }
}
