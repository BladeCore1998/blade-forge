import type { FlightPose } from './flight-wind'
import { hatRig } from './flight-hat'
import { flightParts } from './flight-parts'

// 每束发丝有独立的受风方向、固定端、幅度和延迟。羽化选区使边缘和遮挡处共用位移。
type Lock = [name: string, axis: 'x' | 'y', root: number, tip: number, range: number, lag: number]
const locks: Lock[] = [
  ['左后飘发','y',490,179,25,.23], ['左后细卷','y',259,129,18,.65],
  ['左后内束','y',497,283,16,.21], ['左侧飞发','y',716,605,11,.12],
  ['领前细丝','x',600,700,10,.42], ['胸前辫尾','y',737,462,25,.31],
  ['右后长发','x',760,1168,25,.46], ['右侧鬓发','x',510,781,13,.11],
  ['右侧细弧','y',743,835,15,.31], ['右后飞发','x',490,751,16,.48],
  ['右后卷发','x',748,1094,16,.74], ['中央刘海','x',282,385,7.5,.03],
  ['左侧刘海','x',305,435,10,.06], ['右侧刘海','x',293,397,6,.01],
  ['金色领结','y',910,700,3.6,-1],
]

const clamp = (x: number) => Math.min(1,Math.max(0,x))

// 每个控制点记录发束的权重。绘制时连续插值相邻点，避免手指与发丝交叠处断开。
export function flightMotion(width: number, height: number) {
  const spacing = 8
  const columns = Math.ceil(width/spacing)+1, rows = Math.ceil(height/spacing)+1
  const scratch = document.createElement('canvas')
  scratch.width = columns
  scratch.height = rows
  const ctx = scratch.getContext('2d',{ willReadFrequently: true })!
  const nodes = columns*rows
  const hat = hatRig(columns,rows,spacing)
  const weight = new Float32Array(nodes)
  const influences: { node: number; horizontal: boolean; strength: number; phase: number }[] = []
  ctx.scale(1/spacing,1/spacing)
  for (const [name,axis,root,tip,range,lag] of locks) {
    const outline = flightParts.find(([,part]) => part === name)![2]
    ctx.clearRect(0,0,columns*spacing,rows*spacing)
    ctx.filter = 'blur(' + (range > 8 ? 1.9 : 1.1) + 'px)'
    const shape = new Path2D(outline)
    ctx.fill(shape)
    ctx.lineWidth = range > 8 ? 15 : 6
    ctx.stroke(shape)
    const alpha = ctx.getImageData(0,0,columns,rows).data
    for (let i=0; i<nodes; i++) {
      const a = alpha[i*4+3]
      if (!a) continue
      const x = i%columns*spacing, y = Math.floor(i/columns)*spacing
      const face = clamp(Math.max(739-x,x-974,401-y,y-606)/43)
      const hand = clamp(Math.max(513-x,x-664,424-y,y-628)/53)
      const leg = clamp(Math.max(212-x,x-428,766-y)/68)
      // 左后发靠近白鸟。约束羽化区域，关闭云海动效时背景也不会被风拉动。
      const sky = clamp(Math.max(x-322,y+.68*x-788)/37)
      const along = clamp(((axis === 'x' ? y : x)-root)/(tip-root))
      const envelope = Math.min(1,a/185)*clamp((width-x-8)/40)*face*hand*leg*sky
      if (!envelope || !along) continue
      const strength = range*along*(1.5-.5*along)*envelope
      weight[i] += envelope
      const delay = name.endsWith('刘海') ? .28 : .86
      influences.push({ node: i, horizontal: axis==='x', strength, phase: lag<0 ? -1 : Math.round((lag+delay*along)*64) })
    }
  }
  for (const part of influences) part.strength /= Math.max(1,weight[part.node])
  for (const node of hat.nodes) weight[node] = 1
  const shifts = new Float32Array(129)
  return flightMesh<FlightPose>(width, height, spacing, weight, (mx, my, pose) => {
    for (let i=0;i<shifts.length;i++) shifts[i] = pose.air(i/64)
    hat.bend(mx,my,pose)
    for (const { node,horizontal,strength,phase } of influences) {
      const field = horizontal ? mx : my
      field[node] -= strength*(phase < 0 ? pose.chest : shifts[phase])
    }
  })
}

// 两张画稿共用双线性采样。只重算有动作的网格，固定区域直接沿用原画像素。
export function flightMesh<T>(
  width: number, height: number, spacing: number, weight: Float32Array,
  bend: (mx: Float32Array, my: Float32Array, pose: T) => void,
) {
  const columns = Math.ceil(width/spacing)+1, nodes = weight.length
  const active: number[] = []
  for (let i=0; i<nodes-columns; i++) {
    if (i%columns===columns-1) continue
    if (weight[i] || weight[i+1] || weight[i+columns] || weight[i+columns+1]) active.push(i)
  }
  const frame = new ImageData(width,height)
  const output = new Uint32Array(frame.data.buffer)
  const mx = new Float32Array(nodes), my = new Float32Array(nodes)
  let last: ImageData | undefined
  return (art: ImageData, pose: T) => {
    const source = new Uint32Array(art.data.buffer)
    if (last !== art) { output.set(source); last = art }
    mx.fill(0)
    my.fill(0)
    bend(mx,my,pose)
    for (const i of active) {
      const col = i%columns*spacing, row = Math.floor(i/columns)*spacing
      for (let y=0; y<spacing; y++) {
        const t = y/spacing
        let dx = mx[i]*(1-t)+mx[i+columns]*t
        let dy = my[i]*(1-t)+my[i+columns]*t
        const sx = (mx[i+1]*(1-t)+mx[i+columns+1]*t-dx)/spacing
        const sy = (my[i+1]*(1-t)+my[i+columns+1]*t-dy)/spacing
        let to = (row+y)*width + col
        // 大多数网格只沿一个方向运动，只需读取相邻两个像素。
        if ((!dx && !sx) || (!dy && !sy)) {
          const horizontal = !dy && !sy
          const step = horizontal ? 1 : width
          // 逐行积分 16 位小数位移，颜色插值使用其中的高 8 位。
          const ds = Math.round((horizontal ? sx : sy)*65536)
          let delta = Math.round((horizontal ? dx : dy)*65536)+128
          for (let x=0; x<spacing; x++,to++,delta+=ds) {
            const at = to+(delta>>16)*step
            output[to] = mix(source[at],source[at+step],(delta>>8)&255)
          }
          continue
        }
        for (let x=0; x<spacing; x++,to++,dx+=sx,dy+=sy) {
          const u = Math.floor(dx), v = Math.floor(dy), at = to+u+v*width
          const fx = Math.round((dx-u)*256), fy = Math.round((dy-v)*256)
          const top = mix(source[at],source[at+1],fx)
          output[to] = fy ? mix(top,mix(source[at+width],source[at+width+1],fx),fy) : top
        }
      }
    }
    return frame
  }
}

// 红蓝、绿和透明度两两打包，四个通道共享相同的定点插值精度。
function mix(a: number,b: number,t: number) {
  const rb = Math.imul(a&0xff00ff,256-t) + Math.imul(b&0xff00ff,t)
  const ga = Math.imul((a>>>8)&0xff00ff,256-t) + Math.imul((b>>>8)&0xff00ff,t)
  return (rb>>>8 & 0xff00ff) | (ga & 0xff00ff00)
}
