import { useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, LayoutGrid, Mail, Orbit, Terminal, UserRound } from 'lucide-react'
import AppHeader from '../components/AppHeader'
import BladeForgeScene from '../components/BladeForgeScene'
import ExperimentCard from '../components/ExperimentCard'
import ForgeMark from '../components/ForgeMark'
import SiteComplianceFooter from '../components/SiteComplianceFooter'
import { siteConfig, studios, utilities } from '../config/site'
import type { Site } from '../lib/site'
import { ForgeEmbers, ForgeWordmark } from './HomeArtwork'
import './HomeView.css'

const categories = [
  { label: '全部', icon: LayoutGrid, units: siteConfig.units },
  { label: '视觉实验', icon: Orbit, units: studios },
  { label: '实用工具', icon: Terminal, units: utilities },
]

function Experiments() {
  const [category, setCategory] = useState(categories[0])
  return (
    <section id="experiments" className="frame experiments" aria-labelledby="units-title">
      <div className="section-heading">
        <h2 id="units-title">实验单元</h2>
        <div className="filters" role="group" aria-label="筛选实验单元">
          {categories.map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              <item.icon size={15} aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="unit-grid">
        {category.units.map((unit) => (
          <ExperimentCard key={unit.id} unit={unit} />
        ))}
      </div>
    </section>
  )
}

export default function HomeView({ site }: { site: Site }) {
  const contact = `mailto:${site.email}?subject=${encodeURIComponent(siteConfig.collaborationSubject)}`
  const vista = useRef<HTMLDivElement>(null)

  function shiftHorizon(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || event.buttons || !vista.current) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    vista.current.style.setProperty('--drift', `${-x * 22}px ${-y * 12}px`)
  }

  return (
    <>
      <AppHeader />
      <main className="home">
        <section
          className="hero"
          aria-labelledby="hero-title"
          onPointerMove={shiftHorizon}
          onPointerLeave={() => vista.current?.style.removeProperty('--drift')}
        >
          <div className="vista" ref={vista} aria-hidden="true" />
          <ForgeEmbers />
          <div className="stage">
            <div className="intro">
              <p className="signature">
                {siteConfig.author} <span>/</span> 开发者实验室
              </p>
              <h1 id="hero-title">
                <span>{siteConfig.name}</span>
                <ForgeWordmark />
              </h1>
              <p className="tagline">{site.tagline}</p>
              <div className="hero-actions">
                <a href="#experiments" className="primary">
                  进入实验单元 <ArrowDown size={18} />
                </a>
                <a href="#about" className="secondary">
                  <UserRound size={17} /> 关于作者
                </a>
              </div>
            </div>
            <BladeForgeScene />
          </div>
        </section>
        <Experiments />
        <section id="about" className="about" aria-label="关于作者">
          <div className="frame bio">
            <div className="author">
              <ForgeMark />
              <div>
                <p className="author-label">关于作者</p>
                <h2>{siteConfig.author}</h2>
              </div>
            </div>
            <p>{site.biography}</p>
            <a href={contact}>
              <Mail size={17} />
              {site.email}
            </a>
          </div>
        </section>
      </main>
      <SiteComplianceFooter className="frame footer-tail" />
    </>
  )
}
