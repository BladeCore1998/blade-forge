import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { siteConfig } from './config/site'
import './styles/base.css'
import './styles/theme.css'
import './styles/tools.css'
import './styles/components.css'

const Home = lazy(() => import('./views/HomePage'))
const Studio = lazy(() => import('./views/StudioView'))
const tools = {
  codec: lazy(() => import('./views/CodecView')),
  'json-diff': lazy(() => import('./views/JsonDiffView')),
  brief: lazy(() => import('./views/BriefView')),
}

function App() {
  const path = location.pathname.replace(/\/index\.html$/, '').replace(/\/$/, '')
  if (!path) return <Home />
  const unit = siteConfig.units.find(item => item.to === path)
  if (!unit) return <a href="/">返回首页</a>
  if (!('description' in unit)) return <Studio unit={unit} />
  const Tool = tools[unit.id]
  return <Tool />
}

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={null}><App /></Suspense>,
)
