import type { FlightPose } from './flight-wind'

function ease(value: number) {
  const u = Math.max(0,Math.min(value,1))
  return u*u*(3-2*u)
}

// 宽檐像一片软布。手指接触的位置和头顶固定，外缘的两处翘角先后受力。
// 每个网格点只保存一次权重。向图像边界逐渐收回法向位移，避免露出空白。
export function hatRig(columns: number, rows: number, spacing: number) {
  const brim: { node: number; lift: number; curl: number }[] = []
  const crown: { node: number; tip: number; band: number; rim: number }[] = []
  for (let j=0; j<rows; j++) {
    const y = j*spacing
    if (y>568) break
    for (let i=0; i<columns; i++) {
      const x = i*spacing, node = j*columns+i
      if (x<665) {
        const free = ease((664-x)/480)*ease((x-82)/68)*ease(y/62)
        const margin = ease((Math.min(475,135+.83*x)-y)/53)*ease((606-x)/92)
        const curl = ease((495-x)/280)*ease((y-75)/174)
        const weight = free*margin
        if (weight) brim.push({ node, lift: 23*weight*(1-curl), curl: 32*weight*curl })
      } else {
        const tip = ease((x-940)/218)*ease((270-y)/169)
        const band = ease((x-742)/161)*ease((1184-x)/90)*ease((272-y)/122)
        const rim = ease((x-841)/350)*ease((y-132)/160)*ease((Math.min(548,x*.82-410)-y)/61)
        if (tip || band || rim) crown.push({
          node, tip: tip*ease(y/62), band: band*ease(y/62), rim,
        })
      }
    }
  }
  return {
    nodes: [...brim,...crown].map(p=>p.node),
    bend(mx: Float32Array, my: Float32Array, pose: FlightPose) {
      for (const { node,lift,curl } of brim) my[node] += lift*pose.brim+curl*pose.edge
      for (const { node,tip,band,rim } of crown) {
        my[node] += 14*tip*pose.crown + 6*band*pose.band - 9*rim*pose.brim
        mx[node] += 5*band*pose.band
      }
    },
  }
}

// 帽里受光沿折痕移动。光斑只落在粉色内衬上，脸和眼睛沿用原画光照。
export function brimLight(ctx: CanvasRenderingContext2D, pose: FlightPose) {
  if (!pose.brim && !pose.edge) return
  ctx.save()
  ctx.translate(496+pose.edge*37,223-29*pose.brim)
  ctx.rotate(.71+.07*pose.brim)
  ctx.scale(.78,.41)
  const light = ctx.createRadialGradient(0,0,1,0,0,201)
  light.addColorStop(0,'#ffe0bd')
  light.addColorStop(1,'#ffcbe000')
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = Math.min(.35,Math.abs(pose.brim*.19+pose.edge*.12))
  ctx.fillStyle = light
  ctx.fillRect(-201,-201,402,402)
  ctx.restore()
}
