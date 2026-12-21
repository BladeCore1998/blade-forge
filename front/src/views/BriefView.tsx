import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartColumn, Database, Eye, FilePlus2, FileText, Heading2, ImagePlus, Layers3, ListFilter, PanelTop,
  PanelsTopLeft, Pilcrow, Plus, Printer, SlidersHorizontal, Table2 } from 'lucide-react'
import ToolShell from '../components/ToolShell'
import BriefDataset from '../components/BriefDataset'
import BriefInspector from '../components/BriefInspector'
import BriefPaper from '../components/BriefPaper'
import { BriefFields, BriefFilters, BriefLibrary } from '../components/BriefLibrary'
import { examples, sourceLabel, type Source } from '../lib/brief-data'
import { initialLayout, kinds, renderBrief, resolveBlock, summarize, validateBrief,
  type Block, type Brief, type Layout } from '../lib/brief'
import { useToolActions } from '../lib/tool-actions'
import '../styles/brief.css'

const icons = { heading: Heading2, text: Pilcrow, image: ImagePlus, chart: ChartColumn, table: Table2, summary: PanelTop }
const tabs = { 模板设计: PanelsTopLeft, 数据集管理: Database, 维度管理: Layers3, 我的稿件: FileText }
type Tab = keyof typeof tabs

