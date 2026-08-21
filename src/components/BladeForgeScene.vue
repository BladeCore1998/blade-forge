<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'

const sceneRoot = ref<HTMLDivElement | null>(null)
let disposeScene: (() => void) | undefined

function metal(color: number, roughness = 0.22) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 0.9, roughness, clearcoat: 0.82, clearcoatRoughness: 0.17 })
}

function box(target: THREE.Object3D, size: [number, number, number], position: [number, number, number], material: THREE.Material, rotation: [number, number, number] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  target.add(mesh)
  return mesh
}

function line(target: THREE.Object3D, points: THREE.Vector3[], color: number, opacity = 1) {
  const stroke = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }))
  target.add(stroke)
  return stroke
}

function bladeShape(points: Array<[number, number]>) {
  const shape = new THREE.Shape()
  shape.moveTo(...points[0])
  points.slice(1).forEach((point) => shape.lineTo(...point))
  shape.closePath()
  return shape
}

function chamferedPlate(width: number, depth: number, height: number, corner: number, material: THREE.Material) {
  const halfWidth = width / 2
  const halfDepth = depth / 2
  const shape = new THREE.Shape()

  shape.moveTo(-halfWidth + corner, -halfDepth)
  shape.lineTo(halfWidth - corner, -halfDepth)
  shape.lineTo(halfWidth, -halfDepth + corner)
  shape.lineTo(halfWidth, halfDepth - corner)
  shape.lineTo(halfWidth - corner, halfDepth)
  shape.lineTo(-halfWidth + corner, halfDepth)
  shape.lineTo(-halfWidth, halfDepth - corner)
  shape.lineTo(-halfWidth, -halfDepth + corner)
  shape.closePath()

  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 }), material)
  plate.rotation.x = Math.PI / 2
  return plate
}

function setSegment(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
  const direction = new THREE.Vector3().subVectors(to, from)
  const length = direction.length()

  mesh.position.copy(from).add(to).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  mesh.scale.set(1, length, 1)
}

