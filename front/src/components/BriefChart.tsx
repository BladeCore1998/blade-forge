import { format, type Block, type Stats } from '../lib/brief'

const numberLabel = (n: number) => format(n).length > 10 ? n.toExponential(2) : format(n)
function shortName(name: string, max: number) {
  const chars = Array.from(name)
  return chars.length > max ? chars.slice(0, max).join('') + '…' : name
}

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const scale = Math.max(...values.map(Math.abs)) || 1
  const data = values.map(n => n / scale)
  const low = Math.min(...data)
  const span = Math.max(...data) - low
  const line = data.map((n, i) => (i * 76 / (data.length - 1)) + ',' + (span ? 26 - (n - low) / span * 22 : 15)).join(' ')
  return <svg viewBox="-2 0 80 32" aria-hidden="true" className="bf-spark">
    <polygon points={line + ' 76,32 0,32'} fill="currentColor" opacity=".09" />
    <polyline points={line} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
}

export default function BriefChart({ stats, color, block, page }: { stats: Stats; color: string; block: Block; page: number }) {
  const { series } = stats
  const line = block.chart === 'line' && series.length > 1
  const horizontal = block.chart === 'horizontal'
  const width = horizontal ? 600 : Math.max(600, series.length * 96)
  const cross = stats.groupNames.length === 2
  const height = horizontal ? 44 * series.length + 8 : cross ? 236 : 216
  const compact = !horizontal && series.length <= 6 && series.every(p =>
    Array.from(p.name).length <= 4 && format(p.value).length <= 6)
  const shortBars = horizontal && series.every(p => Array.from(p.name).length <= 5 && format(p.value).length <= 7)
  // 先归一化以兼容负值、全零及接近数值范围边界的输入。
  const scale = Math.max(...series.map(p => Math.abs(p.value))) || 1
  const values = series.map(p => p.value / scale)
  const high = Math.max(0, ...values)
  const low = Math.min(0, ...values)
  const ratio = (n: number) => (n - low) / (high - low || 1)
  const y = (n: number) => 166 - ratio(n) * 132
  const x = (n: number) => 150 + ratio(n) * 342
  const points = series.map((p, i) => ({ ...p, x: (i + .5) * width / series.length, y: y(values[i]) }))
  const path = points.map(p => p.x + ',' + p.y).join(' ')
  const first = points[0]
  const last = points.at(-1)!
  const gradient = 'area-' + page + '-' + block.id
  return (
    <div className="brief-chart" data-compact={compact || shortBars}>
      <svg xmlns="http://www.w3.org/2000/svg" role="img"
        aria-label={series.map(p => p.name + ' ' + format(p.value)).join('，')}
        viewBox={`0 0 ${width} ${height}`} width={width} height={height}
        fontFamily="Arial, Microsoft YaHei, sans-serif" fontSize="14" textAnchor="middle"
        style={{ minWidth: Math.ceil(width * 12 / 14) }}>
        {horizontal ? points.map((p, i) => (
          <g key={i} transform={`translate(0,${26 + i * 44})`}>
            <title>{p.name + ' · ' + format(p.value)}</title>
            <text x="0" y="5" textAnchor="start" fill="#393749">
              {cross ? stats.groupValues[i].map(label => shortName(label, 4)).join(' / ') : shortName(p.name, 8)}
            </text>
            <rect x="150" y="-9" width="342" height="18" rx="4" fill="#f1f1f7"/>
            <rect x={Math.min(x(0), x(values[i]))} y="-9" width={Math.abs(x(values[i]) - x(0))}
              height="18" rx="4" fill={color} opacity={i === stats.peakIndex ? 1 : .64}/>
            {low < 0 && <path d={`M${x(0)} -12v24`} stroke="#706d80"/>}
            <text x="596" y="5" textAnchor="end" fill="#282636" fontWeight="bold">{numberLabel(p.value)}</text>
          </g>
        )) : <>
          {[0, 1, 2, 3].map(i => <path key={i} d={`M0 ${34 + i * 44}h${width}`} stroke="#dcdae9" strokeDasharray="4 5" />)}
          <path d={`M0 ${y(0)}h${width}`} stroke="#cbc9d8" />
          {line && <>
            <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={color} stopOpacity=".28"/><stop offset="1" stopColor={color} stopOpacity=".015"/>
            </linearGradient></defs>
            <polygon fill={'url(#' + gradient + ')'} points={path + ' ' + last.x + ',' + y(0) + ' ' + first.x + ',' + y(0)} />
            <polyline points={path} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round"/>
          </>}
          {points.map((p, i) => {
            const top = i === stats.peakIndex
            return <g key={i}>
              <title>{p.name + ' · ' + format(p.value)}</title>
              {line ? <>
                {top && <circle cx={p.x} cy={p.y} r="11" fill={color} opacity=".15"/>}
                <circle cx={p.x} cy={p.y} r="5" stroke={top ? 'white' : color} strokeWidth="2.5" fill={top ? color : 'white'} />
              </> : <rect x={p.x - 22} y={Math.min(p.y, y(0))} width="44" height={Math.abs(p.y - y(0))}
                rx="4" fill={color} opacity={top ? 1 : .72}/>}
              <text x={p.x} y={p.y + (p.value < 0 ? 23 : -13)} fill={top ? color : '#393749'} fontWeight="bold">
                {numberLabel(p.value)}
              </text>
              <text x={p.x} y="207" fill="#59586d">
                {cross ? stats.groupValues[i].map((label, j) =>
                  <tspan x={p.x} dy={j * 20} key={j}>{shortName(label, 5)}</tspan>) : shortName(p.name, 5)}
              </text>
            </g>
          })}
        </>}
      </svg>
    </div>
  )
}