export default function BriefView() {
  const [sources, setSources] = useState<Source[]>(examples)
  const [active, setActive] = useState(0)
  const [browsing, setBrowsing] = useState(0)
  const [tab, setTab] = useState<Tab>('模板设计')
  const [editing, setEditing] = useState<{ item?: Source; configure: boolean }>()
  const [reading, setReading] = useState(false)
  const [showFields, setShowFields] = useState(false)
  const source = sources.find(s => s.id === active)!
  const browse = sources.find(s => s.id === browsing) ?? source
  const library = tab === '数据集管理' || tab === '维度管理'
  const [template, setTemplate] = useState(initialLayout)
  const [drafts, setDrafts] = useState<Brief[]>([])
  const [current, setCurrent] = useState(-1)
  const [selected, setSelected] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const inspector = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (inspector.current && window.matchMedia('(max-width: 900px)').matches) inspector.current.open = false
  }, [library])
  const workspace = useRef<HTMLDivElement>(null)
  const counter = useRef(initialLayout.blocks.length)
  const actions = useToolActions()
  const draft = tab === '我的稿件' ? drafts[current] : undefined
  const layout = draft ?? template
  const preview = useMemo(() => {
    if (draft) return { brief: draft, error: validateBrief(draft) }
    try {
      const stats = summarize(source.data, source.binding, source.filters)
      const brief = renderBrief(template, stats, block => resolveBlock(block, source, sources))
      return { brief, error: validateBrief(brief) }
    } catch (error) {
      return { error: (error as Error).message }
    }
  }, [template, source, sources, draft])
  const used = template.blocks.flatMap(block => block.binding ? [block.binding.sourceId] : [])
  function switchTo(next: Tab, index = current) {
    actions.reset()
    setExportError('')
    setTab(next)
    setCurrent(index)
    setSelected(0)
    setReading(false)
    if (!library) setBrowsing(active)
  }
  function choose(next: Source) {
    if (next.id !== source.id && [initialLayout.title, source.name + '简报'].includes(template.title)) {
      setTemplate({ ...template, title: next.id === 0 && next.example ? initialLayout.title : next.name + '简报',
        byline: template.byline === initialLayout.byline && !next.example ? '' : template.byline })
    }
    setActive(next.id)
    setBrowsing(next.id)
  }
  function saveSource(next: Source) {
    setSources(items => items.some(s => s.id === next.id) ? items.map(s => s.id === next.id ? next : s) : [...items, next])
  }
  const controls = {
    sources, update: saveSource, edit: (item?: Source, configure = false) => setEditing({ item, configure }),
  }
  function edit(id: number) {
    setSelected(id)
    const panel = inspector.current!
    panel.open = true
    if (window.matchMedia('(max-width: 900px)').matches) panel.scrollIntoView({ block: 'start' })
    else panel.scrollTop = 0
  }
  function update(next: Layout) {
    actions.reset()
    setExportError('')
    if (draft) setDrafts(drafts.map((item, i) => i === current ? { ...item, ...next } : item))
    else setTemplate(next)
  }
  function add(block: Omit<Block, 'id'>, before?: number) {
    const blocks = [...template.blocks]
    const id = ++counter.current
    const position = before ? blocks.findIndex(item => item.id === before) : selected ? blocks.findIndex(item => item.id === selected) + 1 : blocks.length
    blocks.splice(position, 0, { ...block, id })
    setTemplate({ ...template, blocks })
    edit(id)
  }
  async function download() {
    if (!draft) return
    setExporting(true)
    setExportError('')
    actions.reset()
    try {
      const charts = Array.from(workspace.current!.querySelectorAll<SVGSVGElement>('.brief-chart svg'))
      const { exportWord } = await import('../lib/brief-word')
      const blob = await exportWord(draft, charts)
      actions.download(blob, draft.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) + '.docx')
    } catch {
      setExportError('Word 生成失败，请检查图片后重试或使用打印导出。')
    } finally {
      setExporting(false)
    }
  }
  function insert(kind: Block['kind'], before?: number) {
    add({ kind, text: ['image', 'summary'].includes(kind) ? '' : kind === 'chart' ? '{{指标}}分布' : kinds[kind] }, before)
  }
  const local = preview.brief?.blocks.find(item => item.id === selected)?.stats
  const groupLabel = source.data.fields.find(f => f.key === source.binding.dimension)?.label ?? '全部'
  const measureLabel = source.binding.operation === '计数' ? '记录数' : source.data.fields.find(f => f.key === source.binding.measure)?.label
  return (
    <ToolShell unit="brief">
      <div className="brief" ref={workspace}>
        <div className="brief-top">
          <div className="brief-tabs">
            {(Object.keys(tabs) as Tab[]).map(name => {
              const Icon = tabs[name]
              return <button key={name} aria-pressed={name === tab} disabled={name === '我的稿件' && !drafts.length}
                onClick={() => switchTo(name)}><Icon size={16}/>{name}{name === '我的稿件' && <small>{drafts.length}</small>}</button>
            })}
          </div>
          <div className="brief-actions">
            {library ? <button className="solid" onClick={() => controls.edit()}><Plus size={17}/>新建数据集</button>
              : draft ? <>
                <button disabled={!!preview.error} onClick={() => window.print()}><Printer size={16}/>打印 / PDF</button>
                <button className="solid" disabled={!!preview.error || exporting} onClick={download}>
                  <FileText size={16}/>{exporting ? '生成中…' : '导出 Word'}
                </button>
              </> : <>
                <button onClick={() => setReading(!reading)} disabled={!preview.brief}><Eye size={16}/>{reading ? '返回编辑' : '预览'}</button>
                <button className="solid" disabled={!preview.brief || !!preview.error} onClick={() => {
                  if (!preview.brief || preview.error) return
                  setDrafts([...drafts, preview.brief])
                  switchTo('我的稿件', drafts.length)
                }}><FilePlus2 size={16}/>生成简报</button>
              </>}
          </div>
        </div>
        {library ? <BriefLibrary {...controls} source={browse}
          choose={s => setBrowsing(s.id)} dimensionView={tab === '维度管理'} used={used}
          design={() => { choose(browse); switchTo('模板设计') }}
          remove={s => {
            const rest = sources.filter(item => item.id !== s.id)
            setSources(rest)
            setBrowsing(rest[0].id)
            if (s.id === active) choose(rest[0])
          }}/> : <>
          {(preview.error || exportError) && <p className="error" role="alert">{preview.error || exportError}</p>}
          {actions.message && <p role="status" className={actions.failed ? 'error' : ''}>{actions.message}</p>}
          <div className={'brief-work' + (draft ? ' is-draft' : '') + (reading ? ' is-reading' : '')}>
            {!draft && !reading && <div className={'bf-rail' + (showFields ? ' expanded' : '')}>
              <div className="bf-mobile">
                <button aria-expanded={showFields} onClick={() => setShowFields(!showFields)}>
                  <ListFilter size={16}/><span><small>{sourceLabel(source)} · {source.name}</small>
                    维度与指标 · {groupLabel} / {measureLabel}</span>
                </button>
                <button onClick={() => controls.edit()}><Plus size={15}/>自定义数据集</button>
              </div>
              <BriefFields {...controls} source={source} choose={choose}/>
            </div>}
            <div className="bench-screen">
              {draft ? <div className="brief-filter">
                <select aria-label="选择稿件" value={current} onChange={e => switchTo('我的稿件', Number(e.target.value))}>
                  {drafts.map((item, index) => <option value={index} key={index}>{index + 1} · {item.title} / {item.stats.scope}</option>)}
                </select>
                <small>仅本次会话有效，刷新前请导出</small>
              </div> : !reading && <div className="brief-tools" role="group" aria-label="添加组件">
                {(Object.keys(kinds) as Block['kind'][]).map(kind => {
                  const Icon = icons[kind]
                  return <button key={kind} title={'点击或拖入' + kinds[kind]} aria-label={'添加' + kinds[kind]}
                    draggable onDragStart={e => e.dataTransfer.setData('application/x-brief-kind', kind)}
                    onClick={() => insert(kind)}><Icon size={16}/>{kinds[kind]}</button>
                })}
              </div>}
              <div className="brief-stage"
                onDragOver={e => { if (e.dataTransfer.types.includes('application/x-brief-kind')) e.preventDefault() }}
                onDrop={e => {
                  const kind = e.dataTransfer.getData('application/x-brief-kind') as Block['kind']
                  if (draft || reading || !Object.hasOwn(kinds, kind)) return
                  e.preventDefault()
                  insert(kind, Number((e.target as Element).closest('[data-block]')?.getAttribute('data-block')))
                }}>
                {preview.brief
                  ? <BriefPaper brief={preview.brief} selected={selected} onSelect={reading ? undefined : edit} />
                  : <p className="tool-state">修正上方问题后恢复预览。</p>}
              </div>
            </div>
            <details className="brief-inspector" ref={inspector} open hidden={reading}>
              <summary><SlidersHorizontal size={17}/>{draft ? '稿件编辑' : '属性与筛选'}</summary>
              {!draft && <BriefFilters key={source.id} source={source} update={saveSource}/>}
              <BriefInspector key={draft ? 'draft' + current : 'template'} layout={layout} update={update}
                sources={sources} source={source}
                variables={local?.variables ?? preview.brief?.stats.variables} selected={selected} select={setSelected} duplicate={add} draft={!!draft} />
              {draft && <small>Word 按单栏排版，保留分栏请使用打印 / PDF。</small>}
            </details>
          </div>
        </>}
        {editing && <BriefDataset sources={sources} editing={editing.item} configure={editing.configure}
          onClose={() => setEditing(undefined)} onApply={next => {
            saveSource(next)
            choose(next)
            setEditing(undefined)
            switchTo('模板设计')
          }}/>}
      </div>
    </ToolShell>
  )
}
