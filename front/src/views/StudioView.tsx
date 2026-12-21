import type { Studio } from '../config/site'
import ToolShell from '../components/ToolShell'
import StudioCanvas from '../components/StudioCanvas'

export default function StudioView({ unit }: { unit: Studio }) {
  return (
    <ToolShell unit={unit.id}>
      <StudioCanvas key={unit.id} unit={unit} />
    </ToolShell>
  )
}
