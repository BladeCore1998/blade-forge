import type { ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { siteConfig, studios, utilities, type Experiment } from '../config/site'
import AppHeader from './AppHeader'
import UnitMark from './UnitMark'
import SiteComplianceFooter from './SiteComplianceFooter'

export default function ToolShell({ unit, children }: { unit: Experiment['id']; children: ReactNode }) {
  const current = siteConfig.units.find((item) => item.id === unit)!
  const group = 'description' in current ? utilities : studios
  const index = group.findIndex((item) => item.id === unit)
  const other = group.length > 1 ? group[(index + 1) % group.length] : undefined

  return (
    <div className="tool-page">
      <AppHeader />
      <main className="frame tool-shell unit" data-unit={current.id}>
        <nav aria-label="实验单元导航">
          <a href="/#experiments">
            <ArrowLeft size={16} />
            返回实验单元
          </a>
          {other && (
            <a href={other.to}>
              {other.title}
              <ArrowUpRight size={16} />
            </a>
          )}
        </nav>
        <div className="tool-heading">
          <UnitMark unit={current.id} />
          <div>
            <span className="unit-label">{current.label}</span>
            <h1>{current.title}</h1>
          </div>
          {unit !== 'ask-data' && unit !== 'elaina' && <span className="local">
            <ShieldCheck size={16} />
            {unit === 'bear' ? '本站不保存聊天记录' :
              unit === 'vocabulary' || unit === 'kana' ? '学习进度和答题记录仅在本页有效' :
              unit === 'workflow' ? '仅模拟投递，保存后可继续审批' :
              unit === 'brief' ? '个人数据仅在浏览器处理' : '仅在浏览器本地处理'}
          </span>}
        </div>
        <div className="tool-workspace">{children}</div>
      </main>
      <SiteComplianceFooter className="frame tool-compliance" />
    </div>
  )
}
