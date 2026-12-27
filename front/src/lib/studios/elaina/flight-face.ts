import { pens } from '../traveler/ink'
import type { VoyagePose } from './voyage-motion'

// 上眼睑覆盖原画时只需一块局部肤色贴图，发梢和眉毛留在选区之外。
export function eyelids() {
  const layer = document.createElement('canvas')
  layer.width = 255
  layer.height = 124
  const ctx = layer.getContext('2d')!
  ctx.translate(-729,-385)
  const { fill, grad, blush } = pens(ctx)
  ctx.filter = 'blur(2.6px)'
  fill('M856 420Q873 386 920 397L937 409L969 419L975 434L958 474L881 477L856 451Z',
    grad(860,440,972,440,'#ffeede','#ffeada','#ffebde','#fedfd5','#f9b7aa'))
  fill('M741 448L763 439L787 429Q798 448 811 461L811 493L778 500L749 477Z',
    grad(746,456,810,472,'#d39686','#ffd8c2','#ffebd9','#fff0e0'))
  ctx.filter = 'none'
  blush(925,425,46,16,'#e48c6e3e')
  blush(778,459,28,16,'#e48c6e39')
  return layer
}

export function flightLids(ctx: CanvasRenderingContext2D, pose: VoyagePose, skin: HTMLCanvasElement) {
  const { fill, line, grad } = pens(ctx)
  for (const right of [false,true]) {
    const shut = right ? pose.right : pose.left
    if (shut < .012) continue
    const k = (a: number,b: number) => a*(1-shut)+b*shut
    const outer = right ? k(429,449) : k(460,474)
    const lid = right
      ? `M869 ${k(432,456)}C890 ${k(411,471)} 930 ${k(403,468)} 961 ${outer}`
      : `M805 ${k(469,481)}C793 ${k(442,492)} 773 ${k(433,487)} 753 ${outer}`
    ctx.save()
    ctx.globalAlpha = Math.min(1,shut * 6)
    ctx.beginPath()
    ctx.rect(right?841:731,385,right?142:101,124)
    ctx.clip()
    ctx.save()
    const eye = new Path2D(lid + (right
      ? `C953 ${k(466,468)} 900 ${k(492,471)} 869 ${k(432,456)}Z`
      : `C773 ${k(496,487)} 793 ${k(509,492)} 805 ${k(469,481)}Z`))
    if (shut < .8) {
      eye.rect(729,385,255,124)
      ctx.clip(eye,'evenodd')
    }
    ctx.drawImage(skin,729,385)
    ctx.restore()
    const ink = right ? grad(868,449,965,450,'#ae6052','#49233c','#221333','#744139')
      : grad(807,475,749,472,'#ad6552','#46223e','#301630','#7f443b')
    const lash = right
      ? `Q967 ${outer-1} 972 ${outer-6}Q963 ${outer+5} 948 ${outer+6.7}C931 ${k(398,461)} 893 ${k(405,468)} 869 ${k(432,456)}Z`
      : `Q746 ${outer-1} 742 ${outer-6}Q747 ${outer+3} 761 ${outer+4}C774 ${k(428,483)} 793 ${k(439,490)} 805 ${k(469,481)}Z`
    fill(lid+lash,ink)
    line(lid,ink,1.3+.75*shut)
    if (right) fill(`M944 ${outer+5}Q960 ${outer} 961 ${outer-7}Q961 ${outer} 955 ${outer+4}Z`,ink)
    else fill(`M767 ${outer+5}Q754 ${outer} 751 ${outer-6}Q751 ${outer} 758 ${outer+4}Z`,ink)
    ctx.translate(0,-7)
    line(lid,'#ae64564a',1.1)
    ctx.restore()
  }
}

export function drawFlightEyes(stage: CanvasRenderingContext2D, pose: VoyagePose, skin: HTMLCanvasElement,
  portrait: HTMLCanvasElement, x = 0, y = 0,
) {
  flightLids(stage,pose,skin)
  if (pose.left > .012 || pose.right > .012) {
    // 刘海在眼睑前方，闭眼时也保留穿过睫线的发梢。
    stage.save()
    stage.clip(new Path2D('M739 437L749 432Q742 455 747 479L739 474Z M778 431L800 427L838 473Q808 465 793 437Z'))
    stage.drawImage(portrait,730-x,375-y,180,112,730,375,180,112)
    stage.restore()
    // 睫线穿过这根细刘海。闭眼时只补回银色发丝，避免把原图里的深色睫毛也贴回来。
    if (pose.right > .012) {
      stage.save()
      stage.globalAlpha = Math.min(1,pose.right*6)
      stage.fillStyle = '#b6a3b9'
      stage.fill(new Path2D('M876 387Q877 404 889 424Q881 406 880 387Z'))
      stage.restore()
    }
  }
}
