import type { Crop, Point } from '../elaina'
import type { Shot } from './voyage'

type View = { width: number; height: number }
const portrait = { width: 1192, height: 1686 }
export const panorama = { width: 1672, height: 941 }

// 取景数据沿用风景的默认位置，将其对齐眼睛，并让两端仍可到达原画边界。
function align(value: number, from: number, to: number) {
  if (value === from) return to
  return value < from ? to * value / from : to + (1 - to) * (value - from) / (1 - from)
}

export function flightView({ width, height }: View, shot: Shot, crop: Crop) {
  const full = shot === 'full'
  const face = shot === 'face'
  const art = full ? panorama : portrait
  const cover = Math.max(width / art.width, height / art.height)
  // 极窄或超宽窗口给双眼和下巴留空间，手动放大仍可查看局部。
  const closeup = Math.min(Math.max(width / 648, height / 524), width / 278, height / 376)
  // 宽屏给帽尖和靴底留出天空，竖屏给两只鞋和右手留出宽度。超出画稿的只有云层。
  const fit = full ? Math.min(cover, width / 720, height / 766)
    : face ? Math.max(cover, closeup) : Math.max(width / art.width, height / 1052)
  const scale = fit * crop.zoom / 100
  const w = art.width * scale, h = art.height * scale
  function axis(size: number, extent: number, eye: number, focus: number, value: number, origin: number) {
    const extra = extent - size
    if (extra <= 0) return { offset: -extra / 2, pan: () => origin }
    const center = Math.max(0, Math.min(1, (eye * scale - size * focus) / extra))
    return {
      offset: -extra * align(value, origin, center),
      pan: (offset: number) => align(Math.max(0, Math.min(1, -offset / extra)), center, origin),
    }
  }
  const half = width / fit / 2
  const middle = Math.min(480 + half, 920, Math.max(814, 1450 - half))
  const horizontal = full ? axis(width, w, middle, .5, crop.x, .18)
    : axis(width, w, 850, face ? .512 : width > height ? .69 : .578, crop.x, .18)
  const vertical = full ? axis(height, h, 478, .5, crop.y, .5)
    : axis(height, h, 452, face ? .51 : width > height ? .46 : .37, crop.y, .5)
  return { w, h, x: horizontal.offset, y: vertical.offset, panX: horizontal.pan, panY: vertical.pan }
}

// 拖动和缩放使用实际可见的原画区域。缩放时保持指针或双指中心下的像素不动。
export function reframeFlight(
  view: View, shot: Shot, crop: Crop, delta: Point, zoom: number, anchor?: Point,
): Crop {
  zoom = Math.max(100, Math.min(200, Math.round(zoom)))
  if (!anchor && !delta.x && !delta.y) return { ...crop, zoom }
  const before = flightView(view, shot, crop)
  const after = flightView(view, shot, { ...crop, zoom })
  const ratio = zoom / crop.zoom
  const offset = (key: keyof Point, size: number) =>
    before[key] * ratio + size * (delta[key] + (anchor?.[key] ?? .5) * (1 - ratio))
  return { zoom, x: after.panX(offset('x', view.width)), y: after.panY(offset('y', view.height)) }
}
