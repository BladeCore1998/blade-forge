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
        m.color.setHex(0x86c803)
        m.emissive.setHex(0x83ff13)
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
        outgoingLight=outgoingLight*highlight*(1.+grain*.42);
        #include <opaque_fragment>
      `,
        )
    }
  })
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
    glow(aura, -1.93, 0, s * 0.33, 0.86, 0.86, 0xbcff42, 0.55)
    for (let i = 0; i < 13; i++) glow(aura, -1.45 + i * 0.36, 0, s * 0.1, 1.21, 0.52, 0xbcff27, 0.18)
    glow(node, 0, -0.34, 1.17 * s, 5, 0.78, 0xff580f, 0.48)
  }
  const furnace = glow(node, 0, 0.29, 0.1, 6, 1.72, 0xff6004, 0.64)
  const px = new T.PointLight(0xff630a, 7, 5, 0.93)
  px.position.set(0.05, 0.53, 0.07)
  node.add(px)
  const count = 126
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
      opacity: 0.8,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sparks.frustumCulled = false
  node.add(sparks)
  const flare = glow(aura, 0, 0, 0, 1.6, 1.55, 0xc3ff4a, 0)
  flare.material.depthTest = false
  flare.renderOrder = 5
  const pulse = new T.PointLight(0xb9ff52, 0, 4, 1)
  aura.add(pulse)
  const bands = Array.from({ length: 9 }, (_, i) => glow(node, (i - 4) * 0.43, 0.45, 0, 0.29, 1, 0xffb241, 0))

  return (t: number, active: Resonance | null, progress: number, still: boolean) => {
    // 两种顺序下，光流都从一个对象传到另一个对象。减少动态时只保留发光反馈。
    const envelope = (start: number, end: number) =>
      Math.sin(Math.PI * T.MathUtils.clamp((progress - start) / (end - start), 0, 1))
    const heat = !active ? 0 : still ? 0.75 : active === 'forge' ? envelope(0, 0.73) : envelope(0.32, 1)
    const power = !active ? 0 : still ? 0.65 : active === 'forge' ? envelope(0.26, 1) : envelope(0, 0.72)
    const sweep = active === 'forge' ? (progress - 0.26) / 0.74 : progress / 0.72
    const at = still ? 0 : -1.85 + 5.4 * T.MathUtils.smoothstep(sweep, 0, 1)
    flare.position.x = at
    flare.material.opacity = power
    pulse.position.set(at, 0, 0.22)
    pulse.intensity = power * 9
    if (!still) {
      aura.rotation.z = tilt - heat * 0.19 + power * 0.028
      aura.position.y = base + 0.066 * Math.sin(t * 1.4) - heat * 0.39 + power * 0.16
    } else {
      aura.rotation.z = tilt
      aura.position.y = base + 0.066 * Math.sin(t * 1.4)
    }
    bands.forEach((ray, i) => {
      const energy = heat * (still ? 0.45 : 0.72 + 0.25 * Math.sin(progress * 13 + i))
      ray.material.opacity = energy
      ray.scale.y = 0.7 + energy * 1.4
      ray.position.y = 0.27 + energy * 0.38
    })
    furnace.material.opacity = 0.64 + 0.04 * Math.sin(t * 6.1) + 0.02 * Math.sin(t * 12) + heat * 0.45
    px.intensity = 6 + 0.6 * Math.sin(t * 5) + 0.4 * Math.sin(t * 21) + heat * 20
    paths.forEach(([x, z, seed, m, k], i) => {
      const phase = (seed + t * (0.42 + 0.43 * m)) % 1
      const y = 0.18 + (2 * phase - phase * phase) * (k * k * 2.13 + 0.18) * (1 + (still ? 0 : heat * 0.42))
      const offset = (m - 0.5) * 0.8 * phase
      const h = (0.017 + 0.108 * m) * (1 - phase) * (1 + (still ? 0 : heat * 1.7))
      coords.set([x + offset, y, z, x + offset + (m - 0.53) * h, y + h, z], i * 6)
    })
    particles.attributes.position.needsUpdate = true
  }
}
