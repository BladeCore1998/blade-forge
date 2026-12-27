import type { IrisTone } from './iris'
import { pens, type Pens } from '../traveler/ink'
import type { VoyagePose } from './voyage-motion'

// 上半部映出帽檐的深紫阴影，下半部是开阔天空的反射。
// 瞳孔居中偏上，反光落在角膜前方，随视线偏转的幅度更小。
const colors = {
  '紫罗兰': ['#2a1b5b','#514197','#9289f4','#d7e7ff','#333181','#867ce7'],
  '蓝紫': ['#211b5a','#3d3e9b','#838ff4','#bee0ff','#292b7d','#777cef'],
  '藤紫': ['#43235b','#774caa','#b99aef','#f2e2ff','#582c85','#bb83e3'],
} as const

function iris(p: Pens, pose: VoyagePose, tone: IrisTone, art: HTMLImageElement, dir: number) {
  const { ctx, oval, fill, grad, blush, line } = p
  const [night, mid, sky, haze, deep, pupil] = colors[tone.name]
  ctx.save()
  ctx.translate(dir * pose.gazeX - .22, pose.gazeY - .1)
  ctx.scale(dir, 1)
  oval(0,0,8.45,11.35,grad(0,-8,0,10,'#1a1637','#2a2259','#645675','#827385'))
  ctx.beginPath()
  ctx.ellipse(0,0,7.84,10.8,0,0,2*Math.PI)
  ctx.clip()
  ctx.drawImage(art,-8,-11,16,22)
  ctx.globalAlpha = .88
  oval(0,0,9,12,grad(0,-10,0,8,night,mid,deep,sky))
  ctx.globalAlpha = 1
  // 虹膜上有一道清晰的弧形分界线，留住上下半部的明暗反差。
  fill('M-8 2Q-5 -4 1 -3.5Q6 -3.6 8.2 .3L9 12H-9Z',grad(0,-3.5,0,8,sky,haze,'#f6fbff','#fffdf9'))
  fill('M-8 2Q-4.1 -4.7 3 -3.3Q-3.2 -3.3 -5.62 3.8L-4.35 8.4L-7.8 6Z',sky+'74')
  fill('M-7.5 2Q-.38 -2.66 7.86 .6Q6.1 6.72 1.8 10.02L-2.1 10.35Q-6.62 8 -7.5 2',grad(0,-1,0,10,haze+'33','#fffbff94','#fffefd'))
  for (const sign of [-1,1]) {
    for (let n=0; n<5; n++) {
      const x = sign * (6.62 - n * n * .14)
      const y = 1.03 + n * 1.13
      line(`M${x} ${y}l${sign * (-1.12 + n%2 * .5)} ${-.18-n*.096}`,deep+'58',.34)
    }
  }
  oval(.65,.19,2.47,3.64,grad(0,-3,0,4,'#1e1d54',deep,pupil,sky))
  oval(.39,-.65,1.94,2.5,grad(0,-2,0,2,night+'83',mid+'00'))
  blush(-.35,8.17,6.4,3.61,'#ffffffe6')
  ctx.translate(-pose.gazeX*.44,-pose.gazeY*.54)
  ctx.globalAlpha = .95 + pose.glint
  fill('M2.9 -8.26Q6 -8.04 7 -6.26L6.15 -3.23L3.34 -4.31Z','#c4bfff69')
  blush(-4.28,-5.52,3.9,4.4,'#e5dcffc5')
  oval(-4.38,-5.41,1.61,2.69,'#ffffff',.6)
  oval(-1.96,-4.56,.69,.93,'#fffefe',.61)
  oval(5.25,6.17,1.24,.55,'#ffffff',-.27)
  ctx.restore()
}

