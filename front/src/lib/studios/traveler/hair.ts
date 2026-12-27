import type { Pose } from './motion'
import { gold, type Pens } from './ink'

const outline = '#733142'
const silk = (p: Pens) => p.grad(-145, -317, -57, 188, '#ffc88d', '#f08461', '#b34245', '#742b43', '#ed7660')

// 一束发丝共用一条根部曲线。两条边缘和内部明暗带按宽度生成，末端收拢到同一发尖。
function strand(p: Pens, curve: number[], spread: number[], color: CanvasGradient, light = true) {
  const [x, y, a, b, c, d, u, v] = curve
  const [i, j, k, l] = spread
  const start = (m: number) => `M${x} ${y} C${a+i*m} ${b+j*m} ${c+k*m} ${d+l*m} ${u} ${v}`
  const band = (m: number, n: number) => start(m) + ` C${c+k*n} ${d+l*n} ${a+i*n} ${b+j*n} ${x} ${y}Z`
  p.fill(band(-1, 1), color, outline, 1.65)
  p.fill(band(.26, 1), '#591a3c49')
  if (light) {
    p.fill(band(-.92, -.61), '#ffdc9a92')
    p.line(start(-.41), '#ffd09290', 1.15)
  }
  p.line(start(.65), '#781d3672', 1.25)
}

export function hairBehind(p: Pens, pose: Pose) {
  const { fill, line, grad, pivot } = p
  const { air } = pose
  const curl = grad(295, -206, 334, 506, '#fc9d72', '#bd4e46', '#7b2a40', '#e06157', '#ffae72')
  pivot(200, -187, air(.3) * .045, () => {
    // 高马尾有不同长度的外轮廓，发根随头转动，发尾滞后于海风。
    for (let i = 0; i < 8; i++) {
      const s = i / 7
      const drift = air(.9 + s * 1.6) * 76
      const tip = air(2.2 + s * 1.9) * 87
      const a = 445 + Math.sin(i * 1.6) * 90 - s * 129
      const u = 740 - s * 406 + Math.sin(i * 5) * 91 + drift
      const v = 247 + s * 368 + Math.sin(i * 1.6) * 72 + tip
      const path = [181, -190, a, -349 + 221 * s + drift * .24, 354 - s * 274 + drift, 130 + s * 388 + tip * .53, u, v]
      strand(p, path, [-63, 143 - s * 80, -112 + s * 42, 88], curl, i % 3 !== 1)
      line(`M195 -194 C${a + 65} ${-395 + s * 244} ${291 - s * 285 + drift} ${276 + s * 354 + tip * .55} ${u + 21} ${v - 13}`, i % 2 ? '#f58c68' : '#ffd796', 1.65)
    }
    const y = 132 + air(2) * 54
    strand(p, [197,-184, 466,-306, 462,y+85, 647,y], [-10,64, -12,51], curl)
    line(`M211 -191 C449 -346 554 ${y+132} 702 ${y-39}`, '#da6251', 2)
  })
  fill('M-180 130C-361 -113 -178 -359 -10 -352C326 -372 341 76 128 186L39 238Z', '#6f2940', outline, 3)
  for (let i = 0; i < 4; i++) {
    const x = 221 + 40 * i + 56 * air(.9 + .54 * i)
    strand(p, [130,-168, 427-i*45,18, x-210,133, x+70,312-i*26], [48,7,28,1], curl, i < 2)
  }
  const loose = air(1.1) * 39
  strand(p, [-172,-192,-363,-46,-137+loose,140,-258+loose,214], [50,1,33,0], curl)
  line(`M-185 -163C-344 86 ${-126+loose} 120 ${-274+loose} 267`, '#d57759', 1.85)
}

