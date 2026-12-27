import * as T from 'three'

export function studio() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#11161f'
  ctx.fillRect(0, 0, 1024, 512)
  for (const x of [-1024, 0, 1024]) {
    ctx.fillStyle = '#5c636f'
    ctx.fillRect(x, 0, 1024, 195)
    ctx.fillStyle = '#f9fcff'
    ctx.fillRect(x + 40, 100, 300, 94)
    ctx.fillRect(x + 440, 182, 165, 119)
    ctx.fillRect(x + 725, 15, 124, 225)
    ctx.fillRect(x + 925, 105, 60, 132)
    ctx.fillStyle = '#dbaf86'
    ctx.fillRect(x + 218, 303, 80, 66)
    ctx.fillStyle = '#9ba7b6'
    ctx.fillRect(x + 375, 330, 408, 14)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.mapping = T.EquirectangularReflectionMapping
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function finish(model: T.Group) {
  model.position.y = 0.118
  model.traverse((child) => {
    if (!(child instanceof T.Mesh) || !(child.material instanceof T.MeshStandardMaterial)) return
    const m = child.material
    if (m.emissive?.getHex()) {
      m.emissiveIntensity = m.name === 'Amber' ? 1.82 : 1.25
      if (m.name === 'Radiance' || m.name === 'Signal') {
        m.color.setHex(0x6dbe00)
        m.emissive.setHex(0x56ff08)
      }
      return
    }
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 brushed;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbrushed=position;')
      shader.fragmentShader =
        'varying vec3 brushed;\nfloat speck(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec2 samplePoint=vec2(brushed.x*.105+brushed.z*.26,brushed.y+brushed.z*.41);
        float grain=speck(floor(samplePoint*220.))-.5;
        float highlight=.66+.38*pow(abs(sin(brushed.x*1.12+.4*brushed.y)),6.)+.16*sin(brushed.x*4.+brushed.y);
        // 日蚀的绿色逆光掠过朝外的金属棱面，保留正面的拉丝纹理。
        float grazing = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        float rim = pow(grazing, 5.) * smoothstep(-.3, .8, normal.y + abs(normal.x));
        outgoingLight *= vec3(.68, .76, .7) * highlight * (1. + grain * .36);
        outgoingLight += vec3(.49, .87, .055) * rim * (.6 + grain * .22);
        #include <opaque_fragment>
      `,
        )
    }
  })
}

// 在模型坐标系里连接炉膛与光刃。两端固定，中段用不同频率的扰动模拟分叉。
function makeArcs(forge: T.Group, blade: T.Object3D) {
  const steps = 22
  const strands = 3
  const segments = new Float32Array(steps * strands * 6)
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(segments, 3)
  geometry.setAttribute('position', position)
  const material = new T.LineBasicMaterial({
    color: 0xdaff83,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const arcs = new T.LineSegments(geometry, material)
  arcs.frustumCulled = false
  forge.add(arcs)

  return (time: number, at: number, energy: number) => {
    arcs.visible = energy > 0.01
    if (!arcs.visible) return
    material.opacity = energy
    const angle = blade.rotation.z
    let offset = 0
    for (let i = 0; i < strands; i++) {
      const origin = (i - 1) * 1.45
      const tip = T.MathUtils.clamp(at + origin * .32, -1.48, 3.22)
      const endX = blade.position.x + tip * Math.cos(angle)
      const endY = blade.position.y + tip * Math.sin(angle)
      let x = origin, y = 0.22, z = 0
      for (let j = 1; j <= steps; j++) {
        const u = j / steps
        const envelope = Math.sin(Math.PI * u)
        const phase = j * 2.56 + i * 18 + time * 23
        const nextX = origin + (endX - origin) * u + envelope * (.1 * Math.sin(phase) + .18 * Math.cos(phase * .2))
        const nextY = .22 + (endY - .22) * u + envelope * .1 * Math.sin(phase * .77)
        const nextZ = envelope * .22 * Math.cos(phase * .47)
        segments.set([x, y, z, nextX, nextY, nextZ], offset)
        offset += 6
        x = nextX
        y = nextY
        z = nextZ
      }
    }
    position.needsUpdate = true
  }
}

export type Resonance = 'forge' | 'blade'
export function effects(node: T.Group) {
  finish(node)
  const halo = document.createElement('canvas')
  halo.width = halo.height = 128
  const ctx = halo.getContext('2d')!
  const c = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [n, v] of [
    [0, 1],
    [0.08, 0.71],
    [0.31, 0.29],
    [0.65, 0.055],
    [1, 0],
  ])
    c.addColorStop(n, 'rgba(255,255,255,' + v + ')')
  ctx.fillStyle = c
  ctx.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(halo)
  const aura = node.getObjectByName('Lightform')
  if (!aura) throw new Error('缺少光刃模型')
  const base = aura.position.y
  const tilt = aura.rotation.z
  const arcs = makeArcs(node, aura)
  function glow(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tint: number,
    opacity: number,
  ) {
    const mat = new T.SpriteMaterial({
      map,
      color: tint,
      opacity,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    const light = new T.Sprite(mat)
    light.position.set(x, y, z)
    light.scale.set(w, h, 1)
    parent.add(light)
    return light
  }
  for (const s of [-1, 1]) {
    glow(aura, -1.93, 0, s * 0.36, 1.64, 1.64, 0xadff1d, 0.94)
    glow(aura, -1.93, 0, s * 0.4, 2.45, 0.078, 0xdeff66, 0.98)
    for (let i = 0; i < 13; i++) glow(aura, -1.45 + i * 0.36, 0, s * 0.16, 1.38, 1.24, 0x7fff00, 0.46)
    glow(node, 0, -0.34, 1.22 * s, 5, 1.18, 0xff5106, 0.85)
  }
  const furnace = glow(node, 0, 0.32, 0.1, 6.5, 2.2, 0xff5100, 0.8)
  const px = new T.PointLight(0xff630a, 7, 5, 0.93)
  px.position.set(0.05, 0.53, 0.07)
  node.add(px)
  const count = 270
  const particles = new T.BufferGeometry()
  const coords = new Float32Array(count * 6)
  const colors = new Float32Array(count * 6)
  const rand = (i: number) => Math.abs(Math.sin((i + 1) * 18089.33) * 2584.341) % 1
  const paths = Array.from({ length: count }, (_, i) => {
    colors.set([1, 0.13, 0.002, 1, 0.44, 0.034], i * 6)
    return [rand(i) * 3.7 - 1.85, rand(i + 173) * 1.03 - 0.52, rand(i + 245), rand(i + 590), rand(i + 712)] as const
  })
  particles.setAttribute('position', new T.BufferAttribute(coords, 3))
  particles.setAttribute('color', new T.BufferAttribute(colors, 3))
  const sparks = new T.LineSegments(
    particles,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sparks.frustumCulled = false
  node.add(sparks)
  const flare = glow(aura, 0, 0, 0, 1.6, 1.55, 0xc3ff4a, 0)
  flare.material.depthTest = false
  flare.renderOrder = 5
  const streak = glow(aura, 0, 0, 0, 4.6, 0.11, 0xedff8c, 0)
  streak.material.depthTest = false
  streak.renderOrder = 6
  const pulse = new T.PointLight(0xb9ff52, 0, 4, 1)
  aura.add(pulse)
  const bands = Array.from({ length: 9 }, (_, i) => glow(node, (i - 4) * 0.43, 0.45, 0, 0.29, 1, 0xffb241, 0))

  return (t: number, active: Resonance | null, progress: number, still: boolean) => {
    // 两种顺序下，光流都从一个对象传到另一个对象。减少动态时只保留发光反馈。
    const envelope = (start: number, end: number) =>
      Math.sin(Math.PI * T.MathUtils.clamp((progress - start) / (end - start), 0, 1))
    // 首次点火不改变视角或命中位置。交互时立即交还给联动。
    const ignition = still || active || t >= 1.6 ? 0 : Math.sin(Math.PI * t / 1.6)
    const heat = !active ? 0 : still ? 0.75 : active === 'forge' ? envelope(0, 0.73) : envelope(0.32, 1)
    const power = !active ? 0 : still ? 0.65 : active === 'forge' ? envelope(0.26, 1) : envelope(0, 0.72)
    const sweep = !active ? t / 1.6 : active === 'forge' ? (progress - 0.26) / 0.74 : progress / 0.72
    const at = still ? 0 : -1.85 + 5.4 * T.MathUtils.smoothstep(sweep, 0, 1)
    flare.position.x = at
    flare.material.opacity = power + ignition
    streak.position.x = at
    streak.material.opacity = power + ignition
    pulse.position.set(at, 0, 0.22)
    pulse.intensity = (power + ignition) * 9
    if (!still) {
      aura.rotation.z = tilt - heat * 0.19 + power * 0.028
      aura.position.y = base + 0.066 * Math.sin(t * 1.4) - heat * 0.39 + power * 0.16
    } else {
      aura.rotation.z = tilt
      aura.position.y = base + 0.066 * Math.sin(t * 1.4)
    }
    arcs(t, at, still ? 0 : power + ignition)
    bands.forEach((ray, i) => {
      const energy = heat * (still ? 0.45 : 0.72 + 0.25 * Math.sin(progress * 13 + i))
      ray.material.opacity = energy
      ray.scale.y = 0.7 + energy * 1.4
      ray.position.y = 0.27 + energy * 0.38
    })
    furnace.material.opacity = 0.78 + 0.04 * Math.sin(t * 6.1) + 0.02 * Math.sin(t * 12) + heat * 0.45
    px.intensity = 8 + 0.8 * Math.sin(t * 5) + 0.5 * Math.sin(t * 21) + heat * 20
    paths.forEach(([x, z, seed, m, k], i) => {
      const phase = (seed + t * (0.42 + 0.43 * m)) % 1
      const y = 0.18 + (2 * phase - phase * phase) * (k * k * 2.13 + 0.18) * (1 + (still ? 0 : heat * 0.42))
      const offset = (m - 0.5) * 1.4 * phase
      const h = (0.026 + 0.13 * m) * (1 - phase) * (1 + (still ? 0 : heat * 1.7))
      coords.set([x + offset, y, z, x + offset + (m - 0.53) * h, y + h, z], i * 6)
    })
    particles.attributes.position.needsUpdate = true
  }
}
