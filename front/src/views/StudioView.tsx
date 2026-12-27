import { lazy } from 'react'
import type { Studio } from '../config/site'
import ToolShell from '../components/ToolShell'

const StudioCanvas = lazy(() => import('../components/StudioCanvas'))
const ElainaStudio = lazy(() => import('../components/ElainaStudio'))
const BearStudio = lazy(() => import('../components/BearStudio'))

export default function StudioView({ unit }: { unit: Studio }) {
  return (
    <ToolShell unit={unit.id}>
      {unit.id === 'elaina' && <ElainaStudio title={unit.title} />}
      {unit.id === 'bear' && <BearStudio title={unit.title} />}
      {unit.id === 'skyline' && <StudioCanvas unit={unit} />}
    </ToolShell>
  )
}