export function fringe(p: Pens, pose: Pose) {
  const { fill, line, oval, grad, pivot } = p
  const { air } = pose
  const hair = silk(p)
  const edge = '#ffda9c'
  const left = 25 * air(.83), right = 37 * air(1.19)
  // 外侧鬓发和几缕独立飞发。
  strand(p, [-131,-245, -318,-74, -111+left,121, -236+left,210], [43,0,13,0], hair)
  strand(p, [-135,-273, -311,-42, -162+left,68, -205+left,154], [53,0,12,-3], hair)
  line(`M-172 -165 C-295 55 ${-111+left} 110 ${-238+left} 237`, '#fff4bf', 1.6)
  strand(p, [128,-243, 290,-83, 62+right,123, 295+right,286+air(2)*20], [47,-5,60,-6], hair)
  strand(p, [117,-221, 269,-74, 83+right*.51,101, 196+right*.69,202], [35,0,18,3], hair)
  line(`M191 -180 C299 12 ${30+right} 84 ${271+right} 306`, '#a84346', 1.55)
  line(`M183 -136 C249 -32 ${98+right} 77 ${176+right} 170`, '#f7c08a', 1.75)
  fill('M-227 -29 C-292 -188 -200 -346 -40 -364 C111 -391 284 -277 259 -90 Q256 -6 224 43 Q234 -30 207 -66 Q183 -19 187 14 C173 -91 59 -99 20 -227 Q-25 -128 -129 -105 L-169 -74L-175 -112 Q-208 -76 -227 -29Z', hair, outline, 2.4)
  fill('M29 -330 Q217 -266 229 -96Q211 -165 173 -185L189 -151Q113 -214 29 -330 M-38 -343 Q-210 -283 -249 -116 Q-229 -273 -38 -343Z', '#ffddb151')
  fill('M-36 -328Q-190 -300 -241 -122Q-248 -174 -197 -253Q-124 -335 -36 -328Z', '#fff5b752')
  pivot(-25, -287, air(.51) * .038, () => {
    fill('M-16 -285 C-77 -292 -181 -182 -210 -43Q-160 -112 -133 -113Q-164 -85 -179 -46 Q-88 -119 -58 -123 L-86 -68 Q-12 -129 22 -243Z', hair)
    line('M-210 -43 Q-160 -112 -133 -113 Q-164 -85 -179 -46 Q-88 -119 -58 -123 M-86 -68 Q-12 -129 22 -243', outline, 1.9)
    fill('M-179 -46Q-140 -106 -78 -160 L-104 -143 Q-62 -166 -19 -252 Q-62 -139 -179 -46Z', '#81294461')
    line('M-150 -116Q-111 -197 -47 -226 M-212 -59Q-189 -179 -85 -249', '#ffcc89', 1.6)
  })
  pivot(12, -265, air(.3) * .061, () => {
    fill('M-10 -302 Q-12 -191 -97 -79L-75 -98 L-102 -50Q-41 -75 -15 -134Q-33 -67 -26 -29 Q15 -69 33 -199 L34 -254Z', hair)
    line('M-22 -246Q-40 -151 -97 -79L-75 -98L-102 -50 Q-41 -75 -15 -134 Q-33 -67 -26 -29 Q15 -69 33 -199', outline, 1.9)
    fill('M-26 -29Q-15 -89 7 -157Q1 -100 -26 -29 M-102 -50Q-70 -77 -32 -132Q-54 -85 -102 -50', '#ffcf86ab')
    line('M-68 -86Q-19 -138 -1 -230 M-24 -44Q32 -123 26 -206', '#732641bb')
  })
  pivot(27, -279, air(.72) * .042, () => {
    fill('M16 -302 Q-2 -181 89 -78 L70 -126Q130 -53 166 -51 Q179 -24 177 2Q215 -98 127 -206L93 -229Z', hair)
    line('M16 -285 Q-2 -181 89 -78 L70 -126 Q130 -53 166 -51 Q179 -24 177 2Q215 -98 127 -206', outline, 2)
    fill('M164 -63 Q141 -116 82 -195 Q145 -142 164 -63 M75 -107Q31 -146 28 -226Q39 -159 75 -107', '#ffb16e')
    line('M51 -271Q65 -171 145 -91M78 -246Q155 -155 172 -78 M132 -211 Q198 -107 177 2', '#89313eac')
  })
  // 沿头顶高光带保留细碎发丝的切面。
  fill('M-239 -185 Q-210 -238 -157 -256 L-164 -238L-141 -258 L-114 -268 L-135 -242L-96 -266 L-68 -268 L-87 -253 L-51 -267L-67 -242Q-130 -234 -170 -192L-165 -211 L-197 -179L-185 -200L-217 -167 L-206 -192Z', '#fff0b876')
  fill('M56 -264 Q139 -247 190 -163 L162 -183L158 -171 L142 -192 L139 -181 L109 -214 L100 -207 L93 -226Z', '#ffd39478')
  for (let i = 0; i < 12; i++) {
    const x = -197 + i * 12
    oval(x, -235 + (x+85) ** 2 * .003 + Math.sin(i * 9) * 6, 2.3 + i % 4, 1.8, '#fff9cdab', -.48)
  }
  line('M-245 -113C-245 -293 -67 -388 84 -345', edge, 3.6)
  line('M-241 -162Q-220 -286 -101 -339 M-182 -156Q-158 -186 -139 -195 M-85 -313Q-30 -347 37 -331', '#fff5d3', 2.2)
  line(`M-65 -338C-143 -400 ${99 + air(.5)*15} -429 109 -295`, '#ad4a43', 2.2)
  line(`M-235 -112C-219 -276 ${-280+left} -229 -128 -304 M-202 -82 Q-240 24 ${-162+left} 100`, '#ffba7d', 1.8)
}

// 海蓝色丝带与贝壳发扣。
export function hairBow(p: Pens, pose: Pose) {
  const { ctx, fill, line, oval, grad, pivot } = p
  const { air } = pose
  ctx.save()
  ctx.translate(219, -153)
  ctx.rotate(.33)
  const satin = grad(-30, -130, 100, 139, '#94f6e9', '#168a9f', '#183e67', '#38b7ba', '#a1faf0')
  const metal = gold(p, 0, 0, 28)
  const ink = '#2a3152'
  pivot(13, 4, air(.3)*.055, () => {
    fill('M0 6C-9 -81 30 -176 67 -177 Q98 -146 75 -73 L92 -98Q80 -21 11 17Z', satin, ink, 2.5)
    fill('M8 -16Q39 -75 64 -131 Q68 -51 8 -16Z', '#132e62ac')
    line('M1 -2Q15 -113 67 -164Q78 -123 65 -90', '#f7df91', 3)
  })
  pivot(3, 2, air(.64)*.09, () => {
    fill('M8 10Q90 -75 158 -32L160 27Q85 63 8 10Z', satin, ink, 2.4)
    fill('M14 12Q81 -29 137 -3 Q85 -12 14 12Z', '#15254688')
    line('M140 -37Q152 -24 145 31', '#ffe2a7', 4)
  })
  pivot(0, 0, -.22 + air(.7)*.15, () => {
    fill('M0 7C84 5 45 150 195 204L145 207L141 240Q53 195 0 7Z', satin, ink)
    line('M14 12 Q54 157 143 224', '#ffce83', 3)
  })
  oval(0, 0, 36, 39, '#4e203c')
  oval(0, 0, 33, 36, metal)
  oval(0, 0, 26, 29, '#146077')
  for (let i = -3; i <= 3; i++) {
    pivot(0, 16, i * .318, () => oval(0, 0, 5, 20 - Math.abs(i)*2, metal))
  }
  oval(0, 14, 7, 6, '#fffbe3')
  ctx.restore()
}