function eye(p: Pens, pose: VoyagePose, tone: IrisTone, art: HTMLImageElement, right: boolean) {
  const { ctx, fill, line, grad, blush, oval } = p
  const shut = right ? pose.right : pose.left
  const open = 1 - shut
  const dir = right ? 1 : -1
  ctx.save()
  ctx.translate(right ? 473.84 : 419.36, right ? 226.8 : 236.18)
  ctx.rotate(-.163)
  ctx.scale(dir * (right ? 1 : .925), right ? 1 : .963)
  // 内眼角和外眼角同时收拢到同一条睫线，眨眼过程不挤压虹膜。
  const inner = -2.22 + 4.37 * shut
  const outer = -3.55 + 4.45 * shut - .36 * pose.smile
  const seam = 7.23 - pose.smile * 7.6
  const a = (-12.6 + pose.lid) * open + seam * shut
  const b = (-13.75 + pose.lid) * open + seam * shut
  const bottom = (9.02 - pose.smile * 1.62) * open + 5.22 * shut
  const upper = `M-14.24 ${inner}C-7.6 ${a} 8.4 ${b} 15.42 ${outer}`
  const mix = (from: number, to: number) => from * open + to * shut
  const lower = `C${mix(16.6,15.42)} ${outer+open*6} ${mix(12.08,15.42)} ${mix(bottom-.65,outer)} ${mix(7.38,15.42)} ${mix(bottom,outer)}
    C${mix(2.12,8.4)} ${mix(bottom+.47,seam)} ${mix(-14.34,-7.6)} ${mix(bottom+1.64,seam)} -14.24 ${inner}`
  const shape = upper + lower + 'Z'
  blush(2,-8.5,18.5,8.4,'#d1727735')
  blush(15,0,7,13,'#e27e6942')
  if (open > .015) {
    ctx.save()
    ctx.clip(new Path2D(shape))
    fill(shape,grad(0,-10,0,7,'#bbb1b6','#fffaf7','#fffefe','#fffbf8'))
    fill(upper + `L16 ${outer+6}C8 ${b+6} -6 ${a+5.5} -14.2 ${inner+4}Z`,'#88735456')
    iris(p,pose,tone,art,dir)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = open
    // 下眼线只落在虹膜下方，不勾勒整圈眼白。
    fill(`M-9 ${bottom+.65}Q-5 ${bottom-.06} 1 ${bottom-.04}L8.31 ${bottom+.1}Q7 ${bottom+.88} 1.08 ${bottom+.61}Z`,
      grad(-9,0,8,0,'#8f615850','#784747','#643542','#a3756380'))
    oval(7.85,bottom+1.22,.82,.51,'#fffdf4')
    ctx.restore()
  }
  const ink = grad(-17,0,19,0,'#c4846070','#795047','#301b32','#1f1130','#32203a','#784636','#a86754')
  fill(upper + `L${16+open*2.7} ${outer-1.32}Q${14.6+open} ${outer-2.14} 13.2 ${outer-3.06}
    C6 ${b-2.75-open*1.44} -6.6 ${a-2.22-open*.8} -16.84 ${inner+.33}Z`,ink)
  line(upper, ink, .46)
  // 棕色眼尾、细长的上睫和帽檐透进来的紫色高光。
  if (open > .015) {
    ctx.save()
    ctx.globalAlpha = open
    fill(`M10.8 ${outer-4.42}L18.81 ${outer-1.42}L12.52 ${outer+9.27}Q15.33 ${outer+1.95} 10.8 ${outer-4.42}`,
      grad(12,-7,16,4,'#522536','#895345','#ad654d'))
    ctx.restore()
  }
  const bridge = (inner + outer + 3*(a+b)) / 8
  fill(`M-5.6 ${bridge-1.28}Q-1.25 ${bridge-3.05} 6.6 ${bridge-1.44}L4 ${bridge-.09}Q-.47 ${bridge-1.9} -5.6 ${bridge-.24}Z`,'#583b837c')
  oval(1.44,bridge-1.74,1.13,.78,'#ae9ee3ac',.4)
  fill(`M1.1 ${bridge-1.5}Q-2 ${bridge-1.51} -7.6 ${bridge-4.16}Q.51 ${bridge-.94} 7.14 ${bridge-1.36}Z`,'#472039')
  fill(`M10.46 ${outer-2.64}Q14.64 ${outer-1.12} 19.88 ${outer-4.84}Q18 ${outer-2.16} 13.45 ${outer-.8}Z`,ink)
  line(`M-9.6 ${a*.62-3.77}Q-2.1 ${a-4.9} 6.65 ${b*.74-2.98}`,grad(-9,0,7,0,'#ad5d4b27','#713f41ce','#ba624c22'),.53)
  ctx.restore()
}

export function drawExpression(ctx: CanvasRenderingContext2D, pose: VoyagePose, tone: IrisTone, art: HTMLImageElement) {
  const p = pens(ctx)
  const { fill, line, blush } = p
  // 表情只影响眉眼和脸颊，嘴部始终沿用原画。
  const face = 'M397 211Q415 188 424 197L449 185L482 191L494 215L494 230L486 248L457 249L443 242L426 258L410 257L399 239Z'
  const skin = ctx.createLinearGradient(436,189,447,254)
  skin.addColorStop(0,'#e8ab9700')
  skin.addColorStop(.23,'#f9d5bd')
  skin.addColorStop(.52,'#ffebda')
  skin.addColorStop(.84,'#fce8d8')
  skin.addColorStop(1,'#ffdbca00')
  fill(face, skin)
  blush(410,217,16,27,'#ec988754')
  blush(487,210,16,24,'#ea938150')
  for (const right of [false, true]) {
    const x = right ? 482 : 418, y = right ? 243 : 253
    ctx.save()
    ctx.globalAlpha = .62 + pose.smile * .2
    blush(x,y,16,9,'#ed907b7a')
    for (let n = -2; n < 3; n++) line(`M${x + n * 2.3} ${y-2}l-2 4`, '#ef887a5a', .58)
    ctx.restore()
    line(right ? 'M455 201Q468 195 481 201' : 'M401 212Q412 204 424 206','#824c4bd4',.86)
    eye(p,pose,tone,art,right)
  }
}
