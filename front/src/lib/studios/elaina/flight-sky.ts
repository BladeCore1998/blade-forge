type Context = CanvasRenderingContext2D
const tau = Math.PI * 2

function layer(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

// 水彩云边由相连的圆弧和三种尺度的起伏构成。左右端取样相同，整片云可以匀速穿过画面。
function cloudBank() {
  const width = 512, height = 224
  const ctx = layer(width, height)
  const pixels = ctx.createImageData(width, height)
  const data = pixels.data
  const lobes = [[4,130,53],[49,116,36],[129,114,87],[197,117,53],
    [248,142,46],[311,134,38],[354,130,48],[410,119,65],[468,130,39]]
  for (let x = 0; x < width; x++) {
    let edge = height
    for (const [cx, cy, r] of lobes) {
      const dx = Math.min(Math.abs(x-cx), width-Math.abs(x-cx))
      if (dx < r) edge = Math.min(edge, cy-Math.sqrt(r*r-dx*dx))
    }
    const u = x*tau/width
    edge += Math.sin(25*u)*1.36 + Math.cos(53*u)*.71 + Math.sin(141*u)*.38
    for (let y = 0; y < height; y++) {
      const i = (y*width+x)*4
      const d = y-edge
      const curl = Math.sin(5*u+y*.084)+.4*Math.sin(13*u+y*.12)+.26*Math.sin(27*u-y*.17)
      const shade = Math.max(0,Math.min(1,(d+10*curl)/73))
      const rim = Math.max(0,1-Math.abs(d-9)/18)
      data[i] = 254-55*shade+rim*21
      data[i+1] = 252-46*shade+rim*4
      data[i+2] = 255-14*shade
      data[i+3] = 255*Math.min(1,Math.max(0,(d+5+curl*2)/9))*Math.min(1,(height-y)/100)
    }
  }
  ctx.putImageData(pixels,0,0)
  return ctx.canvas
}

// 从原画取出白鸟身体与前后翅。翅根与肩部有重叠，收翅时仍然连在身体上。
function gulls(art: HTMLCanvasElement) {
  const cut = (path: string, x: number, y: number, w: number, h: number) => {
    const ctx = layer(w,h)
    ctx.translate(-x,-y)
    ctx.filter = 'blur(1px)'
    ctx.fill(new Path2D(path))
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'source-in'
    ctx.drawImage(art,0,0)
    return (stage: Context) => stage.drawImage(ctx.canvas,x,y)
  }
  const tail = cut('M6 627Q13 612 59 607L76 585L119 570Q133 543 150 546Q178 558 165 571Q152 575 140 584Q98 630 80 622Q30 674 10 647Z',0,540,178,125)
  const back = cut('M91 564Q106 507 157 494L196 481Q208 478 198 491L143 554L115 582Z',84,472,125,116)
  const wing = cut('M63 607Q26 563 19 544L6 454Q9 438 37 468Q79 510 116 576Q103 591 63 607Z',0,440,122,173)
  const dove = cut('M198 436Q218 433 236 445Q281 425 324 434Q356 441 295 456Q311 464 311 473L263 469L231 460L201 458Z',192,423,150,56)
  const tip = cut('M231 456Q244 439 271 461Q300 485 319 517Q272 506 257 491Z',225,438,101,85)
  return (ctx: Context, t: number, air: number) => {
    ctx.save()
    ctx.translate(air*(16+19*Math.sin(t+.37)), air*(-21+16*Math.sin(t*2+.31)))
    ctx.translate(94,586)
    ctx.rotate(air*(.054*Math.cos(t*2+.31)-.022))
    ctx.translate(-94,-586)
    // 上拍较慢，偶尔滑翔。前后翅投影方向相反，躯干只随飞行轨迹倾斜。
    const beat = air*(.5-.5*Math.cos(t*5+.43))*(.61+.39*Math.cos(t*2))
    ctx.save()
    ctx.translate(115,563)
    ctx.transform(1,beat*.22,-beat*.19,1-beat*.36,0,0)
    ctx.translate(-115,-563)
    back(ctx)
    ctx.restore()
    tail(ctx)
    ctx.save()
    ctx.translate(93,582)
    ctx.transform(1,-beat*.15,beat*.17,1-beat*.42,0,0)
    ctx.translate(-93,-582)
    wing(ctx)
    ctx.restore()
    ctx.restore()

    ctx.save()
    ctx.translate(air*(19*Math.sin(t+.96)+10),air*(11*Math.cos(t*2+.9)-25))
    ctx.translate(259,456)
    ctx.rotate(air*.085*Math.cos(t+2))
    ctx.translate(-259,-456)
    dove(ctx)
    const fold = air*(.5-.5*Math.sin(6*t))*(.65+.35*Math.sin(t))
    ctx.translate(252,458)
    ctx.transform(1,-.13*fold,.31*fold,1-.31*fold,0,0)
    ctx.translate(-252,-458)
    tip(ctx)
    ctx.restore()
    ctx.restore()
  }
}

export function flightSky() {
  const clouds = cloudBank()
  const sky = layer(480,990)
  const mask = layer(sky.canvas.width,sky.canvas.height)
  // 羽化边界在帽檐、发尾和膝盖外侧。原画上的两只鸟都落在完全不透明的区域内。
  mask.filter = 'blur(7px)'
  mask.fill(new Path2D('M-40 -30L106 -30L100 89L250 161L314 192L149 203Q231 356 448 448L393 470L345 497L326 574Q235 615 171 694L122 787L96 891L124 964L-37 963Z'))
  const tone = sky.createLinearGradient(12,120,284,840)
  tone.addColorStop(0,'#fffcfa')
  tone.addColorStop(.34,'#a8d3fc')
  tone.addColorStop(.62,'#c2ccf6')
  tone.addColorStop(1,'#fff0fa')
  const sun = sky.createRadialGradient(20,128,34,20,128,424)
  sun.addColorStop(0,'#fffffe')
  sun.addColorStop(.56,'#fff9fc8c')
  sun.addColorStop(1,'#fff6fe00')
  const sunlight = layer(480,584)
  sunlight.fillStyle = sun
  sunlight.fillRect(0,0,480,584)
  const rays = layer(520,820)
  rays.translate(240,0)
  for (const [s,w,a] of [[-.32,48,.37],[-.16,16,.31],[.17,63,.46],[.33,14,.32]]) {
    rays.save()
    rays.rotate(s)
    const glow = rays.createLinearGradient(-w,0,w,0)
    glow.addColorStop(0,'#fffdf900')
    glow.addColorStop(.5,'#fffdfa')
    glow.addColorStop(1,'#fffdf900')
    rays.fillStyle = glow
    rays.globalAlpha = a
    rays.fillRect(-w,0,2*w,880)
    rays.restore()
  }
  let last: HTMLCanvasElement | undefined
  let birds: ReturnType<typeof gulls>
  function bank(ctx: Context, t: number, x: number, y: number, w: number, h: number, span: number, opacity: number) {
    ctx.globalAlpha = opacity
    const start = x + (t-1)*w
    for (let left = start; left < span; left += w) ctx.drawImage(clouds,Math.round(left),y,w,h)
    ctx.globalAlpha = 1
  }
  function draw(art: HTMLCanvasElement, ctx: Context, time: number, strength: number) {
    if (!strength) return
    if (last !== art) {
      birds = gulls(art)
      last = art
    }
    const phase = time%8/8, t = phase*tau
    const air = strength/100
    sky.fillStyle = tone
    sky.fillRect(0,0,514,990)
    bank(sky,phase,-85,309,246,109,514,.29*air)
    bank(sky,phase,-34,434,319,134,514,.6*air)
    bank(sky,phase,-196,535,468,222,514,air)
    bank(sky,phase,-101,659,524,262,514,air)
    bank(sky,phase,-220,792,580,275,514,air)
    sky.drawImage(sunlight.canvas,0,0)
    sky.save()
    sky.translate(69,53)
    sky.rotate(-.31+.041*air*Math.sin(t))
    sky.globalAlpha = air
    sky.drawImage(rays.canvas,-240,0)
    sky.restore()
    birds(sky,t,air)
    // 逆光中的微尘沿同一方向掠过，在折返接缝前淡出。
    sky.fillStyle = '#fffef8'
    for (let i=0; i<36; i++) {
      const u = (phase+i*.618034)%1
      const x = (i*163%470)-78+u*(138+i%4*48)
      const y = 218+i*109%632-73*u+6*Math.sin(t*2+i)
      sky.globalAlpha = air*Math.sin(u*Math.PI)**2
      sky.beginPath()
      sky.arc(x,y,.9+(i%5)*.41,0,tau)
      sky.fill()
    }
    sky.globalAlpha = 1
    sky.save()
    sky.globalCompositeOperation = 'destination-in'
    sky.drawImage(mask.canvas,0,0)
    sky.restore()
    ctx.drawImage(sky.canvas,0,0)
  }
  return draw
}