function initializeScene(root: HTMLDivElement) {
  if (!('WebGLRenderingContext' in window)) return

  try {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    camera.position.set(0, 0.05, 11.2)

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.35
    root.appendChild(renderer.domElement)

    const assembly = new THREE.Group()
    assembly.position.x = -0.36
    assembly.rotation.set(0.08, -0.14, -0.025)
    scene.add(assembly)

    const frame = metal(0x122d37)
    const dark = metal(0x071216, 0.32)
    const machine = metal(0x274953, 0.18)
    const armMetal = metal(0x1b596a, 0.16)
    const cyan = new THREE.MeshBasicMaterial({ color: 0x49c7ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    const blue = new THREE.MeshBasicMaterial({ color: 0x9feaff, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending })
    const ember = new THREE.MeshBasicMaterial({ color: 0xffa124, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, vertexColors: true })
    const forgeGlow = new THREE.MeshBasicMaterial({ color: 0xff8c2e, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending })

    const bench = new THREE.Group()
    bench.position.y = -2.1
    assembly.add(bench)
    const benchSurface = chamferedPlate(6.9, 2.18, 0.3, 0.18, metal(0x102831, 0.25))
    bench.add(benchSurface)
    const furnacePocket = chamferedPlate(5.72, 1.3, 0.045, 0.1, dark)
    furnacePocket.position.y = 0.018
    bench.add(furnacePocket)
    const platform = new THREE.GridHelper(5.43, 13, 0x306d79, 0x142d33)
    platform.scale.z = 0.21
    platform.position.y = 0.043
    bench.add(platform)
    line(bench, [new THREE.Vector3(-3.28, 0.04, -0.96), new THREE.Vector3(3.28, 0.04, -0.96), new THREE.Vector3(3.42, 0.04, -0.82), new THREE.Vector3(3.42, 0.04, 0.82), new THREE.Vector3(3.28, 0.04, 0.96), new THREE.Vector3(-3.28, 0.04, 0.96), new THREE.Vector3(-3.42, 0.04, 0.82), new THREE.Vector3(-3.42, 0.04, -0.82), new THREE.Vector3(-3.28, 0.04, -0.96)], 0x49c7ff, 0.74)
    line(bench, [new THREE.Vector3(-2.7, 0.05, -0.61), new THREE.Vector3(2.7, 0.05, -0.61), new THREE.Vector3(2.8, 0.05, -0.51), new THREE.Vector3(2.8, 0.05, 0.51), new THREE.Vector3(2.7, 0.05, 0.61), new THREE.Vector3(-2.7, 0.05, 0.61), new THREE.Vector3(-2.8, 0.05, 0.51), new THREE.Vector3(-2.8, 0.05, -0.51), new THREE.Vector3(-2.7, 0.05, -0.61)], 0x1f5967, 0.9)
    ;[-2.25, -1.35, -0.45, 0.45, 1.35, 2.25].forEach((x) => {
      box(bench, [0.42, 0.018, 0.055], [x, 0.058, 0], forgeGlow)
    })
    box(bench, [6.46, 0.46, 0.2], [0, -0.35, 1.01], frame)
    box(bench, [5.72, 0.04, 0.03], [0, -0.26, 1.125], cyan)
    ;[-2.38, -1.58, -0.78, 0.78, 1.58, 2.38].forEach((x) => {
      box(bench, [0.38, 0.09, 0.018], [x, -0.4, 1.119], dark)
      box(bench, [0.24, 0.027, 0.012], [x, -0.4, 1.132], forgeGlow)
    })
    ;[-2.8, 2.8].forEach((x) => {
      ;[-0.74, 0.74].forEach((z) => {
        box(bench, [0.17, 1.35, 0.2], [x, -0.83, z], frame, [0, 0, x < 0 ? -0.09 : 0.09])
        box(bench, [0.44, 0.1, 0.36], [x + (x < 0 ? -0.05 : 0.05), -1.51, z], dark)
      })
    })
    box(bench, [5.54, 0.15, 0.16], [0, -1.28, 0.72], machine)
    box(bench, [5.54, 0.1, 0.12], [0, -1.23, -0.72], dark)
    line(bench, [new THREE.Vector3(-2.78, -0.08, 0.87), new THREE.Vector3(-2.35, -1.25, 0.72), new THREE.Vector3(2.35, -1.25, 0.72), new THREE.Vector3(2.78, -0.08, 0.87)], 0x285868, 0.88)

    const saber = new THREE.Group()
    saber.position.set(-0.25, -0.86, 0.47)
    assembly.add(saber)

    const blade = new THREE.Group()
    blade.position.x = 0.62
    saber.add(blade)
    const outerProfile: Array<[number, number]> = [[-2.48, -0.23], [2.33, -0.23], [2.76, 0], [2.33, 0.23], [-2.48, 0.23]]
    const innerProfile: Array<[number, number]> = [[-2.38, -0.095], [2.28, -0.095], [2.56, 0], [2.28, 0.095], [-2.38, 0.095]]
    const bladeOuter = new THREE.Mesh(new THREE.ExtrudeGeometry(bladeShape(outerProfile), { depth: 0.18, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 }), new THREE.MeshPhysicalMaterial({ color: 0x07506c, emissive: 0x0a81ac, emissiveIntensity: 0.72, metalness: 0.66, roughness: 0.15, transparent: true, opacity: 0.68, clearcoat: 0.88 }))
    bladeOuter.position.z = -0.09
    blade.add(bladeOuter)
    const bladeCore = new THREE.Mesh(new THREE.ShapeGeometry(bladeShape(innerProfile)), blue)
    bladeCore.position.z = 0.115
    blade.add(bladeCore)
    line(blade, outerProfile.map(([x, y]) => new THREE.Vector3(x, y, 0.135)), 0x49c7ff, 0.96)
    line(blade, [new THREE.Vector3(-2.3, 0.15, 0.14), new THREE.Vector3(2.38, 0.15, 0.14), new THREE.Vector3(2.6, 0, 0.14)], 0xc8f7ff, 0.8)
    line(blade, [new THREE.Vector3(-2.3, -0.15, 0.14), new THREE.Vector3(2.38, -0.15, 0.14), new THREE.Vector3(2.6, 0, 0.14)], 0x49c7ff, 0.8)
    ;[-1.55, -0.25, 0.98].forEach((x) => line(blade, [new THREE.Vector3(x, -0.075, 0.15), new THREE.Vector3(x + 0.24, 0, 0.155), new THREE.Vector3(x, 0.075, 0.15)], 0xc7f6ff, 0.42))

    const hilt = new THREE.Group()
    hilt.position.x = -2.44
    saber.add(hilt)
    const hiltProfile: Array<[number, number]> = [[-0.82, -0.135], [0.35, -0.135], [0.56, -0.075], [0.56, 0.075], [0.35, 0.135], [-0.82, 0.135], [-1.02, 0.06], [-1.02, -0.06]]
    const hiltBody = new THREE.Mesh(new THREE.ExtrudeGeometry(bladeShape(hiltProfile), { depth: 0.28, bevelEnabled: true, bevelSize: 0.018, bevelSegments: 2, bevelThickness: 0.025 }), machine)
    hiltBody.position.z = -0.14
    hilt.add(hiltBody)
    line(hilt, hiltProfile.map(([x, y]) => new THREE.Vector3(x, y, 0.16)), 0x49c7ff, 0.72)
    const gripProfile: Array<[number, number]> = [[-0.76, -0.15], [-0.18, -0.15], [-0.06, -0.07], [-0.06, 0.07], [-0.18, 0.15], [-0.76, 0.15], [-0.88, 0.065], [-0.88, -0.065]]
    const gripPanel = new THREE.Mesh(new THREE.ShapeGeometry(bladeShape(gripProfile)), new THREE.MeshBasicMaterial({ color: 0x061318, transparent: true, opacity: 0.95 }))
    gripPanel.position.z = 0.155
    hilt.add(gripPanel)
    ;[-0.7, -0.55, -0.4, -0.25, -0.1].forEach((x) => line(hilt, [new THREE.Vector3(x, -0.105, 0.165), new THREE.Vector3(x, 0.105, 0.165)], 0x49c7ff, 0.62))
    line(hilt, [new THREE.Vector3(0.22, -0.09, 0.17), new THREE.Vector3(0.46, 0, 0.17), new THREE.Vector3(0.22, 0.09, 0.17)], 0xc8f7ff, 0.84)

    const cradle = new THREE.Group()
    assembly.add(cradle)
    ;[-1.28, 0.22].forEach((x) => {
      const support = new THREE.Group()
      support.position.set(x, -2.06, 0.36)
      cradle.add(support)
      const supportColumn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.24), frame)
      supportColumn.position.set(0, 0.47, 0.02)
      support.add(supportColumn)
      const cradlePad = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.055, 0.38), dark)
      cradlePad.position.set(0, 1.005, 0.02)
      support.add(cradlePad)
      const cradleContact = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.02, 0.24), new THREE.MeshBasicMaterial({ color: 0x143d4b, transparent: true, opacity: 0.9 }))
      cradleContact.position.set(0, 1.045, 0.02)
      support.add(cradleContact)
      line(support, [new THREE.Vector3(-0.36, 0.03, 0), new THREE.Vector3(-0.22, 0.74, 0), new THREE.Vector3(0, 1.02, 0), new THREE.Vector3(0.22, 0.74, 0), new THREE.Vector3(0.36, 0.03, 0)], 0x2d6579, 0.9)
      line(support, [new THREE.Vector3(-0.3, 0.08, -0.18), new THREE.Vector3(0, 0.94, 0), new THREE.Vector3(0.3, 0.08, 0.18)], 0x49c7ff, 0.64)
      line(support, [new THREE.Vector3(-0.32, 0.96, -0.04), new THREE.Vector3(-0.32, 1.13, -0.04), new THREE.Vector3(0.32, 1.13, -0.04), new THREE.Vector3(0.32, 0.96, -0.04)], 0x49c7ff, 0.72)
    })

    const laserTarget = new THREE.Vector3(0.92, -0.69, 0.66)
    const laserEmitter = new THREE.Vector3(0.92, 0.18, 0.86)
    const armBasePosition = new THREE.Vector3(2.45, -1.83, -0.4)
    const armElbow = new THREE.Vector3(1.78, -0.28, 0.18)
    const arm = new THREE.Group()
    assembly.add(arm)

    const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.18, 6), frame)
    armBase.position.copy(armBasePosition)
    arm.add(armBase)
    const armBaseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 6), cyan)
    armBaseRing.position.copy(armBasePosition).add(new THREE.Vector3(0, 0.11, 0))
    arm.add(armBaseRing)
    const shoulderJoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 1), machine)
    arm.add(shoulderJoint)
    const elbowJoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), machine)
    arm.add(elbowJoint)
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.11, 1, 6), armMetal)
    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.085, 1, 6), armMetal)
    const upperArmGuide = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), cyan)
    const foreArmGuide = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), cyan)
    arm.add(upperArm, foreArm, upperArmGuide, foreArmGuide)

    const laserHead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6), machine)
    const laserLens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), new THREE.MeshBasicMaterial({ color: 0xffe6ae, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending }))
    arm.add(laserHead, laserLens)
    const laserPositions = new Float32Array(6)
    const laserGeometry = new THREE.BufferGeometry()
    laserGeometry.setAttribute('position', new THREE.BufferAttribute(laserPositions, 3))
    const laserBeam = new THREE.Line(laserGeometry, new THREE.LineBasicMaterial({ color: 0xffbd58, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }))
    const laserCoreGeometry = new THREE.BufferGeometry()
    laserCoreGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
    const laserCore = new THREE.Line(laserCoreGeometry, new THREE.LineBasicMaterial({ color: 0xfff7db, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }))
    arm.add(laserBeam, laserCore)

    const polishPoint = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 16), ember)
    polishPoint.position.copy(laserTarget)
    assembly.add(polishPoint)
    const polishGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd067, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending }))
    polishGlow.scale.set(0.3, 0.3, 0.3)
    polishGlow.position.copy(polishPoint.position)
    assembly.add(polishGlow)

    const sparkCount = 340
    const sparkGeometry = new THREE.BufferGeometry()
    const sparkPositions = new Float32Array(sparkCount * 3)
    const sparkColorData = new Float32Array(sparkCount * 3)
    const sparkVelocity: THREE.Vector3[] = []
    const sparkPhase: number[] = []
    const sparkColors = [new THREE.Color(0xfff7cb), new THREE.Color(0xffbd43), new THREE.Color(0xff751c)]

    for (let index = 0; index < sparkCount; index += 1) {
      const angle = 0.08 + Math.random() * 1.02
      const speed = 0.85 + Math.random() * 2.9
      sparkVelocity.push(new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed, (Math.random() - 0.5) * 0.85))
      sparkPhase.push(Math.random())
      const color = sparkColors[index % sparkColors.length]
      sparkColorData.set([color.r, color.g, color.b], index * 3)
      const life = sparkPhase[index]
      sparkPositions[index * 3] = laserTarget.x + sparkVelocity[index].x * life
      sparkPositions[index * 3 + 1] = laserTarget.y + sparkVelocity[index].y * life - life * life * 2.45
      sparkPositions[index * 3 + 2] = laserTarget.z + sparkVelocity[index].z * life
    }
    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3))
    sparkGeometry.setAttribute('color', new THREE.BufferAttribute(sparkColorData, 3))
    const sparks = new THREE.Points(sparkGeometry, new THREE.PointsMaterial({ color: 0xffffff, vertexColors: true, size: 0.046, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }))
    assembly.add(sparks)

    const ambientParticles = new THREE.BufferGeometry()
    const particlePositions = new Float32Array(110 * 3)
    for (let index = 0; index < particlePositions.length; index += 3) {
      particlePositions[index] = (Math.random() - 0.5) * 6.7
      particlePositions[index + 1] = (Math.random() - 0.5) * 5.6
      particlePositions[index + 2] = -1.1 + Math.random() * 0.5
    }
    ambientParticles.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    const dust = new THREE.Points(ambientParticles, new THREE.PointsMaterial({ color: 0x49c7ff, size: 0.018, transparent: true, opacity: 0.33, sizeAttenuation: true }))
    assembly.add(dust)

    assembly.add(new THREE.HemisphereLight(0x9de7ff, 0x030606, 2.2))
    const keyLight = new THREE.DirectionalLight(0xe5f9ff, 2.6)
    keyLight.position.set(-3.4, 4, 5.2)
    assembly.add(keyLight)
    const bladeLight = new THREE.PointLight(0x38c9ff, 32, 7, 2)
    bladeLight.position.set(-0.4, -0.2, 2.8)
    assembly.add(bladeLight)
    const forgeLight = new THREE.PointLight(0xff8f17, 50, 5.5, 2)
    forgeLight.position.set(1.1, -0.4, 2.2)
    assembly.add(forgeLight)

    const pointer = new THREE.Vector2(0.66, 0.5)
    root.dataset.forgeBench = 'refractory-workbench'
    const onPointerMove = (event: PointerEvent) => {
      const bounds = root.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) return

      pointer.x = THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width, 0, 1)
      pointer.y = THREE.MathUtils.clamp((event.clientY - bounds.top) / bounds.height, 0, 1)
      root.dataset.laserControl = `${Math.round(pointer.x * 100)}`
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })

    const updateLaserRig = () => {
      laserTarget.x = THREE.MathUtils.clamp(-1.2 + pointer.x * 3.55, -1.15, 2.25)
      laserTarget.y = -0.69
      laserTarget.z = 0.66
      laserEmitter.set(laserTarget.x + 0.07, 0.26, 0.9)
      armElbow.set((armBasePosition.x + laserEmitter.x) * 0.5 + 0.22, 0.45 + (1 - pointer.y) * 0.18, 0.28)

      shoulderJoint.position.copy(armBasePosition)
      elbowJoint.position.copy(armElbow)
      setSegment(upperArm, armBasePosition, armElbow)
      setSegment(foreArm, armElbow, laserEmitter)
      setSegment(upperArmGuide, armBasePosition.clone().lerp(armElbow, 0.14).add(new THREE.Vector3(0, 0.03, 0.03)), armElbow.clone().lerp(armBasePosition, 0.14).add(new THREE.Vector3(0, 0.03, 0.03)))
      setSegment(foreArmGuide, armElbow.clone().lerp(laserEmitter, 0.16).add(new THREE.Vector3(0, 0.025, 0.025)), laserEmitter.clone().lerp(armElbow, 0.16).add(new THREE.Vector3(0, 0.025, 0.025)))
      laserHead.position.copy(laserEmitter)
      laserHead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(laserTarget, laserEmitter).normalize())
      laserLens.position.copy(laserEmitter).lerp(laserTarget, 0.12)
      laserLens.quaternion.copy(laserHead.quaternion)
      laserPositions.set([laserEmitter.x, laserEmitter.y, laserEmitter.z, laserTarget.x, laserTarget.y, laserTarget.z])
      laserGeometry.attributes.position.needsUpdate = true
      const corePositions = laserCoreGeometry.attributes.position.array as Float32Array
      corePositions.set([laserEmitter.x, laserEmitter.y, laserEmitter.z, laserTarget.x, laserTarget.y, laserTarget.z])
      laserCoreGeometry.attributes.position.needsUpdate = true
      polishPoint.position.copy(laserTarget)
      polishGlow.position.copy(laserTarget)
    }

    updateLaserRig()

    const resize = () => {
      const { width, height } = root.getBoundingClientRect()
      if (!width || !height) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(root)
    resize()

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const clock = new THREE.Clock()
    let frameId = 0
    const render = () => {
      const elapsed = clock.getElapsedTime()

      if (!reduceMotion) {
        assembly.rotation.y += ((pointer.x - 0.5) * 0.11 - 0.14 - assembly.rotation.y) * 0.024
        assembly.rotation.x += ((0.5 - pointer.y) * 0.045 + 0.08 - assembly.rotation.x) * 0.024
        updateLaserRig()
        polishPoint.scale.setScalar(0.82 + Math.sin(elapsed * 23) * 0.22)
        polishGlow.scale.setScalar(0.21 + Math.sin(elapsed * 18) * 0.035)
        dust.rotation.y = elapsed * 0.03

        for (let index = 0; index < sparkCount; index += 1) {
          const life = (elapsed * 0.95 + sparkPhase[index]) % 1
          if (life < 0.03) {
            const angle = 0.15 + Math.random() * 1.16
            const speed = 1.05 + Math.random() * 3.15
            sparkVelocity[index].set(Math.cos(angle) * speed, Math.sin(angle) * speed, (Math.random() - 0.5) * 0.85)
          }
          const velocity = sparkVelocity[index]
          sparkPositions[index * 3] = laserTarget.x + velocity.x * life
          sparkPositions[index * 3 + 1] = laserTarget.y + velocity.y * life - life * life * 2.45
          sparkPositions[index * 3 + 2] = laserTarget.z + velocity.z * life
        }
        sparkGeometry.attributes.position.needsUpdate = true
      }

      renderer.render(scene, camera)
      frameId = requestAnimationFrame(render)
    }
    render()

    disposeScene = () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('pointermove', onPointerMove)
      resizeObserver.disconnect()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  } catch {
    // Leave the CSS fallback visible when WebGL is unavailable.
  }
}

