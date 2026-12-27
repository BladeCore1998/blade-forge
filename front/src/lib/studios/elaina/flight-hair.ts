import type { FlightPose } from './flight-wind'

// 横过前臂的两束头发在不同的深度。沿上、下轮廓裁切，根部与原画重合。
const lock = 'M359 606C340 585 337 552 370 525C394 506 426 500 456 501Q502 503 525 512L554 522L600 540L660 563L660 596L610 566L570 540L540 525Q506 507 475 506Q435 507 400 525C367 542 345 578 359 606Z'
const filament = 'M370 526C370 503 392 490 430 492C463 493 500 501 525 511'
const braid = 'M390 645Q378 615 408 584Q429 567 461 572L461 563L482 555L483 563L472 575Q484 571 495 576Q505 566 523 577L542 575L542 593L523 593L517 586Q505 591 491 583L475 580L478 600L454 605L459 580C445 585 427 605 428 620Q428 605 440 592Q393 617 390 645Z'

type Strand = { sheet: HTMLCanvasElement; x: number; y: number; reach: number; lag: number }

// 扶帽的手在鬓发后面。沿帽檐和手指的轮廓接续底色，让细发能独立掠过指尖。
function templeLock(source: ImageData) {
  const sheet = document.createElement('canvas')
  const x = 585, y = 428, w = sheet.width = 78, h = sheet.height = 112
  const ctx = sheet.getContext('2d')!
  const shape = new Path2D('M626 425Q602 451 595 482C590 507 599 523 617 536C604 519 601 496 607 470Q619 447 666 425Z')
  ctx.translate(-x,-y)
  ctx.lineWidth = 3.6
  ctx.lineJoin = 'round'
  ctx.fill(shape)
  ctx.stroke(shape)
  const sprite = ctx.getImageData(0,0,w,h)
  const { data,width } = source
  for (let j=0; j<h; j++) {
    let l = 0, r = w-1
    while (l<w && !sprite.data[(j*w+l)*4+3]) l++
    if (l===w) continue
    while (r>l && !sprite.data[(j*w+r)*4+3]) r--
    const slope = j<45 ? 0 : j<68 ? .25 : -.47
    for (let u=l; u<=r; u++) {
      const p = ((y+j)*width+x+u)*4
      const a = p+4*(l-u-2+width*Math.round((l-u-2)*slope))
      const b = p+4*(r-u+2+width*Math.round((r-u+2)*slope))
      const t = (u-l+2)/(r-l+4)
      for (let k=0;k<3;k++) {
        sprite.data[(j*w+u)*4+k] = data[p+k]
        data[p+k] = data[a+k]*(1-t)+data[b+k]*t
      }
    }
  }
  ctx.putImageData(sprite,0,0)
  return (stage: CanvasRenderingContext2D, pose: FlightPose) => {
    let prev = 0
    for (let row=0;row<h;row+=8) {
      const t = (row+8)/h
      const next = t*t*t*(18*pose.air(.15+.48*t)+3.1*pose.flutter(.27*t))
      stage.save()
      stage.transform(1,0,(next-prev)/8,1,x+prev,y+row)
      const overlap = row ? .4 : 0
      stage.drawImage(sheet,0,row-overlap,w,8+overlap,0,-overlap,w,8+overlap)
      stage.restore()
      prev = next
    }
  }
}

// 在缓存中延续被头发挡住的底色。前臂的轮廓是斜线，沿手臂方向取样才能让边缘接上。
function separate(source: ImageData, path: string, x: number, y: number, w: number, h: number,
  reach: number, lag: number): Strand {
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  const ctx = sheet.getContext('2d')!
  ctx.translate(-x,-y)
  ctx.lineJoin = 'round'
  ctx.lineWidth = path === filament ? 5 : 4
  const shape = new Path2D(path)
  if (path !== filament) ctx.fill(shape)
  ctx.stroke(shape)
  const sprite = ctx.getImageData(0,0,w,h)
  const alpha = sprite.data
  const { data, width } = source
  const blend: number[] = []
  for (let j=0; j<h; j++) {
    for (let i=0; i<w; i++) {
      const p = (j*w+i)*4
      if (!alpha[p+3]) continue
      const k = ((y+j)*width+x+i)*4
      alpha[p] = data[k]
      alpha[p+1] = data[k+1]
      alpha[p+2] = data[k+2]
      if (x+i < 535 || x+i > 602) {
        blend.push(k)
        data[k] = 248
        data[k+1] = 237
        data[k+2] = 251
        continue
      }
      const slope = x+i < 570 ? -.41 : -.23
      const offset = (dy: number) => Math.round(slope*dy)
      const inside = (dy: number) => {
        const u = i+offset(dy), v = j+dy
        return u>=0 && u<w && v>=0 && v<h && alpha[(v*w+u)*4+3]
      }
      let a = -1, b = 1
      while (inside(a)) a--
      while (inside(b)) b++
      const top = k+(a*width+offset(a))*4
      const bottom = k+(b*width+offset(b))*4
      for (let c=0; c<3; c++) {
        data[k+c] = (data[top+c]*b-data[bottom+c]*a)/(b-a)
      }
    }
  }
  // 云层与远处的发丝相接，用四周的颜色平滑过渡，避免细线在摆动后留下拖影。
  const stride = width*4
  for (let pass=0;pass<32;pass++) {
    for (const k of blend) {
      for (let n=k;n<k+3;n++) {
        data[n] = (data[n-4]+data[n+4]+data[n-stride]+data[n+stride])*.25
      }
    }
  }
  ctx.putImageData(sprite,0,0)
  return { sheet,x,y,reach,lag }
}

export function flightHair(source: ImageData) {
  const temple = templeLock(source)
  const loose = separate(source,lock,338,485,320,132,39,.16)
  const fine = separate(source,filament,360,481,169,62,6,.46)
  const plait = separate(source,braid,378,549,161,103,23,.56)
  const strands = [plait,fine,loose]
  return (ctx: CanvasRenderingContext2D, pose: FlightPose) => {
    temple(ctx,pose)
    function offset(part: Strand, pos: number) {
      const t = 1-(pos-part.x)/part.sheet.width
      const delay = part.lag+.86*t
      const flick = part===plait ? 0 : pose.flutter(delay)*t*(part===fine ? .53 : .16)
      // 穿过手腕的长束靠近固定端时减少位移，避免带走皮肤边缘的线条。
      const travel = part===loose ? t*t*t*(2-t) : t*t*(1.6-.6*t)
      return travel*part.reach*(pose.air(delay)+flick)
    }
    for (const part of strands) {
      const { sheet,x,y } = part
      const { width,height } = sheet
      // 从固定端向发梢传播，辫尾比散发慢半拍。相邻分段共用同一落点。
      let end = width, last = part===fine ? offset(loose,x+width) : 0
      while (end>0) {
        const start = Math.max(0,end-12)
        const dy = offset(part,x+start) + (part===fine ? offset(loose,x+start) : 0)
        ctx.save()
        ctx.transform(1,(last-dy)/(end-start),0,1,x+start,y+dy)
        ctx.drawImage(sheet,start,0,end-start,height,0,0,end-start,height)
        ctx.restore()
        end = start
        last = dy
      }
    }
  }
}
