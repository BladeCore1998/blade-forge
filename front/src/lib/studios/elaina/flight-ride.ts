import { surface } from './flight-color'
import { flightMesh } from './flight-motion'

type Context = CanvasRenderingContext2D
type Joint = { knee: number; ankle: number }
const smooth = (n: number) => {
  const s = Math.min(1,Math.max(0,n))
  return s*s*(3-2*s)
}

// 八秒内两阵升力。双腿有不同的摆长，脚尖略晚于小腿，扫尾跟随气流回弹。
// 所有关节都取绝对时刻，预览暂停、拖动取景、逐帧录制时的姿势相同。
export function ridePose(phase: number, amount: number) {
  const a = amount/100, t = phase
  const lift = (lag: number) => .73*Math.sin(2*t-lag)+.24*Math.sin(t+.42-lag/2)+.16*Math.sin(3*t-.74-lag)
  const swing = (lag: number) => .72*Math.sin(3*t-lag)+.27*Math.sin(2*t+.31-lag)+.12*Math.sin(5*t-1.1-lag)
  return {
    pitch: a*.032*lift(.19),
    far: { knee: a*(.109*swing(.72)+.023), ankle: a*(.134*swing(1.67)-.034*lift(.74)) },
    near: { knee: a*(.078*swing(2.16)-.018), ankle: a*(.113*swing(3.04)+.031*lift(.18)) },
    bag: a*lift(.88),
    sweep: a*(.77*lift(1.13)+.23*Math.sin(5*t-.8)),
    flick: a*(.7*Math.sin(4*t-1.35)+.3*Math.sin(7*t-.62)),
  }
}

type Ride = ReturnType<typeof ridePose>

// 反光随皮面朝向收窄，在透明图层内绘制，不越过靴面与铜扣的轮廓。
function reflection(ctx: Context, x: number, y: number, width: number, height: number, angle: number, strength: number) {
  if (strength < .002) return
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(width,height)
  const light = ctx.createRadialGradient(0,0,0,0,0,1)
  light.addColorStop(0,'#ffe9c8')
  light.addColorStop(1,'#ffe2e000')
  ctx.globalAlpha = strength
  ctx.fillStyle = light
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()
}

// 以原画轮廓建立独立的透明图层。保留边界外侧一圈的 RGB，供亚像素采样。
function cut(art: HTMLCanvasElement, x: number, y: number, w: number, h: number, path: string) {
  const mask = surface(w,h).getContext('2d',{willReadFrequently:true})!
  mask.translate(-x,-y)
  mask.fill(new Path2D(path))
  const alpha = mask.getImageData(0,0,w,h).data
  const sprite = art.getContext('2d',{willReadFrequently:true})!.getImageData(x,y,w,h)
  for (let i=3; i<alpha.length; i+=4) sprite.data[i] = alpha[i]
  return sprite
}

const farLeg = 'M685 498Q664 543 644 586Q620 642 599 695L586 701L574 731L578 729C553 768 552 789 523 792Q512 792 512 803Q512 809 535 816Q572 829 601 797L617 800L635 788L643 762L639 736L640 726L652 715L653 696L646 693Q655 678 679 646C706 612 727 594 730 550L735 498Z'
const nearLeg = 'M723 507Q729 530 728 566C728 607 744 667 748 707Q736 712 732 753L741 746L741 760Q718 814 705 801Q693 792 690 800Q682 813 693 821Q709 835 752 833Q766 831 776 822L791 827L802 820Q812 798 813 780L800 740L808 722L804 706L796 695C797 665 802 639 806 609Q810 579 798 550C792 536 788 525 792 515L786 500L722 500Z'

// 每只鞋独立绕脚踝转。膝盖上方保持原位，靴口以下是刚性的鞋，不拉长鞋跟。
function leg(art: HTMLCanvasElement, far: boolean) {
  const x0 = far ? 432 : 624, y0 = 480, width = far ? 352 : 272, height = 392
  const [kx,ky,ax,ay] = far ? [709,513,622,694] : [758,514,772,708]
  const pixels = cut(art,x0,y0,width,height,far ? farLeg : nearLeg)
  const buffer = surface(width,height).getContext('2d',{willReadFrequently:true})!
  const step = 8, cols = width/step+1
  const weights = new Float32Array(cols*(height/step+1))
  const nodes: { i: number; x: number; y: number; flex: number }[] = []
  for (let i=0; i<weights.length; i++) {
    const x = x0+i%cols*step, y = y0+Math.floor(i/cols)*step
    // 略去摆动包络以外的透明网格。
    const center = far ? 711-(y-513)*.51 : 763
    if (Math.abs(x-center) > (y<670 ? 74 : 136)) continue
    const w = smooth((y-525)/61)*smooth((y0+height-y-8)/24)*smooth((x-x0)/36)*smooth((x0+width-x)/24)
    if (!w) continue
    weights[i] = w
    nodes.push({ i,x,y,flex: smooth((y-ay+53)/55) })
  }
  const move = flightMesh<Joint>(width,height,step,weights,(mx,my,{knee,ankle})=>{
    const c = Math.cos(knee), s = Math.sin(knee)
    const ca = Math.cos(ankle)-1, sa = Math.sin(ankle)
    for (const {i,x,y,flex} of nodes) {
      // 逆着骨骼层级求取样点，先抵消膝部转动，再抵消脚踝转动。
      const u = kx+c*(x-kx)+s*(y-ky), v = ky-s*(x-kx)+c*(y-ky)
      mx[i] = weights[i]*(u-x+flex*(ca*(u-ax)+sa*(v-ay)))
      my[i] = weights[i]*(v-y+flex*(ca*(v-ay)-sa*(u-ax)))
    }
  })
  return (ctx: Context, joint: Joint) => {
    buffer.putImageData(move(pixels,joint),0,0)
    const flex = joint.knee+joint.ankle
    const toe = (far ? 558 : 728)-x0-269*joint.knee-52*joint.ankle
    const top = (far ? 786 : 798)-y0-(far ? 141 : 44)*joint.knee-47*joint.ankle
    reflection(buffer,toe+flex*56,top,11,32,.42+flex,Math.max(0,flex)*1.25)
    reflection(buffer,ax-x0-212*joint.knee-19,ay-y0+27,29,10,-.29+flex,Math.max(0,-flex)*.93)
    ctx.drawImage(buffer.canvas,x0,y0)
  }
}


