import { useEffect, useRef, useState } from 'react'
import { Check, Database, LayoutTemplate, LoaderCircle, X } from 'lucide-react'
import { applyPreset, loadLinkedBrief, presets, type Preset } from '../lib/brief-templates'
import type { Layout } from '../lib/brief'
import type { Source } from '../lib/brief-data'
import ToolIconButton from './ToolIconButton'

function Thumbnail({ id }: { id: Preset }) {
  return <svg aria-hidden="true" viewBox="0 0 168 104" fill={presets[id].color}>
    <rect x="12" y="10" width="78" height="6" rx="1"/>
    <rect x="12" y="21" width="144" height="1" opacity=".4"/>
    {[12, 62, 112].map(x => <rect key={x} x={x} y="27" width="44" height="15" rx="2" opacity=".14"/>)}
    {[12, 62, 112].map(x => <rect key={x} x={x + 5} y="32" width="16" height="5" rx="1"/>)}
    {id === 'ranking' ? [131, 106, 91, 58].map((w, i) =>
      <rect key={i} x="12" y={50 + 9 * i} width={w} height="5" rx="1" opacity={1 - i * .14}/>)
      : id === 'digest' ? [20, 12, 24, 16, 32, 40].map((h, i) =>
        <rect key={i} x={16 + i * 24} y={93 - h} width="14" height={h} rx="1" opacity=".8"/>)
      : <g transform={id === 'linked' ? 'scale(.58 1)' : undefined}>
        <path d="M12 71 41 64 69 68 98 54 127 60 156 49V78H12Z" opacity=".15"/>
        <path d="M12 71 41 64 69 68 98 54 127 60 156 49" stroke={presets[id].color} strokeWidth="2" fill="none"/>
      </g>}
    {id === 'linked' && <path d="M101 52h55v6h-55zm0 10h44v6h-44zm0 10h32v6h-32z"/>}
    {id !== 'digest' && <path opacity=".3" d="M12 87h144v3H12zm0 6h144v2H12z"/>}
  </svg>
}

export default function BriefTemplates({ initial, template, source, sources, close, apply }: {
  initial: Preset
  template: Layout
  source: Source
  sources: Source[]
  close: () => void
  apply: (result: { template: Layout; source: Source; sources?: Source[] }) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  async function confirm() {
    if (selected !== 'linked') {
      apply(applyPreset(selected, template, source))
      return
    }
    setBusy(true)
    setError(false)
    try {
      const result = await loadLinkedBrief(sources)
      if (ref.current?.open) apply(result)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return <dialog className="brief-dialog bf-gallery" ref={ref} aria-label="模板库" onCancel={close}>
    <div className="bf-head"><LayoutTemplate size={18}/>模板库
      <ToolIconButton label="关闭模板库" onClick={close}><X size={16}/></ToolIconButton>
    </div>
    <div className="bf-templates">
      {(Object.keys(presets) as Preset[]).map(id =>
        <button key={id} disabled={busy} aria-pressed={selected === id} onClick={() => { setSelected(id); setError(false) }}>
          <Thumbnail id={id}/>
          <strong>{presets[id].name}</strong>
          <small>{presets[id].description}</small>
          {id === selected && <Check size={15}/>}
        </button>)}
    </div>
    {selected === 'linked' ? <p><Database size={15}/>从后端示例库读取 2026 年一季度书店交易，新增两份关联数据集并替换当前模板。仅查询预设 SQL，已有稿件不变。</p>
      : <p>沿用当前数据集、筛选和报头文字，替换组件、排序和样式。已有稿件不变。</p>}
    {error && <p role="alert" className="error">联报加载失败，服务不可用或两份查询结果不一致。当前内容已保留，可重试或使用本地模板。</p>}
    <div className="brief-actions bf-apply">
      <button onClick={close}>取消</button>
      <button className="solid" disabled={busy} onClick={confirm}>
        {busy && <LoaderCircle className="bf-spin" size={15}/>}{busy ? '正在核对数据…' : selected === 'linked' ? '查询并应用' : '应用模板'}
      </button>
    </div>
  </dialog>
}
