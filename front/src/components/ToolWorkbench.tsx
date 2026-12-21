import { useState, type ReactNode } from 'react'
import {
  ArrowLeftRight,
  ChevronDown,
  FileText,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  WrapText,
} from 'lucide-react'
import ToolIconButton from './ToolIconButton'
import ToolEditorGroup from './ToolEditorGroup'

type Props = {
  settings: string
  summary: string
  swapLabel: string
  clearLabel: string
  empty: boolean
  canSwap: boolean
  message: string
  failed: boolean
  onExample: () => void
  onClear: () => void
  onSwap: () => void
  onReset: () => void
  editors: (wrap: boolean) => ReactNode
  exports: ReactNode
  children: ReactNode
}

export default function ToolWorkbench({
  settings,
  summary,
  swapLabel,
  clearLabel,
  empty,
  canSwap,
  message,
  failed,
  onExample,
  onClear,
  onSwap,
  onReset,
  editors,
  exports,
  children,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [wrap, setWrap] = useState(true)
  return (
    <div
      className={expanded ? 'workbench expanded' : 'workbench'}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setExpanded(false)
      }}
    >
      <section className="bench-screen">
        <ToolEditorGroup>{editors(wrap)}</ToolEditorGroup>
        <div className="bench-bar">
          <button className="sample" aria-label="填入示例" title="填入示例" disabled={!empty} onClick={onExample}>
            <FileText size={16} />
            示例
          </button>
          <ToolIconButton label={swapLabel} disabled={!canSwap} onClick={onSwap}>
            <ArrowLeftRight size={17} />
          </ToolIconButton>
          <ToolIconButton label="自动换行" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
            <WrapText size={17} />
          </ToolIconButton>
          <ToolIconButton label={clearLabel} disabled={empty} onClick={onClear}>
            <Trash2 size={17} />
          </ToolIconButton>
          <ToolIconButton
            className="wide-toggle"
            label={expanded ? '还原工作区' : '展开工作区'}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </ToolIconButton>
          <div className="tool-actions bench-export">{exports}</div>
        </div>
        <p className={failed ? 'tool-feedback is-error' : 'tool-feedback'} role="status">
          {message}
        </p>
      </section>
      <aside className={showSettings ? 'bench-settings open' : 'bench-settings'} aria-label={settings}>
        <div className="settings-title">
          <SlidersHorizontal size={18} />
          <span>{settings}</span>
          <button
            className="settings-toggle"
            aria-expanded={showSettings}
            aria-label={settings}
            onClick={() => setShowSettings(!showSettings)}
          >
            {settings}
            <small>{summary}</small>
            <ChevronDown size={16} />
          </button>
          <ToolIconButton label={'重置' + settings} onClick={onReset}>
            <RotateCcw size={17} />
          </ToolIconButton>
        </div>
        <div className="settings-fields">{children}</div>
      </aside>
    </div>
  )
}