// 行李到坐点间的木杆有两处被脚踝挡住。取两腿之间可见的木纹，沿杆轴补齐被挡部分。
function shaft(pixels: ImageData, art: HTMLCanvasElement) {
  const strip = art.getContext('2d',{willReadFrequently:true})!.getImageData(660,676,52,43).data
  for (let x=576; x<835; x++) {
    const u = Math.abs((x-508)%100-50)
    const top = 680+(x-660)*.158-9*smooth((641-x)/68)
    const thick = 25+17*smooth((650-x)/70)
    const blend = smooth((x-576)/12)*smooth((828-x)/27)
    for (let y=640; y<750; y++) {
      const i = 4*((y-440)*pixels.width+x)
      const v = Math.min(1,Math.max(0,(y-top)/thick))
      const sample = 4+u*.157+v*(25-u*.019)
      const row = Math.floor(sample), ratio = sample-row
      const src = (row*52+u)*4
      for (let k=0;k<3;k++) {
        const color = strip[src+k]*(1-ratio)+strip[src+208+k]*ratio
        pixels.data[i+k] += (color-pixels.data[i+k])*blend
      }
      const edge = Math.min(y-top,top+thick-y)
      pixels.data[i+3] = 255*smooth(edge+.62)*smooth((829-x)/23)
    }
  }
}

function broom(art: HTMLCanvasElement) {
  const width = 864, height = 352
  const pixels = cut(art,0,440,width,height,
    'M41 570L74 518L203 474L346 476L379 558Q401 519 451 549L519 570L524 581Q571 607 537 648Q563 635 567 652L584 659L585 701L570 701L548 700L533 697Q508 696 472 719L450 729L350 704L328 707L311 704L234 750L112 730L64 668Z')
  // 细枝之间留有透光的空隙。边缘按暖色草束和蓝紫天空的色差计算覆盖率。
  const d = pixels.data
  for (let y=460; y<760; y++) {
    for (let x=30; x<577; x++) {
      const i = ((y-440)*width+x)*4
      if (x<57 || (x<85 && (y<589 || y>628)) || (x<166 && y<512)) { d[i+3] = 0; continue }
      const rim = x<302 && (x<154 || y<563 || y>650) || x<380 && y<571
      const margin = y<534 || x<150 || y>697 && x<308 || x>350 && (y<590 || y>678 || x>513)
      if (!rim && !margin) continue
      const warmth = d[i]-d[i+2], gold = d[i]-d[i+1]
      const key = smooth(Math.max((warmth+11)/25,(gold-3)/16))
      const inside = smooth((x-105)/120)*smooth((y-515)/65)*smooth((705-y)/53)*smooth((557-x)/60)
      d[i+3] *= Math.max(key,inside)
    }
  }
  shaft(pixels,art)
  const buffer = surface(width,height).getContext('2d',{willReadFrequently:true})!
  const step = 8, cols = width/step+1
  const weights = new Float32Array(cols*(height/step+1))
  const nodes: { i: number; tail: number; fan: number; bag: number }[] = []
  for (let i=0; i<weights.length; i++) {
    const x = i%cols*step, y = 440+Math.floor(i/cols)*step
    const margin = smooth((y-450)/38)*smooth((785-y)/43)*smooth((x-14)/34)
    const tail = smooth((359-x)/287)*margin
    const bag = smooth((x-311)/56)*smooth((509-x)/66)*smooth((y-622)/103)*margin
    if (!tail && !bag) continue
    weights[i] = 1
    nodes.push({ i,tail,fan: tail*(y-609)/107,bag })
  }
  const move = flightMesh<Ride>(width,height,step,weights,(mx,my,pose) => {
    for (const {i,tail,fan,bag} of nodes) {
      my[i] = 20*tail*pose.sweep+11*fan*pose.flick+bag*pose.bag
      mx[i] = 4*fan*pose.sweep+3*bag*pose.bag
    }
  })
  return (ctx: Context, pose: Ride) => {
    buffer.putImageData(move(pixels,pose),0,0)
    reflection(buffer,375,220,9,16,.26,Math.max(0,pose.bag)*.58)
    reflection(buffer,429,240,9,16,.28,Math.max(0,pose.bag-pose.flick*.3)*.53)
    reflection(buffer,207+pose.sweep*71,139,118,33,.17,Math.max(0,pose.sweep)*.24)
    ctx.save()
    ctx.translate(912,736)
    ctx.rotate(pose.pitch)
    ctx.drawImage(buffer.canvas,-912,440-736)
    ctx.restore()
  }
}


