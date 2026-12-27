type Color = string | CanvasGradient

// 坐标以双眼高度为零点。曲线按导出尺寸直接栅格化，细线在放大时也保留边缘。
export function pens(ctx: CanvasRenderingContext2D) {
  function fill(outline: string, color: Color, edge?: Color, width = 2) {
    const shape = new Path2D(outline)
    ctx.fillStyle = color
    ctx.fill(shape)
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = width
      ctx.stroke(shape)
    }
  }

  function line(outline: string, color: Color, width = 1.5) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(new Path2D(outline))
  }

  function oval(x: number, y: number, rx: number, ry: number, color: Color, turn = 0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, turn, 0, 2 * Math.PI)
    ctx.fill()
  }

  function grad(x: number, y: number, u: number, v: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(x, y, u, v)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }

  function blush(x: number, y: number, w: number, h: number, color: string) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  function pivot(x: number, y: number, angle: number, draw: () => void) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.translate(-x, -y)
    draw()
    ctx.restore()
  }
  return { ctx, fill, line, oval, grad, blush, pivot }
}

export type Pens = ReturnType<typeof pens>
export const gold = (p: Pens, x: number, y: number, size: number) =>
  p.grad(x, y - size, x + size * .4, y + size, '#fff8c4', '#f5b359', '#fff8c1', '#b65b39', '#ffcb68')
