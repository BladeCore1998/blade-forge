import { ArrowUpRight } from 'lucide-react'
import type { Experiment } from '../config/site'
import { tintThumbnail } from '../lib/studios/elaina/iris'
import UnitMark from './UnitMark'

export default function ExperimentCard({ unit }: { unit: Experiment }) {
  const visual = !('description' in unit)
  return (
    <a className={'unit experiment-card' + (visual ? ' visual' : '')} data-unit={unit.id} href={unit.to}>
      <img src={'/studios/' + unit.id + (visual || unit.id === 'brief' ? '.webp' : '.svg')} alt="" width={visual ? 800 : 1440} height="480"
        onLoad={unit.id === 'elaina' ? e => tintThumbnail(e.currentTarget, 'cover') : undefined} />
      <div className="caption">
        {!visual && <UnitMark unit={unit.id} />}
        <div>
          <span className="unit-label">{unit.label}</span>
          <h3>{unit.title}</h3>
        </div>
        <ArrowUpRight className="arrow" size={21} aria-hidden="true" />
      </div>
    </a>
  )
}
