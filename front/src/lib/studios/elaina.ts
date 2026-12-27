// 以双眼的中点对齐不同造型，坐标相对立绘原图。
export const portraits = [
  { id: 'witch', name: '灰之魔女', eyeX: .625, eyeY: .385, phoneX: .50, tint: '#a987a3' },
  { id: 'letter', name: '春日来信', eyeX: .57, eyeY: .316, phoneX: .51, tint: '#91badc' },
  { id: 'festival', name: '花见和服', eyeX: .595, eyeY: .32, phoneX: .46, tint: '#df99bb' },
  { id: 'lamp', name: '提灯夜行', eyeX: .505, eyeY: .435, phoneX: .59, tint: '#436b7d' },
  { id: 'winter', name: '冬日可可', eyeX: .49, eyeY: .395, phoneX: .50, tint: '#bd8c99' },
]

export const effects = { petals: '花瓣', lights: '流萤', snow: '落雪' }
export type Effect = keyof typeof effects
export const lighting = {
  natural: { name: '自然', high: '#fff6d7', low: '#82bda9' },
  mist: { name: '晨雾', high: '#ffefe4', low: '#6cc8da' },
  sunset: { name: '夕照', high: '#ffd477', low: '#c34b68' },
  moon: { name: '月光', high: '#a1ddff', low: '#41439a' },
}
export type Lighting = keyof typeof lighting
export type Scene = {
  id: string; name: string; location: string; greeting: string; effect: Effect
  light: string; shade: string; ink: string; petal: string; focus: number
  photo?: { image: HTMLCanvasElement; thumb: string }
}
export const scenes: Scene[] = [
  {
    id: 'harbor', name: '晴日海港', location: 'Blue Harbour', greeting: '从海风吹来的地方，寄一片晴天给你。', effect: 'petals',
    light: '#fff1bd', shade: '#356caa13', ink: '#245979', petal: '#fa87ad', focus: .18,
  },
  {
    id: 'meadow', name: '暮色花田', location: 'Amber Hills', greeting: '赶在日落之前，穿过了整片花田。', effect: 'petals',
    light: '#ffba6a', shade: '#a0455529', ink: '#944c36', petal: '#f47759', focus: .275,
  },
  {
    id: 'sakura', name: '樱川春晓', location: 'Sakura River', greeting: '桥边的樱花开了。你那里也入春了吗？', effect: 'petals',
    light: '#ffe2cc', shade: '#84448c1e', ink: '#954365', petal: '#ef6d9c', focus: .21,
  },
  {
    id: 'forest', name: '萤火秘境', location: 'Firefly Woods', greeting: '循着萤火，找到了森林深处的灯。', effect: 'lights',
    light: '#9fe3d4', shade: '#092f5259', ink: '#285c58', petal: '#88dabb', focus: .19,
  },
  {
    id: 'canal', name: '月夜水城', location: 'Moonlit Canal', greeting: '今晚的月亮，落在了水城的窗前。', effect: 'snow',
    light: '#aba7ee', shade: '#23257449', ink: '#50497b', petal: '#beacff', focus: .22,
  },
]

export const formats = [
  { key: 'wide', name: '横幅', width: 2000, height: 1200, scale: 1.13, x: .66, y: .462 },
  { key: 'square', name: '头像', width: 1440, height: 1440, scale: 1.53, x: .5, y: .46 },
  { key: 'phone', name: '壁纸', width: 1080, height: 1920, scale: .84, x: .5, y: .58 },
  { key: 'card', name: '明信片', width: 2000, height: 1400, scale: 1.12, x: .66, y: .46 },
] as const
export type Format = typeof formats[number]
export type Point = { x: number; y: number }
export type Crop = Point & { zoom: number }
export type Layer = 'person' | 'background'

export function bounds(format: Format) {
  return format.key === 'card' ? { left: 48, top: 48, width: 1904, height: 1092 }
    : { left: 0, top: 0, width: format.width, height: format.height }
}

type Subject = { portrait: typeof portraits[number]; scene: Scene; mirror?: boolean }
export type Framing = Record<Layer, Crop>

export function framing(format: Format, { portrait, scene, mirror }: Subject): Framing {
  // 竖幅给手里的提灯、糖苹果留出空间。横构图在帽尖上方留白。
  const phoneX = mirror ? 1 - portrait.phoneX : portrait.phoneX
  const y = format.key === 'wide' || format.key === 'card'
    ? Math.max(format.y, portrait.eyeY * format.scale + .025) : format.y
  return {
    person: { x: format.key === 'phone' ? phoneX : format.x, y, zoom: 100 },
    background: { x: scene.focus, y: .50, zoom: 100 },
  }
}

