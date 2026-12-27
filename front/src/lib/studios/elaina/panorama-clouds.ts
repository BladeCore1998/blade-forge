import { surface } from './flight-color'
import { panorama } from './flight-view'

type Context = CanvasRenderingContext2D
const {width:w,height:h} = panorama

// 两侧云塔用软边接入，人物附近沿发尾、膝盖与裙边让出遮挡关系。
function cloudMask() {
  const mask = surface(w,h).getContext('2d',{willReadFrequently:true})!
  // 远处保留画中的天际线。雾带沿左下至右上的云脊分界。
  mask.filter = 'blur(31px)'
  mask.fill(new Path2D('M-110 493L268 489L360 433L519 446L592 611L746 605L845 884L1071 852L1364 854L1466 515L1776 336V1030H-110Z'))
  mask.filter = 'blur(9px)'
  mask.fill(new Path2D('M-45 488L363 452L556 494L571 577L647 576L671 562L752 568L782 718L823 765L838 859L1061 920L1723 909V983H-45Z'))
  mask.filter = 'blur(3px)'
  mask.fill(new Path2D('M0 516L340 485L546 526L556 581L640 582L659 532L773 532L782 704L814 739L817 793L806 834L748 849L644 861L422 824L0 865Z'))
  return mask.canvas
}

// 两张同向错开半周期的云海在速度不变时交替接续，循环末尾没有倒放或突然跳回。
function current(ctx: Context, clouds: HTMLCanvasElement, cycle: number, speed: number) {
  const u = cycle%1, v = (cycle+.5)%1
  const draw = (p: number) => ctx.drawImage(clouds,(p-1)*speed,-p*speed*.19,clouds.width+.5,clouds.height+.5)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,255,w,h-255)
  ctx.clip()
  ctx.globalCompositeOperation = 'destination-over'
  if (speed) {
    ctx.globalAlpha = .5+.5*Math.cos(2*Math.PI*u)
    draw(v)
  }
  ctx.globalAlpha = 1
  draw(u)
  ctx.restore()
}

// 保留云团内部的冷暖层次，边缘按天空和云顶的亮度差自然散开。
function wisp(clouds: HTMLCanvasElement, x: number,y: number,width: number,height: number) {
  const tissue = surface(width,height).getContext('2d',{willReadFrequently:true})!
  tissue.drawImage(clouds,-x,-y)
  const pixels = tissue.getImageData(0,0,width,height)
  const d = pixels.data
  for (let i=0; i<d.length; i+=4) {
    const u = (i/4%width)/width, v = Math.floor(i/4/width)/height
    const rim = Math.min(1,Math.max(0,(d[i]*.6+d[i+1]*.4-162)/84))
    const falloff = Math.sin(u*Math.PI)*Math.sin(v*Math.PI)
    d[i+3] = 255*rim*rim*falloff*falloff
  }
  tissue.putImageData(pixels,0,0)
  return tissue.canvas
}

export function cloudLayers(clouds: HTMLCanvasElement, art: HTMLCanvasElement) {
  // 在网格中保留一次性算好的透明度。帧内只在人物后面画云，无需整幅中间画布。
  const cut = art.getContext('2d')!
  cut.save()
  cut.globalCompositeOperation = 'destination-out'
  cut.drawImage(cloudMask(),0,0)
  cut.restore()
  const foreground = cut.getImageData(0,0,w,h)
  const puffs = [wisp(clouds,260,465,670,221),wisp(clouds,50,629,895,301),
    wisp(clouds,977,487,649,295)]
  let bank = clouds, last = 0
  function behind(ctx: Context, phase: number, sky: number) {
    const speed = sky*264
    if (speed !== last) {
      bank = surface(w+Math.ceil(speed),h+Math.ceil(speed*.19))
      bank.getContext('2d',{willReadFrequently:true})!.drawImage(clouds,0,0,bank.width,bank.height)
      last = speed
    }
    current(ctx,bank,phase/(Math.PI*2),speed)
  }
  function inFront(ctx: Context, phase: number, sky: number) {
    if (!sky) return
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    for (const [id,lag,y,span,depth,opacity] of [[0,.1,882,1050,262,.77],[2,.58,911,1300,327,.84],
      [1,.85,709,675,122,.52],[0,.34,783,530,94,.53],[2,.69,648,425,87,.31]]) {
      const p = (phase/(Math.PI*2)+lag)%1
      ctx.save()
      ctx.translate(-span*.5+(w+span)*p,y+118*(.5-p))
      ctx.rotate(-.13)
      ctx.globalAlpha = opacity*sky
      ctx.drawImage(puffs[id],-span/2,-depth/2,span,depth)
      ctx.restore()
    }
    ctx.restore()
  }
  return {foreground,behind,inFront}
}
