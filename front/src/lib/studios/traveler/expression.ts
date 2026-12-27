import type { Pens } from './ink'
import type { Pose } from './motion'

// 两只眼分别裁切眼白、虹膜、瞳孔和反光，闭眼时上下眼睑在同一条弧线上相遇。
function eye(p: Pens, pose: Pose, side: number) {
  const { ctx, fill, line, grad, oval, blush } = p
  const closed = side < 0 ? pose.left : pose.right
  const smile = pose.joy
  const open = 1 - closed
  const center = 13 - smile * 19
  const top = center - open * (63 - smile * 15)
  const bottom = center + open * (30 + smile * 4)
  ctx.save()
  ctx.translate(side < 0 ? -116 : 73, side < 0 ? 0 : -1)
  ctx.scale(side < 0 ? -.85 : 1, side < 0 ? .99 : 1)
  const upper = `M-60 10 C-40 ${top + 3} 22 ${top - 10} 58 -3`
  const shape = upper + ` C42 ${bottom + 3} -31 ${bottom + 4} -60 10Z`
  blush(9, top * .75 - 3, 78, 27, '#e5757570')
  if (open > .005) {
    ctx.save()
    ctx.clip(new Path2D(shape))
    fill(shape, grad(0, -32, 0, 31, '#baa6ca', '#fff6fa', '#fffffd'))
    ctx.save()
    ctx.translate((pose.gazeX - 3.3) * side, pose.gazeY)
    oval(0, -1, 36, 45, '#341f49')
    oval(0, -1, 33.4, 42.5, grad(0, -22, 0, 41, '#2a184d', '#58338d', '#9b5ce5', '#f0acff', '#7845ac'))
    oval(0, -9, 25, 31, '#301c6180')
    fill('M-31 10Q-6 39 31 8Q26 39 1 38Q-24 38 -31 10Z', grad(0, 10, 0, 38, '#b78bff', '#ffd1fe', '#ba78ff'))
    for (let i = 0; i < 14; i++) {
      const a = .23 + i * .202
      const x = Math.cos(a), y = Math.sin(a)
      line(`M${x*23} ${y*27} L${x*30} ${y*34}`, i % 2 ? '#fef5ff9c' : '#b445bf73', 1.4)
    }
    oval(0, -2, 15, 24, '#271740')
    oval(0, 3, 12, 17, grad(0, 2, 0, 22, '#312056', '#733e9e'))
    oval(-1, 26, 9, 3.3, '#fff1cc')
    oval(0, -23, 25, 9, '#bb9bff38', -.27)
    ctx.restore()
    // 高光不随瞳孔平移，模拟角膜上的环境反射。
    fill(upper + ` L62 11 C24 ${top + 5} -40 ${top + 18} -60 20Z`, '#2e19465a')
    oval(-16 * side, -18, 10, 8, '#fffaff', -.4)
    oval(-26 * side, -7, 3.75, 3.8, '#ffffff')
    oval(21 * side, 13, 4, 6, '#ffeda3', .44)
    oval(14 * side, 20, 2.2, 2, '#ffffff')
    oval(27 * side, -6, 5.3, 2.7, '#efe4ffac')
    ctx.restore()
    line(`M58 -3 C42 ${bottom + 3} -31 ${bottom + 4} -60 10`, '#a5586452', 1.6)
  }
  const lash = grad(-59, 0, 66, 1, '#a85660', '#351b33', '#221731', '#5c2539')
  fill(upper + ` Q69 -8 74 -14 Q72 -5 64 -3 L71 -4 Q67 0 55 1
    C24 ${top - 3} -39 ${top + 8} -60 10Z`, lash)
  line(upper, lash, 3.7)
  fill(`M32 ${top * .49 - 4} Q49 ${top * .18 - 5} 57 ${top * .16 - 18}
    Q56 ${top * .16 - 6} 49 ${top * .16 - 3}Z`, lash)
  line(`M-38 ${top * .55 - 17} Q-14 ${top * .91 - 22} 20 ${top * .74 - 16}`, '#af585759', 2)
  if (open > .4) line(`M39 ${bottom * .58}l6 4 M46 ${bottom * .39}l7 3`, '#aa6067', 1.4)
  ctx.translate(0, -pose.brow + 10 * closed)
  fill('M-50 -75 Q1 -114 59 -86 Q-1 -104 -46 -69Q-52 -68 -50 -75Z', '#873b48')
  ctx.restore()
}

export function expression(p: Pens, pose: Pose) {
  const { ctx, fill, line, oval, grad, blush } = p
  const shape = 'M-206 -31 C-207 -224 -75 -296 82 -250 Q237 -207 223 -39 L194 66 C169 150 39 211 -19 229 Q-32 233 -47 226 C-86 209 -163 149 -183 116 Q-202 91 -206 -31Z'
  fill(shape, grad(-208, 87, 201, -14, '#ffcfb8', '#fff0dc', '#ffebd9', '#ffd3c0'), '#803f44', 2.7)
  ctx.save()
  ctx.clip(new Path2D(shape))
  fill('M-238 -10L-154 -56 L-181 -29 Q-78 -62 -52 -127 Q-85 -47 -71 -29 Q-10 -66 6 -107 Q63 -45 118 -41 L92 -76 L178 -5 L213 127 L264 -300 H-242Z', '#dc655841')
  fill('M-221 -12Q-174 96 -176 129 L-251 96Z M198 -75 Q152 75 99 143L194 84Z', '#dd625740')
  ctx.translate(pose.turn * .85, 0)
  for (const side of [-1, 1]) {
    const x = side < 0 ? -143 : 111
    blush(x, 63, 77, 43, '#ff7c7a88')
    ctx.save()
    ctx.globalAlpha = .2 + pose.joy * .18
    blush(x, 65, 55, 28, '#ff7780')
    ctx.restore()
    for (let i = -2; i <= 2; i++) {
      line(`M${x + i * 10} ${60 - i} l-6 10`, '#e96e697a', 1.5)
    }
    oval(x + 10, 54, 4.7, 1.8, '#fffcee')
    oval(x + 18, 54, 1.6, 1.4, '#fffcee')
    eye(p, pose, side)
  }
  blush(-46, 79, 27, 20, '#ff90896e')
  fill('M-45 66Q-48 77 -53 78 L-48 82 Q-50 78 -45 74Z', '#c26760')
  oval(-46, 71, 3.3, 2.3, '#fffefa')
  ctx.translate(-36, 138)
  const joy = pose.joy
  ctx.scale(.92 + .18 * joy, 1)
  blush(-2, 9, 44, 15, '#ff897846')
  const a = 13 - 5 * joy
  const b = a + joy * 44
  const lips = `M-38 -2Q-6 ${a} 41 -5 Q-2 ${b} -38 -2Z`
  if (joy > .03) {
    ctx.save()
    ctx.clip(new Path2D(lips))
    fill(lips, grad(0, 0, 0, 24, '#862d49', '#eb747e'))
    oval(1, 29, 24, 12, '#ff9ca2')
    fill('M-40 -4 Q-3 16 42 -7V-11H-40Z', '#fff8eb')
    ctx.restore()
  }
  line(lips, '#98414c', 2.45)
  oval(41, -5, 2, 1.9, '#813747')
  oval(-3, 16 + joy * 18, 8, 2, '#fffdf5')
  ctx.restore()
}
