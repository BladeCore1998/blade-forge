import { flightMesh } from './flight-motion'
import { panorama } from './flight-view'
import type { FlightPose } from './flight-wind'

type Frame = { pose: FlightPose; phase: number; sky: number; pitch: number }
type Force = (frame: Frame) => number

function ease(t: number) {
  const a = Math.min(1,Math.max(0,t))
  return a*a*(3-2*a)
}

// 横幅以自己的画稿坐标绑定动作。每个分区的位移沿边缘平滑衰减到零。
export function panoramaMotion() {
  const { width, height } = panorama
  const step = 8
  const cols = Math.ceil(width/step)+1, rows = Math.ceil(height/step)+1
  const weights = new Float32Array(cols*rows)
  const fields: { drive: Force; points: number[] }[] = []
  function bind(x0: number, y0: number, x1: number, y1: number, drive: Force,
    vector: (x: number, y: number) => [number, number]) {
    const points: number[] = []
    for (let y = Math.ceil(y0/step)*step; y < y1; y += step) {
      for (let x = Math.ceil(x0/step)*step; x < x1; x += step) {
        const [dx,dy] = vector(x,y)
        if (!dx && !dy) continue
        const i = y/step*cols+x/step
        weights[i] = 1
        points.push(i,dx,dy)
      }
    }
    fields.push({drive,points})
  }
  // 各发束沿弧线逐段受风。末端比根部迟半拍，靠近手腕、膝部的部分固定。
  function lock(x: number, y: number, rx: number, ry: number, angle: number,
    delay: number, dx: number, dy: number, pin?: (x: number, y: number) => number) {
    const c = Math.cos(angle), s = Math.sin(angle)
    const r = Math.max(rx,ry)
    bind(x-r,Math.max(16,y-r),x+r,y+r,({pose}) => pose.air(delay)+.19*pose.flutter(delay),(u,v) => {
      const a = (u-x)*c+(v-y)*s, b = (v-y)*c-(u-x)*s
      const w = ease(1.3*(1-(a/rx)**2-(b/ry)**2)) * (pin?.(u,v) ?? 1)
      return [dx*w,dy*w]
    })
  }
  const knee = (x: number, y: number) => ease(Math.max(439-y, 710-x-.45*(y-443))/34)
  lock(763,417,121,52,-.24,.41,1,4.6,knee)
  lock(641,457,112,110,0,1.12,3,10,knee)
  lock(630,544,75,65,0,1.49,4.1,7.6,knee)
  lock(722,350,76,56,-.32,1.35,-3,6)
  lock(805,385,47,34,0,.79,1,3.5)
  lock(891,479,92,30,0,.65,1.5,5.3)
  lock(885,338,37,18,-.87,.72,2,1.4, (x,y) => ease(Math.max(x-889,330-y)/12))
  lock(968,294,20,43,.3,.17,1.8,0)
  lock(1040,453,85,42,-.43,.35,2,3.8)
  const shoulder = (x: number, y: number) => ease((x-1058)/49)*ease((y-371)/36)
  lock(1157,452,112,63,.37,.42,-1.4,5.2,shoulder)
  lock(1270,417,98,61,-.1,1.14,3.4,9,shoulder)
  lock(1276,531,111,110,.58,1.43,6.6,11)
  lock(1160,548,79,137,.43,.94,7.8,4.8)
  lock(1073,605,92,32,-.24,1.36,2.8,7)
  lock(1355,326,75,44,-.1,1.64,1.4,4.5)
  bind(844,410,968,551,({pose})=>pose.chest,(x,y) => [0,2.5*ease(1-((x-908)/60)**2-((y-478)/67)**2)])

  // 帽顶、帽带、两片内衬和右侧卷边各有独立的固定端。
  for (const tip of [false,true]) {
    bind(556,59,937,362,({pose})=>tip ? pose.edge : pose.brim,(x,y) => {
      const a = ease((y-59)/62)*ease((360-y)/71)*ease((x-556)/58)*ease((917-x)/260)
      const lower = ease((y-166)/110)
      return [0, a*(tip ? lower*14 : (1-lower)*10)]
    })
  }
  bind(1050,103,1248,288,({pose})=>pose.crown,(x,y) => {
    const tip = ease((x-1050)/119)*ease((1248-x)/63)*ease((y-103)/44)*ease((288-y)/53)
    return [tip*2.7,tip*10]
  })
  bind(914,120,1128,295,({pose})=>pose.band,(x,y) => {
    const band = ease(1-((x-1020)/105)**2-((y-196)/70)**2)
    return [band*1.7,band*2.6]
  })
  bind(1065,222,1432,422,({pose})=>pose.edge,(x,y) => {
    const rim = ease((x-1065)/278)*ease((1432-x)/71)*ease((y-222)/59)*ease((419-y)/65)
    return [rim*2,-rim*10]
  })

  // 远鸟慢滑翔，最近的白鸟在滑翔间隙抬翅。翼根的拍动幅度为零。
  for (const [cx,cy,r,lag] of [[413,352,112,0],[325,265,45,1.9],[529,244,58,3.6],
    [582,309,51,2.1],[130,444,50,3.2],[206,413,45,1.3]]) {
    const wing = (x: number,y: number) => ease(1.65*(1-((x-cx)/r)**2-((y-cy)/r)**2))
    bind(cx-r,cy-r,cx+r,cy+r,({phase,sky})=>sky*Math.sin(phase*2+lag),(x,y) => {
      const w = wing(x,y)*r/100
      return [w*4,w*6]
    })
    bind(cx-r,cy-r,cx+r,cy,({phase,sky})=>sky*Math.sin(phase*5+lag)*(.68+.32*Math.cos(2*phase+lag)),
      (x,y) => [0,wing(x,y)*ease((cy-y)/(.59*r))*r*.16])
  }
  // 远处的云顶缓慢翻涌。近处的两层云由独立画稿向后掠过。
  for (const [cx,cy,rx,ry,lag] of [[141,199,125,150,0],[1545,246,112,169,1.9]]) {
    bind(cx-rx,cy-ry,cx+rx,cy+ry,({phase,sky})=>sky*Math.sin(phase+lag),(x,y) => {
      const w = ease(1-((x-cx)/rx)**2-((y-cy)/ry)**2)
      return [0,w*6]
    })
  }
  // 右侧木杆与扫尾绕同一坐点俯仰。袖口到手掌逐渐接住位移，肩与肘不参与。
  bind(864,635,1416,875,({pitch})=>pitch,(x,y) => {
    const w = ease((x-864)/96)*ease((1416-x)/54)*ease((y-635)/88)*ease((875-y)/67)
    return [w*(y-736),w*(912-x)]
  })
  return flightMesh<Frame>(width,height,step,weights,(mx,my,frame) => {
    for (const {drive,points} of fields) {
      const force = drive(frame)
      if (!force) continue
      for (let i=0; i<points.length; i+=3) {
        mx[points[i]] += points[i+1]*force
        my[points[i]] += points[i+2]*force
      }
    }
  })
}