// 小腿向前摆时露出原本被遮住的裙边。沿原来内侧阴影逐行延伸少量底色。
function behindKnees(art: HTMLCanvasElement) {
  const patch = surface(200,332).getContext('2d',{willReadFrequently:true})!
  patch.translate(-690,-524)
  // 斗篷下摆向云层淡出，鞋跟移开时从外侧续上褶皱。
  patch.drawImage(art,817,736,34,109,773,736,78,109)
  patch.globalCompositeOperation = 'destination-in'
  const hem = patch.createLinearGradient(788,757,818,830)
  hem.addColorStop(0,'#000')
  hem.addColorStop(1,'#0000')
  patch.fillStyle = hem
  patch.fillRect(772,735,80,118)
  patch.globalCompositeOperation = 'source-over'
  // 延展时避开原画中的膝弯线与靴口。靠近裙边的阴影由内向外渐深。
  for (let y=538; y<=610; y++) {
    patch.globalAlpha = smooth((y-538)/25)
    const edge = Math.min(808,Math.round(801+(y-551)*.31))
    patch.drawImage(art,edge,y,7,1,760,y,edge-753,1)
  }
  patch.globalAlpha = 1
  const shade = patch.createLinearGradient(733,653,827,641)
  shade.addColorStop(0,'#ffcfbf')
  shade.addColorStop(.21,'#e6a1a1')
  shade.addColorStop(.74,'#de989d')
  shade.addColorStop(1,'#de989d00')
  patch.fillStyle = shade
  patch.fill(new Path2D('M734 647Q736 637 759 609L805 607Q809 650 838 713L768 703L743 696Q730 669 734 647Z'))
  patch.fillStyle = '#96535f'
  patch.fill(new Path2D('M798 588Q799 601 806 617L805 611Q801 598 798 588Z'))
  patch.beginPath()
  patch.moveTo(734,647)
  patch.quadraticCurveTo(730,669,743,696)
  patch.strokeStyle = '#a46468'
  patch.lineWidth = 1
  patch.stroke()
  // 只补裙褶的可见部分，给小腿右摆留出空间。
  patch.save()
  patch.clip(new Path2D('M735 637Q721 645 735 655Q713 656 725 675Q719 682 730 687Q721 693 746 704L747 697Q732 674 735 637Z'))
  patch.drawImage(art,712,632,35,75,712,632,35,75)
  patch.restore()
  // 先铺上斗篷里侧与坐点的暗色木纹，再接回翘起的裙褶。
  const lining = patch.createLinearGradient(791,708,786,737)
  lining.addColorStop(0,'#302532')
  lining.addColorStop(.43,'#573a40')
  lining.addColorStop(.66,'#785659')
  lining.addColorStop(.86,'#443044')
  lining.addColorStop(1,'#2f2439')
  patch.fillStyle = lining
  patch.fill(new Path2D('M763 697L817 710L826 738L775 730Z'))
  const folds = patch.createLinearGradient(782,691,779,714)
  folds.addColorStop(0,'#695974')
  folds.addColorStop(.55,'#a3a2c8')
  folds.addColorStop(1,'#ded9ef')
  patch.fillStyle = folds
  const fold = new Path2D('M740 689Q752 683 760 697Q752 681 772 694L781 703Q779 690 790 694Q800 694 809 707L814 712Q804 711 790 706L767 703Q752 702 740 689Z')
  patch.fill(fold)
  patch.strokeStyle = '#634958'
  patch.stroke(fold)
  patch.fillStyle = '#e7e3ff94'
  patch.fill(new Path2D('M781 695Q787 693 796 704Q781 703 781 695 M753 689L765 699L760 698Z'))
  patch.globalCompositeOperation = 'destination-in'
  const fade = patch.createLinearGradient(806,0,821,0)
  fade.addColorStop(0,'#000')
  fade.addColorStop(1,'#0000')
  patch.fillStyle = fade
  patch.fillRect(804,690,42,57)
  return patch.canvas
}

export function ridingLayers(art: HTMLCanvasElement) {
  const tail = broom(art)
  const far = leg(art,true), near = leg(art,false)
  const under = behindKnees(art)
  return (ctx: Context, pose: Ride) => {
    tail(ctx,pose)
    ctx.drawImage(under,690,524)
    far(ctx,pose.far)
    near(ctx,pose.near)
  }
}
