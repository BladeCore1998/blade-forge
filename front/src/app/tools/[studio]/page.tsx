import { notFound } from 'next/navigation'
import { studios } from '../../../config/site'
import ToolShell from '../../../components/ToolShell'
import StudioCanvas from '../../../components/StudioCanvas'

export function generateStaticParams() {
  return studios.map(({ id }) => ({ studio: id }))
}

export default async function StudioPage({ params }: { params: Promise<{ studio: string }> }) {
  const { studio } = await params
  const unit = studios.find((item) => item.id === studio)
  if (!unit) notFound()
  return (
    <ToolShell unit={unit.id}>
      <StudioCanvas key={unit.id} unit={unit} />
    </ToolShell>
  )
}
