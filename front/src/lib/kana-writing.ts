export type Point = { x: number; y: number }

function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export function pointBetween(a: Point, b: Point, fraction: number): Point {
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction }
}

const divisions = 32

// 笔画用 109 × 109 字帖坐标表示。按弧长等距采样，减少书写速度和设备采样率的影响。
export function sampleStroke(path: SVGPathElement) {
  const length = path.getTotalLength()
  const points = Array.from({ length: divisions + 1 }, (_, i) => path.getPointAtLength(i * length / divisions))
  return { length, points }
}

export type Stroke = ReturnType<typeof sampleStroke>

export function checkStroke(ink: Point[], guide: { length: number; points: Point[] }): string {
  const { length, points } = guide
  const start = points[0]
  const end = points[divisions]
  if (ink.length < 2) return '按住起笔处，写完这一笔再松开。'
  const first = ink[0]
  const last = ink[ink.length - 1]
  if (distance(first, end) < 10 && distance(last, start) < 10 && distance(first, end) + 4 < distance(first, start)) {
    return '方向反了，试着从另一端起笔。'
  }
  if (distance(first, start) > 13) return '起笔位置偏了，先看这一笔从哪里开始。'
  const lengths = [0]
  for (let i = 1; i < ink.length; i++) lengths.push(lengths[i - 1] + distance(ink[i - 1], ink[i]))
  const total = lengths[ink.length - 1]
  if (total < length * .55) return '这一笔还没写完，试着一口气写到末尾。'
  if (total > length * 1.85) return '这一笔绕得有些远，注意停笔的位置。'
  if (distance(last, end) > 14) return '收笔位置偏了，看看最后一段的走向。'

  let offset = 1
  let sum = 0
  let worst = 0
  for (let i = 0; i <= divisions; i++) {
    const target = i * total / divisions
    while (offset < ink.length - 1 && lengths[offset] < target) offset++
    const from = lengths[offset - 1]
    const t = (target - from) / (lengths[offset] - from || 1)
    const error = distance(pointBetween(ink[offset - 1], ink[offset], t), points[i])
    sum += error
    worst = Math.max(worst, error)
  }
  if (sum / points.length > 9 || worst > 19) return '中间的走向有些偏，点笔画小图看分步示范。'
  return ''
}
