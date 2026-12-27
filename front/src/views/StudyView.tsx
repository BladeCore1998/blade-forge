import { lazy, useEffect, useState } from 'react'
import ToolShell from '../components/ToolShell'
import { prepareMaterials } from '../lib/materials'

const tools = {
  vocabulary: lazy(() => import('./VocabularyView')),
  kana: lazy(() => import('./KanaView')),
}

export default function StudyView({ unit }: { unit: keyof typeof tools }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  useEffect(() => {
    if (status !== 'loading') return
    let active = true
    prepareMaterials(unit).then(
      () => { if (active) setStatus('ready') },
      () => { if (active) setStatus('error') },
    )
    return () => { active = false }
  }, [status, unit])

  const Tool = tools[unit]
  if (status === 'ready') return <Tool />
  return <ToolShell unit={unit}>
    {status === 'loading' ? <p role="status">正在加载学习资料…</p> : <>
      <p role="alert">学习资料暂时无法加载。</p>
      <button onClick={() => setStatus('loading')}>重新加载</button>
    </>}
  </ToolShell>
}