export const journeys = [
  { name: '海风启程', portrait: portraits[0], scene: scenes[0], warmth: 0, blur: 15, amount: 38 },
  { name: '落日来信', portrait: portraits[1], scene: scenes[1], warmth: 13, blur: 17, amount: 42 },
  { name: '樱花祭', portrait: portraits[2], scene: scenes[2], warmth: 5, blur: 21, amount: 72 },
  { name: '林间灯语', portrait: portraits[3], scene: scenes[3], warmth: -8, blur: 10, amount: 56 },
  { name: '初雪之夜', portrait: portraits[4], scene: scenes[4], warmth: -14, blur: 14, amount: 100 },
]

export function startJourney(journey = journeys[0], format: Format = formats[0]) {
  return {
    ...journey, format, effect: journey.scene.effect, mirror: false, transparent: false,
    crops: formats.map(item => framing(item, journey)), message: '', signature: '', place: '',
    lighting: 'natural' as Lighting, intensity: 65, round: false, outline: 0,
  }
}
export type Composition = ReturnType<typeof startJourney>

export function camera(picture: Composition) {
  return picture.crops[formats.indexOf(picture.format)]
}

// 换装、换景时只替换未经手动调整的默认取景。
export function compose(picture: Composition, change: Partial<Composition>): Composition {
  const next = { ...picture, ...change }
  if (change.crops || (!change.scene && !change.portrait && change.mirror === undefined)) return next
  next.crops = picture.crops.map((crop, index) => {
    const before = framing(formats[index], picture)
    const after = framing(formats[index], next)
    function keep(layer: Layer) {
      const { x, y, zoom } = crop[layer]
      return zoom === 100 && x === before[layer].x && y === before[layer].y ? after[layer] : crop[layer]
    }
    // 自选照片可能是竖图，不能沿用上一张风景的缩放和裁切。
    const changedPhoto = picture.scene.photo !== next.scene.photo
    return { person: keep('person'), background: changedPhoto ? after.background : keep('background') }
  })
  return next
}

// 横幅里保留整张立绘和描边的位置，按画布中心而非眼睛对齐。
export function fitSticker(picture: Composition, aspect: number): Partial<Composition> {
  const format = formats[0]
  const { portrait, mirror } = picture
  const ratio = aspect * format.height / format.width
  const zoom = Math.floor(91 / (format.scale * Math.max(1, ratio)))
  const height = format.scale * zoom / 100
  const person = {
    x: .5 + (portrait.eyeX - .5) * height * ratio * (mirror ? -1 : 1),
    y: .5 + (portrait.eyeY - .5) * height,
    zoom,
  }
  return {
    format, transparent: true, outline: picture.outline || 12,
    crops: picture.crops.map((crop, i) => i === 0 ? { ...crop, person } : crop),
  }
}

export function limitPerson(portrait: Composition['portrait'], format: Format, crop: Crop, transparent = false): Crop {
  // 合成风景时遮住半身像底边，透明贴纸则可以完整露出轮廓。
  const belowEyes = (1 - portrait.eyeY) * format.scale * crop.zoom / 100
  const top = transparent ? .18 : Math.max(.18, 1 - belowEyes)
  return { x: clamp(crop.x, .12, .88), y: clamp(crop.y, top, .82), zoom: crop.zoom }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

// 背景按照溢出部分的比例取景，任意画幅和放大倍率都不能露出空白。
export function backgroundSize(aspect: number, format: Format, zoom: number) {
  const { width, height } = bounds(format)
  const ratio = aspect * height / width
  return { x: Math.max(1, ratio) * zoom / 100, y: Math.max(1, 1 / ratio) * zoom / 100 }
}

export function reframe(
  picture: Composition, layer: Layer, crop: Crop, delta: Point, zoom: number,
  aspect: number, anchor?: Point,
): Crop {
  const { format, portrait } = picture
  zoom = clamp(Math.round(zoom), layer === 'person' ? 60 : 100, 200)
  if (layer === 'person') {
    const point = limitPerson(portrait, format, crop, picture.transparent)
    const center = anchor ?? point
    const scale = zoom / crop.zoom
    return limitPerson(portrait, format, {
      x: center.x + (point.x - center.x) * scale + delta.x,
      y: center.y + (point.y - center.y) * scale + delta.y,
      zoom,
    }, picture.transparent)
  }
  const before = backgroundSize(aspect, format, crop.zoom)
  const after = backgroundSize(aspect, format, zoom)
  function pan(axis: keyof Point) {
    if (after[axis] <= 1) return crop[axis]
    const origin = anchor?.[axis] ?? .5
    const offset = (crop[axis] * (before[axis] - 1) + origin) * zoom / crop.zoom
    return clamp((offset - origin - delta[axis]) / (after[axis] - 1), 0, 1)
  }
  return { x: pan('x'), y: pan('y'), zoom }
}
