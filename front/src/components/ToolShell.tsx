import type { ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { siteConfig, studios, type Experiment } from '../config/site'
import AppHeader from './AppHeader'
import UnitMark from './UnitMark'
import SiteComplianceFooter from './SiteComplianceFooter'

export default function ToolShell({ unit, children }: { unit: Experiment['id']; children: ReactNode }) {
  const current = siteConfig.units.find((item) => item.id === unit)!
  const index = studios.findIndex((item) => item.id === unit)
  const other = index >= 0 ? studios[(index + 1) % studios.length]! : siteConfig.units[unit === 'codec' ? 1 : 0]

  return (
    <div className="tool-page">
      <AppHeader />
      <main className="frame tool-shell unit" data-unit={current.id}>
        <nav aria-label="实验单元导航">
          <a href="/#experiments">
            <ArrowLeft size={16} />
            返回实验单元
          </a>
          <a href={other.to}>
            {other.title}
            <ArrowUpRight size={16} />
          </a>
        </nav>
        <div className="tool-heading">
          <UnitMark unit={current.id} />
          <div>
            <span className="unit-label">{current.label}</span>
            <h1>{current.title}</h1>
          </div>
          <span className="local">
            <ShieldCheck size={16} />
            仅在浏览器本地处理
          </span>
        </div>
        <div className="tool-workspace">{children}</div>
      </main>
      <SiteComplianceFooter className="frame tool-compliance" />
    </div>
  )
}
