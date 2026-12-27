import { Document, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { highlights, tableRows, type Brief, type Block } from './brief'

async function picture(src: string, chart: boolean) {
  const image = new Image()
  image.src = src
  await image.decode()
  const ratio = Math.min(600 / image.naturalWidth, 780 / image.naturalHeight, 1)
  const width = Math.round(image.naturalWidth * ratio) || 1
  const height = Math.round(image.naturalHeight * ratio) || 1
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new ImageRun({
    type: 'png', data: canvas.toDataURL(), transformation: { width, height },
    altText: { name: chart ? '统计图' : '插图', title: '', description: '' },
  })
}

// 正文和表格保留原生 Word 结构，只有图表和插图栅格化。
async function wordSection(brief: Brief, charts: SVGSVGElement[]) {
  const color = brief.color.slice(1)
  const children: (Paragraph | Table)[] = []
  const paragraph = (text: string, size: number, bold = false, alignment: Block['align'] = 'left') => {
    for (const line of text.split('\n')) {
      children.push(new Paragraph({
        alignment, spacing: { before: 120, after: 120, line: 360 },
        children: [new TextRun({ text: line, size, bold, color: bold ? color : '262436' })],
      }))
    }
  }
  paragraph(brief.title, 40, true, 'center')
  paragraph([brief.byline, brief.stats.scope].filter(Boolean).join('     '), 20, false, 'center')
  let chartIndex = 0
  for (const block of brief.blocks) {
    const stats = block.stats ?? brief.stats
    if (block.stats) paragraph([stats.dimension, stats.metric, stats.scope].join(' · '), 18)
    const size = block.size === 'large' ? 28 : block.size === 'small' ? 20 : 24
    if (block.kind === 'text') {
      paragraph(block.text, size, block.bold, block.align)
      continue
    }
    if (block.kind !== 'image' && block.text) paragraph(block.text, size + 4, true, block.align)
    if (block.kind === 'summary') {
      const items = highlights(stats, block.summary)
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [new TableRow({
          children: items.map(({ label, value }) => new TableCell({
            width: { size: 100 / items.length, type: WidthType.PERCENTAGE },
            shading: { fill: 'F6F7FA' },
            children: [
              new Paragraph({ alignment: 'center', spacing: { before: 120 }, children: [new TextRun({ text: label, size: 20, color: '565562' })] }),
              new Paragraph({ alignment: 'center', spacing: { before: 60, after: 120 }, children: [new TextRun({ text: value, size: 30, color, bold: true })] }),
            ],
          })),
        })],
      }))
    }
    if (block.kind === 'table') {
      const rows = tableRows(stats, block.share)
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: rows.map((row, i) => new TableRow({
          tableHeader: i === 0,
          children: row.map((cell, j) => new TableCell({
            shading: { fill: !i ? color : i % 2 ? 'FFFFFF' : 'F6F7FA' },
            children: [new Paragraph({
              alignment: j ? 'right' : 'left', spacing: { before: 75, after: 75 },
              children: [new TextRun({ text: cell, size: 21, bold: !i || i === rows.length - 1, color: i ? '262436' : 'FFFFFF' })],
            })],
          })),
        })),
      }))
    }
    if (block.kind === 'chart' || block.kind === 'image') {
      const chart = block.kind === 'chart'
      const source = chart
        ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(charts[chartIndex++]))
        : block.image!
      children.push(new Paragraph({ alignment: 'center', children: [await picture(source, chart)] }))
      if (!chart && block.text) paragraph(block.text, 20, false, 'center')
    }
  }
  return { children, properties: {
    page: { margin: { left: 1350, right: 1350, top: 1000, bottom: 1000 } },
  } }
}

export async function exportWord(reports: { brief: Brief; charts: SVGSVGElement[] }[]) {
  const sections = []
  for (const { brief, charts } of reports) {
    sections.push(await wordSection(brief, charts))
  }
  return Packer.toBlob(new Document({ sections }))
}
