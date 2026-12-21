import { format, highlights, tableRows, type Brief, type Block, type Stats } from '../lib/brief'

function Chart({ stats, color, line, id }: { stats: Stats; color: string; line: boolean; id: number }) {
  const { series } = stats
  const width = Math.max(600, series.length * 88)
  const compact = series.length <= 6 && series.every(p =>
    Array.from(p.name).length <= 4 && format(p.value).length <= 6)
  const scale = Math.max(...series.map(p => Math.abs(p.value))) || 1
  const values = series.map(p => p.value / scale)
  const high = Math.max(0, ...values)
  const low = Math.min(0, ...values)
  const y = (n: number) => 34 + (high - n) * 126 / (high - low || 1)
  const points = series.map((p, i) => ({ ...p, x: (i + 0.5) * width / series.length, y: y(values[i]) }))
  const path = points.map(p => p.x + ',' + p.y).join(' ')
  return (
    <div className="brief-chart" data-compact={compact}>
      <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label={series.map(p => p.name + ' ' + format(p.value)).join('，')}
        viewBox={`0 0 ${width} 220`} width={width} height="220" fontFamily="Arial, Microsoft YaHei, sans-serif"
        style={{ minWidth: Math.ceil(width * 12 / 14) }} fontSize="14" textAnchor="middle">
        {[0, 1, 2, 3].map(i => <path key={i} d={`M0 ${34 + i * 42}h${width}`} stroke="#e1dfea" strokeDasharray="4 4" />)}
        <path d={`M0 ${y(0)}h${width}`} stroke="#acaabb" />
        {line && <>
          <defs><linearGradient id={'area-' + id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={color} stopOpacity=".24"/><stop offset="1" stopColor={color} stopOpacity=".015"/>
          </linearGradient></defs>
          <polygon fill={'url(#area-' + id + ')'} points={path + ' ' + points.at(-1)!.x + ',' + y(0) + ' ' + points[0].x + ',' + y(0)} />
          <polyline points={path} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
        </>}
        {points.map(p => (
          <g key={p.name}>
            <title>{p.name + ' · ' + format(p.value)}</title>
            {line
              ? <circle cx={p.x} cy={p.y} r="5" stroke={color} strokeWidth="3" fill="white" />
              : <rect x={p.x - 22} y={Math.min(p.y, y(0))} width="44" height={Math.abs(p.y - y(0))} rx="2" fill={color} />}
            <text x={p.x} y={p.y + (p.value < 0 ? 21 : -10)} fill="#282636" fontWeight="bold">
              {format(p.value).length > 10 ? p.value.toExponential(2) : format(p.value)}
            </text>
            <text x={p.x} y="206" fill="#49475b">{Array.from(p.name).length > 5 ? Array.from(p.name).slice(0, 5).join('') + '…' : p.name}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

export default function BriefPaper({ brief, selected, onSelect }: {
  brief: Brief
  selected: number
  onSelect?: (id: number) => void
}) {
  const { title, byline, blocks, color } = brief
  function selectable(id: number) {
    if (!onSelect) return {}
    return {
      'data-block': id,
      tabIndex: 0,
      'data-selected': id === selected,
      onClick: () => onSelect(id),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(id)
        }
      },
    }
  }
  function content(block: Block) {
    const stats = block.stats ?? brief.stats
    switch (block.kind) {
      case 'text': return <p>{block.text || '输入正文'}</p>
      case 'heading': return <h3 style={{ color }}>{block.text || '输入小标题'}</h3>
      case 'image': return <>
        {block.image ? <img src={block.image} alt={block.text} /> : <p>选择本地图片</p>}
        {block.text && <small>{block.text}</small>}
      </>
      case 'summary': return <>
        {block.text && <h3>{block.text}</h3>}
        <dl>{highlights(stats).map(([label, value], i) =>
          <div key={i}><dt>{label}</dt><dd style={{ color }}>{value}</dd></div>)}</dl>
      </>
      case 'chart': return <>
        <h3>{block.text}</h3>
        <Chart stats={stats} color={color} line={block.chart === 'line'} id={block.id} />
      </>
      case 'table': return <>
        <h3>{block.text}</h3>
        <table>
          <thead style={{ color }}><tr>{tableRows(stats)[0].map((cell, i) => <th key={i}>{cell}</th>)}</tr></thead>
          <tbody>{tableRows(stats).slice(1).map((row, i) =>
            <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
          )}</tbody>
        </table>
      </>
    }
  }
  return (
    <article className="brief-paper" aria-label="简报预览" style={{ '--report': color } as React.CSSProperties}>
      <header {...selectable(0)} style={{ borderColor: color }}>
        <svg viewBox="0 0 300 96" aria-hidden="true" fill="none" stroke={color}>
          {Array.from({ length: 26 }, (_, i) =>
            <path key={i} opacity={.16 + i * .016} d={`M0 ${88 - i} C110 ${130 - i * 2},130 ${-90 + i * 5},300 ${32 + i * 2.3}`} />)}
        </svg>
        <h2>{title || '未命名简报'}</h2>
        <div><span>{byline}</span><span>{brief.stats.scope}</span></div>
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
