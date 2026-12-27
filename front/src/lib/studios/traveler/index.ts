import { expression } from './expression'
import { fringe, hairBehind, hairBow } from './hair'
import { gold, pens, type Pens } from './ink'
import { travelerPose, type TravelerOptions, type Pose } from './motion'

function coat(p: Pens, pose: Pose) {
  const { ctx, fill, line, oval, grad } = p
  const ink = '#413451'
  const navy = grad(-142, 253, 112, 580, '#51628b', '#192f56', '#112245', '#314d76')
  const linen = grad(-224, 278, -30, 648, '#fffdf0', '#fff4db', '#e0dce7', '#8791b9')
  const metal = gold(p, -4, 362, 91)
  const seam = '#faf5cd'
  ctx.save()
  ctx.translate(0, 700)
  ctx.scale(1 + pose.chest * .008, 1 + pose.chest * .023)
  ctx.translate(0, -700)
  // 短披肩与衬衣。
  fill('M-428 831 L-370 502 Q-348 362 -244 337 L-62 248 L150 262L315 328 C445 355 419 580 503 831Z', linen, ink, 3)
  fill('M-352 548Q-331 396 -279 384L-304 458L-273 434 Q-314 489 -332 542L-320 530 L-347 648Z M235 390Q331 418 354 500 L311 472 Q365 526 373 620L328 558L347 760H209Z', '#a59ab764')
  fill('M-237 358 Q-151 462 -246 679L-251 842H283L242 462L202 315L-50 265Z', navy, ink, 3)
  fill('M-155 295Q-63 423 -27 666Q74 430 186 300L92 258L-61 230Z', linen, ink)
  fill('M-77 140L-83 260L-128 288Q-70 307 -32 362 Q55 298 124 262L82 224L87 135Z', grad(11,187,19,326,'#b34a4e','#fcaa91','#ffe5cd'), '#773a49')
  fill('M-73 185L79 145Q32 242 -79 268Z', '#ac474e68')
  line('M-75 283 Q-29 295 -26 309 M65 276Q7 291 3 305','#ca6f6699',2)
  fill('M-96 223 L-65 314L-18 358L-75 414L-130 283Z M91 217L33 307L-20 360 L51 419L163 273Z', linen, '#594465', 2.3)
  line('M97 242L38 319L-5 355M-92 249L-64 324L-34 355','#d7a780',2)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(-21, 0)
    ctx.scale(side < 0 ? -.89 : 1.23, 1)
    fill('M123 223 Q248 278 332 367L240 380Q184 439 32 515L17 465Q149 312 123 223Z', navy, ink, 2.7)
    fill('M131 249 Q183 278 175 326 L154 346L190 324L156 381L214 333L175 353L208 318Z', '#abc6e334')
    line('M131 247Q230 285 303 358L227 368Q165 436 34 496', metal, 5)
    line('M134 260Q221 291 285 351L222 360Q165 425 31 484', seam, 2.5)
    line('M179 429 Q218 501 221 628 M181 432 Q204 496 211 613', '#9c89a8', 1.6)
    oval(124, 533, 16, 18, '#20162d')
    oval(124, 531, 14, 16, gold(p, 125, 530, 17))
    oval(124, 531, 9, 11, '#cc7037')
    oval(124, 533, 8, 9, metal)
    oval(120, 525, 5, 3, '#fff8da', -.53)
    ctx.restore()
  }
  fill('M305 351 L349 348 Q314 460 174 749L93 748Q221 567 305 351Z',grad(241,414,331,450,'#3b1934','#ae5541','#5f3042'),ink,2.4)
  line('M309 357 Q189 626 111 735 M342 359 Q287 499 161 743','#ffcf83',2)
  fill('M252 449L319 473L306 507L238 478Z', gold(p,283,474,31), '#754240')
  fill('M256 458L308 477L302 496L248 476Z', '#582b3d')
  line('M277 465L270 483',seam,4)
  // 领巾的两条尾带分开摆动，别针固定在领口。
  ctx.translate(-21, 369)
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s, 1)
    ctx.rotate(-.08 + pose.air(s > 0 ? .7 : 1) * .06 * s)
    const tie = grad(4, -30, 81, 208, '#68e1d1', '#037693', '#082e55', '#158ea4', '#56d3cd')
    fill('M0 11 Q33 140 99 259L86 192L143 211L43 8Z',tie,ink)
    line('M34 19Q74 121 129 199','#ffdb91',3.5)
    fill('M0 1Q96 -78 130 -43 Q156 2 127 72 Q95 85 0 16Z', tie, ink, 2.5)
    fill('M18 10Q105 -34 137 12Q101 -8 18 10M18 10L84 49Q84 25 18 10','#1c3e65b5')
    line('M116 -49Q139 6 112 72', '#ffee9c', 3.7)
    ctx.restore()
  }
  oval(0, 8, 43, 48, '#162340')
  oval(0, 5, 40, 45, gold(p,0,8,44))
  oval(0, 5, 31, 35, '#502545')
  oval(0, 5, 28, 32, grad(0,-24,0,37,'#263966','#077b9c','#77ffdf'))
  oval(-10,-11,10,6,'#fff9de',-.67)
  oval(10,22,5,3,'#edfff7',-.45)
  ctx.restore()
}

function earring(p: Pens, pose: Pose) {
  const { fill, oval, line, pivot, grad } = p
  fill('M189 28 C242 -44 261 40 215 87 Q196 109 172 90Z', '#ffc3a8', '#843746')
  fill('M208 41 Q239 7 228 51L210 76 L204 63 Q225 52 208 41Z', '#d86a64')
  pivot(207, 83, .025 - pose.tilt + pose.air(.75) * .15, () => {
    line('M207 83L208 143', '#7f4150', 4)
    line('M207 83L208 143', '#ffedb9', 2)
    oval(207, 83, 11, 12, gold(p,207,83,12))
    oval(207, 82, 7, 8, '#fff4dc')
    fill('M208 121 Q238 157 209 171Q178 161 208 121Z', grad(195,135,216,164,'#9efaf7','#197d96','#34e8d3'), '#ffe9a9', 3)
    oval(202,148,3,6,'#fffbe4',.33)
  })
}

// 原创角色「晴汐」。头颈、肩膀各自围绕关节旋转，遮挡顺序从后发到耳坠。
export function drawTraveler(ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number, options: TravelerOptions) {
  const pose = travelerPose(seconds, options)
  const p = pens(ctx)
  const portrait = width < height
  const unit = height * (portrait ? .0008 : .001)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.translate(width * (width > height ? .587 : .508), height * (portrait ? .49 : .427))
  ctx.scale(unit, unit)
  function head(draw: () => void) {
    ctx.save()
    ctx.translate(pose.turn, -pose.lift)
    p.pivot(0, 198, pose.tilt, draw)
    ctx.restore()
  }
  head(() => hairBehind(p, pose))
  coat(p, pose)
  head(() => {
    expression(p, pose)
    fringe(p, pose)
    earring(p, pose)
    hairBow(p, pose)
  })
  ctx.restore()
}
