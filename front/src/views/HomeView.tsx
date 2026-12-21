import { ArrowDown, Mail } from 'lucide-react'
import AppHeader from '../components/AppHeader'
import BladeForgeScene from '../components/BladeForgeScene'
import ExperimentCard from '../components/ExperimentCard'
import SiteComplianceFooter from '../components/SiteComplianceFooter'
import { siteConfig, studios } from '../config/site'
import type { Site } from '../lib/site'

const utilities = siteConfig.units.filter((unit) => 'description' in unit)

export default function HomeView({ site }: { site: Site }) {
  const contact = `mailto:${site.email}?subject=${encodeURIComponent(siteConfig.collaborationSubject)}`
  return (
    <>
      <AppHeader />
      <main className="home">
        <section className="hero" aria-labelledby="hero-title">
          <div className="frame stage">
            <div className="intro">
              <p className="signature">
                {siteConfig.author} <span>/</span> 开发者实验室
              </p>
              <h1 id="hero-title">
                {siteConfig.name}
                <span>.</span>
              </h1>
              <p className="tagline">{site.tagline}</p>
              <a href="#experiments" className="primary">
                进入实验单元 <ArrowDown size={18} />
              </a>
            </div>
            <BladeForgeScene />
          </div>
        </section>
        <section id="experiments" className="frame experiments" aria-labelledby="units-title">
          <div className="section-heading">
            <h2 id="units-title">实验单元</h2>
            <span>EXPERIMENTS</span>
            <small>[ {String(siteConfig.units.length).padStart(2, '0')} ]</small>
          </div>
          <div className="unit-grid">
            {[...studios, ...utilities].map((unit) => (
              <ExperimentCard key={unit.id} unit={unit} />
            ))}
          </div>
        </section>
        <section id="about" className="about" aria-label="关于作者">
          <div className="frame bio">
            <div>
              <p className="author-label">关于作者</p>
              <h2>{siteConfig.author}</h2>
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
