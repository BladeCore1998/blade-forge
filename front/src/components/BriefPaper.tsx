import { highlights, tableRows, type Brief, type Block } from '../lib/brief'
import BriefChart, { Sparkline } from './BriefChart'
import BriefCover from './BriefCover'

export default function BriefPaper({ brief, selected, onSelect, onMove, page = 0 }: {
  brief: Brief
  page?: number
  selected: number
  onSelect?: (id: number) => void
  onMove?: (from: number, to: number) => void
}) {
  const { title, byline, blocks, color } = brief
  function selectable(id: number) {
    if (!onSelect) return {}
    const index = blocks.findIndex(b => b.id === id)
    return {
      'data-block': id,
      tabIndex: 0,
      'data-selected': id === selected,
      onClick: () => onSelect(id),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(id)
        } else if (e.altKey && onMove && id && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault()
          onMove(index, index + (e.key === 'ArrowUp' ? -1 : 1))
        }
      },
    }
  }
  function content(block: Block) {
    const stats = block.stats ?? brief.stats
    switch (block.kind) {
      case 'text': return <p>{block.text || '输入正文'}</p>
      case 'heading': return <h3>{block.text || '输入小标题'}</h3>
      case 'image': return <>
        {block.image ? <img src={block.image} alt={block.text} /> : <p className="bf-image-empty">选择本地图片</p>}
        {block.text && <small>{block.text}</small>}
      </>
      case 'summary': return <>
        {block.text && <h3>{block.text}</h3>}
        <dl>{highlights(stats, block.summary).map(({ label, value, values }, i) =>
          <div key={i}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            {value.length <= 7 && <Sparkline values={values}/>}
          </div>)}</dl>
      </>
      case 'chart': return <>
        {block.text && <h3>{block.text}</h3>}
        <BriefChart stats={stats} color={color} block={block} page={page}/>
      </>
      case 'table': {
        const [columns, ...rows] = tableRows(stats, block.share)
        return <>
          {block.text && <h3>{block.text}</h3>}
          <div className="bf-report-table"><table>
            <thead><tr>{columns.map((cell, i) => <th key={i}>{cell}</th>)}</tr></thead>
            <tbody>{rows.map((row, i) =>
              <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
            )}</tbody>
          </table></div>
        </>
      }
    }
  }
  return (
    <article className="brief-paper" aria-label="简报预览" style={{ '--report': color } as React.CSSProperties}>
      <header {...selectable(0)} data-cover={brief.cover}>
        <BriefCover cover={brief.cover} color={color} page={page}/>
        <h2>{title || '未命名简报'}</h2>
        <div>{byline && <span>{byline}</span>}<span>{brief.stats.scope}</span></div>
      </header>
      <div className="brief-body">
        {blocks.map(block =>
          <section key={block.id} {...selectable(block.id)} className={block.half ? 'half' : ''}
            style={{ textAlign: block.align, fontSize: block.size === 'large' ? '1.2em' : block.size === 'small' ? '.85em' : undefined, fontWeight: block.bold ? 700 : undefined }}>
            {content(block)}
            {block.stats && <small className="bf-scope">{block.stats.dimension} · {block.stats.metric} · {block.stats.scope}</small>}
          </section>
        )}
      </div>
    </article>
  )
}
