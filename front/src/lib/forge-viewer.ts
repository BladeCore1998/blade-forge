import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

import { effects, studio, type Resonance } from './forge-effects'

export interface ViewerState {
  live: boolean
  spin: boolean
  active: Resonance | null
}

function free(object: T.Object3D) {
  const resources = new Set<T.Texture | T.Material | T.BufferGeometry>()
  object.traverse((node) => {
    if (!(node instanceof T.Mesh || node instanceof T.Line || node instanceof T.Points || node instanceof T.Sprite))
      return
    resources.add(node.geometry)
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      resources.add(material)
      for (const texture of Object.values(material)) if (texture instanceof T.Texture) resources.add(texture)
    }
  })
  resources.forEach((resource) => resource.dispose())
}

export function createViewer(holder: HTMLElement, onChange: (state: ViewerState) => void) {
  let flags: ViewerState = { live: false, spin: false, active: null }
  function configure(change: Partial<ViewerState>) {
    flags = { ...flags, ...change }
    onChange(flags)
    invalidate()
  }
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  })
  const canvas = renderer.domElement
  holder.append(canvas)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  const scene = new T.Scene()
  scene.environment = studio()
  scene.environmentIntensity = 1.32
  const key = new T.DirectionalLight(0xfff8ed, 3.2)
  key.position.set(-5, 8, 6)
  const rim = new T.DirectionalLight(0xffe7c8, 3.5)
  rim.position.set(3, 5, -5)
  scene.add(key, rim, new T.HemisphereLight(0xddeeff, 0x715340, 0.85))
  const cam = new T.PerspectiveCamera(30, 1, 0.05, 125)
  const controls = new OrbitControls(cam, canvas)
  controls.enablePan = false
  controls.autoRotateSpeed = 0.89
  controls.rotateSpeed = 0.75
  controls.zoomSpeed = 0.76
  controls.minPolarAngle = 0.015
  controls.maxPolarAngle = Math.PI - 0.015
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => {
    if (/^(blob:|data:)/i.test(url)) return url
    throw Error('只支持资源内嵌的 GLB')
  })
  const parser = new GLTFLoader(manager)
  let object: T.Group | null = null
  let update: ReturnType<typeof effects> | null = null
  let frame = 0,
    last = 0,
    time = 0,
    dist = 0,
    generation = 0,
    elapsed = 0
  let visible = true,
    closed = false,
    custom = false
  const abort = new AbortController()
  const inverse = new T.Quaternion(),
    point = new T.Vector3()
  let outline: T.Vector3[] = []
  // 用默认距离投影轮廓点，避免旋转出框，同时保留用户主动缩放。
  function fit() {
    inverse.copy(cam.quaternion).invert()
    let extent = 0
    for (const p of outline) {
      point.copy(p).applyQuaternion(inverse)
      extent = Math.max(extent, Math.max(Math.abs(point.y), Math.abs(point.x) / cam.aspect) / (dist - point.z))
    }
    const zoom = Math.min(1, 0.238 / Math.max(0.001, extent))
    if (zoom !== cam.zoom) {
      cam.zoom = zoom
      cam.updateProjectionMatrix()
    }
  }
  function view() {
    const width = holder.clientWidth,
      height = holder.clientHeight
    if (!width || !height) return
    const old = dist
    cam.aspect = width / height
    dist = Math.max(12.78, 16.95 / cam.aspect)
    if (custom) dist = Math.max(14.8, 14.8 / cam.aspect)
    if (old) cam.position.multiplyScalar(dist / old)
    cam.far = dist * 7
    controls.minDistance = dist * 0.33
    controls.maxDistance = dist * 2.6
    cam.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, devicePixelRatio * (width < 850 ? 1.4 : 1)))
    renderer.setSize(width, height)
    if (!old) reset()
    invalidate()
  }
  function reset() {
    controls.autoRotate = false
    controls.target.set(0, 0, 0)
    cam.position.set(-0.38, 0.345, 1).normalize().multiplyScalar(dist)
    controls.update()
    invalidate()
  }
  function orbit(horizontal: number, vertical = 0, factor = 1) {
    const pos = new T.Spherical().setFromVector3(cam.position)
    pos.theta += horizontal
    pos.phi += vertical
    pos.radius *= factor
    pos.makeSafe()
    cam.position.setFromSpherical(pos)
    controls.autoRotate = false
    controls.update()
    invalidate()
  }
  function invalidate() {
    if (!frame && !closed && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(t: number) {
    frame = 0
    if (closed || document.hidden || !visible || !object) return
    const dt = Math.min(0.055, Math.max(0, (t - last) / 1000))
    last = t
    controls.autoRotate = flags.spin
    if (flags.spin) controls.update(dt)
    fit()
    if (update) {
      if (flags.live) time += dt
      const duration = flags.live ? 1.75 : 0.65
      if (flags.active) {
        elapsed += dt
        if (elapsed >= duration) configure({ active: null })
      }
      update(time, flags.active, elapsed / duration, !flags.live)
    }
    renderer.render(scene, cam)
    if ((update && (flags.live || flags.active)) || flags.spin) invalidate()
  }
  async function load(file?: File) {
    const token = ++generation
    const bytes = file
      ? await file.arrayBuffer()
      : await fetch('/forge.glb', { signal: abort.signal }).then((response) => {
          if (!response.ok) throw new Error('铸剑台加载失败')
          return response.arrayBuffer()
        })
    if (new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw Error('无效文件')
    const result = await parser.parseAsync(bytes, '')
    const model = result.scene
    if (closed || token !== generation) {
      free(model)
      return
    }
    const box = new T.Box3().setFromObject(model)
    const radius = box.getBoundingSphere(new T.Sphere()).radius
    if (!radius || !Number.isFinite(radius)) {
      free(model)
      throw Error('模型为空')
    }
    custom = !!file
    if (custom) {
      const k = 3.43 / radius
      model.scale.multiplyScalar(k)
      model.position.sub(box.getCenter(new T.Vector3()).multiplyScalar(k))
    }
    configure({ active: null })
    if (object) {
      scene.remove(object)
      free(object)
    }
    object = model
    scene.add(object)
    update = custom ? null : effects(object)
    outline = []
    if (!custom) {
      const unique = new Set()
      model.updateMatrixWorld()
      model.traverse((child) => {
        if (!(child instanceof T.Mesh)) return
        const position = child.geometry.attributes.position
        if (!position) return
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld)
          const id = point
            .toArray()
            .map((x) => Math.round(x * 10))
            .join(',')
          if (unique.has(id)) continue
          unique.add(id)
          outline.push(point.clone())
        }
      })
    }
    time = 0
    update?.(0, null, 0, !flags.live)
    view()
    reset()
  }
  function trigger(kind: Resonance) {
    if (!update) return
    elapsed = 0
    configure({ active: kind })
  }
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  let down: PointerEvent | null = null

  function pick(event: PointerEvent) {
    if (!object || custom || !visible) return null
    const rect = canvas.getBoundingClientRect()
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2)
    ray.setFromCamera(pointer, cam)
    const hit = ray.intersectObjects(object.children, true).find((item) => item.object instanceof T.Mesh)
    if (!hit) return null
    return hit.object.parent?.name === 'Lightform' ? 'blade' : 'forge'
  }
  const listen = { signal: abort.signal }
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      down = event.button === 0 && event.isPrimary ? event : null
    },
    listen,
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (down && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5) down = null
      if (event.buttons || event.pointerType !== 'mouse') return
      const hit = pick(event)
      canvas.style.cursor = hit ? 'pointer' : 'grab'
      canvas.title = hit === 'blade' ? '点击剑身' : hit === 'forge' ? '点击铸剑台' : '拖动旋转'
    },
    listen,
  )
  canvas.addEventListener(
    'pointercancel',
    () => {
      down = null
    },
    listen,
  )
  canvas.addEventListener(
    'pointerup',
    (event) => {
      if (down?.pointerId !== event.pointerId) return
      down = null
      const kind = pick(event)
      if (kind) trigger(kind)
    },
    listen,
  )
  function begin() {
    configure({ spin: false })
    controls.autoRotate = false
  }
  controls.addEventListener('start', begin)
  controls.addEventListener('change', invalidate)
  const size = new ResizeObserver(view)
  const screen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    invalidate()
  })
  size.observe(holder)
  screen.observe(holder)
  document.addEventListener('visibilitychange', invalidate)
  view()
  return {
    configure,
    load,
    reset,
    invalidate,
    orbit,
    trigger,
    stop() {
      abort.abort()
      closed = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', invalidate)
      size.disconnect()
      screen.disconnect()
      controls.dispose()
      scene.environment?.dispose()
      if (object) free(object)
      renderer.dispose()
      canvas.remove()
    },
  }
}