onMounted(() => {
  if (sceneRoot.value) initializeScene(sceneRoot.value)
})

onBeforeUnmount(() => disposeScene?.())
</script>

<template>
  <div ref="sceneRoot" class="blade-forge-scene" aria-hidden="true">
    <div class="forge-fallback"><span></span></div>
  </div>
</template>

<style scoped>
.blade-forge-scene { height: min(84vh, 740px); pointer-events: none; position: absolute; right: clamp(-9rem, -7vw, -3rem); top: clamp(0.5rem, 2vh, 1.5rem); width: min(82vw, 1180px); z-index: -1; }
.blade-forge-scene :deep(canvas) { height: 100%; inset: 0; position: absolute; width: 100%; }
.forge-fallback { border: 1px solid color-mix(in srgb, var(--electric) 45%, transparent); height: 28%; left: 9%; position: absolute; top: 58%; transform: perspective(420px) rotateX(58deg); width: 76%; }
.forge-fallback::before { background: linear-gradient(90deg, transparent, var(--electric), transparent); box-shadow: 0 0 22px var(--electric); content: ''; height: 3px; left: 18%; position: absolute; top: -63%; transform: rotate(-4deg); width: 68%; }
.forge-fallback span { background: #ffad26; box-shadow: 0 0 18px #ffad26; height: 9px; left: 64%; position: absolute; top: -58%; width: 9px; }
@media (max-width: 760px) { .blade-forge-scene { height: 480px; opacity: .82; right: -14rem; top: 17%; width: 650px; } }
</style>
