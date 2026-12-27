import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartColumn, ChartNoAxesCombined, Check, Copy, Database, Eye, FilePlus2, Files, FileText, Heading2, ImagePlus, Layers3, LayoutTemplate,
  ListFilter, PanelTop, PanelsTopLeft, Pilcrow, Plus, Printer, SlidersHorizontal, Table2, Trash2 } from 'lucide-react'
import ToolShell from '../components/ToolShell'
import ToolIconButton from '../components/ToolIconButton'
import BriefDataset from '../components/BriefDataset'
import BriefAnalysis, { analyze } from '../components/BriefAnalysis'
import BriefBatch from '../components/BriefBatch'
import BriefTemplates from '../components/BriefTemplates'
import BriefInspector from '../components/BriefInspector'
import BriefPaper from '../components/BriefPaper'
import { BriefFields, BriefFilters, BriefLibrary } from '../components/BriefLibrary'
import { examples, sourceLabel, type Source } from '../lib/brief-data'
import { analysisBinding } from '../lib/brief-metrics'
import { buildBrief, initialLayout, kinds, validateBrief,
  type Block, type Brief, type Layout } from '../lib/brief'
import type { Preset } from '../lib/brief-templates'
import { useToolActions } from '../lib/tool-actions'
import '../styles/brief.css'
import '../styles/brief-analysis.css'

const icons = { heading: Heading2, text: Pilcrow, image: ImagePlus, chart: ChartColumn, table: Table2, summary: PanelTop }
const tabs = { 模板设计: PanelsTopLeft, 指标分析: ChartNoAxesCombined, 数据集管理: Database, 维度管理: Layers3, 我的稿件: FileText }
type Tab = keyof typeof tabs

export default function BriefView() {
  const [sources, setSources] = useState<Source[]>(examples)
  const [active, setActive] = useState(0)
  const [browsing, setBrowsing] = useState(0)
  const [tab, setTab] = useState<Tab>('模板设计')
  const [analysis, setAnalysis] = useState<Source>()
  const analysisResult = useMemo(() => analysis && analyze(analysis), [analysis])
  const [editing, setEditing] = useState<{ item?: Source; configure: boolean }>()
  const [reading, setReading] = useState(false)
  const [showFields, setShowFields] = useState(false)
  const [gallery, setGallery] = useState<Preset>()
  const [batch, setBatch] = useState(false)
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
  }, [library, tab === '指标分析'])
  const workspace = useRef<HTMLDivElement>(null)
  const counter = useRef(initialLayout.blocks.length)
  const actions = useToolActions()
  const draft = tab === '我的稿件' ? drafts[current] : undefined
  const merging = !!draft && reading
  const layout = draft ?? template
  const preview = useMemo(() => {
    if (draft && merging) {
      const invalid = drafts.findIndex(item => validateBrief(item))
      return { brief: draft, error: invalid < 0 ? '' : '第 ' + (invalid + 1) + ' 份稿件需要修改。' + validateBrief(drafts[invalid]) }
    }
    if (draft) return { brief: draft, error: validateBrief(draft) }
    try {
      const brief = buildBrief(template, source, sources)
      return { brief, error: validateBrief(brief) }
    } catch (error) {
      return { error: (error as Error).message }
    }
  }, [template, source, sources, draft, drafts, merging])
  const used = template.blocks.flatMap(block => block.binding ? [block.binding.sourceId] : [])
  function startAnalysis(item: Source) {
    setAnalysis({ ...item, binding: analysisBinding(item.data, item.binding) })
  }
  function switchTo(next: Tab, index = current) {
    actions.reset()
    setExportError('')
    setTab(next)
    setCurrent(index)
    setSelected(0)
    setReading(false)
    if (next !== '指标分析') setAnalysis(undefined)
    else if (!analysis) startAnalysis(library ? browse : source)
    if (!library && !analysis) setBrowsing(active)
  }
  function choose(next: Source) {
    if (next.id !== source.id || next.name !== source.name) {
      const builtin = next.id === 0 && next.example
      const autoTitle = [initialLayout.title, source.name + '简报'].includes(template.title)
      const autoByline = ['', initialLayout.byline, '2026 年一季度  ·  已付订单'].includes(template.byline)
      setTemplate({ ...template,
        title: autoTitle ? builtin ? initialLayout.title : next.name + '简报' : template.title,
        byline: autoByline ? builtin ? initialLayout.byline : next.sql ? '2026 年一季度  ·  已付订单' : '' : template.byline,
      })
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
    const position = before === 0 ? 0 : before ? blocks.findIndex(item => item.id === before) : selected ? blocks.findIndex(item => item.id === selected) + 1 : blocks.length
    blocks.splice(position, 0, { ...block, id })
    setTemplate({ ...template, blocks })
    edit(id)
  }
  function move(from: number, to: number) {
    const blocks = [...template.blocks]
    if (!blocks[from] || !blocks[to]) return
    const [block] = blocks.splice(from, 1)
    blocks.splice(to, 0, block)
    update({ ...template, blocks })
    setSelected(block.id)
  }
  function removeDraft() {
    if (!draft || !window.confirm('删除稿件「' + draft.title + '」？')) return
    const rest = drafts.filter((_, index) => index !== current)
    setDrafts(rest)
    switchTo(rest.length ? '我的稿件' : '模板设计', Math.min(current, rest.length - 1))
  }
  function generate(items: Brief[]) {
    setDrafts([...drafts, ...items])
    setBatch(false)
    switchTo('我的稿件', drafts.length)
  }
  async function download() {
    if (!draft) return
    setExporting(true)
    setExportError('')
    actions.reset()
    try {
      const papers = workspace.current!.querySelectorAll('.brief-paper')
      const reports = (merging ? drafts : [draft]).map((brief, i) => ({
        brief, charts: Array.from(papers[i].querySelectorAll<SVGSVGElement>('.brief-chart svg'),
          svg => svg.cloneNode(true) as SVGSVGElement),
      }))
      const { exportWord } = await import('../lib/brief-word')
      const blob = await exportWord(reports)
      const filename = merging ? '简报合集（' + reports.length + ' 份）' : draft.title
      actions.download(blob, filename.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) + '.docx')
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
            {analysis ? <>
              <button onClick={() => startAnalysis(sources.find(s => s.id === analysis.id)!)}>还原配置</button>
              <button className="solid" disabled={!analysisResult?.stats} onClick={() => {
                saveSource(analysis)
                choose(analysis)
                switchTo('模板设计')
              }}><Check size={16}/>应用到简报</button>
            </> : library ? <button className="solid" onClick={() => controls.edit()}><Plus size={17}/>新建数据集</button>
              : draft ? <>
                {drafts.length > 1 && <button onClick={() => {
                  actions.reset()
                  setExportError('')
                  setReading(!reading)
                }}><Files size={16}/>{merging ? '返回改稿' : '合并预览'}</button>}
                <button disabled={!!preview.error} onClick={() => window.print()}><Printer size={16}/>打印 / PDF</button>
                <button className="solid" disabled={!!preview.error || exporting} onClick={download}>
                  <FileText size={16}/>{exporting ? '生成中…' : '导出 Word'}
                </button>
              </> : <>
                {!reading && <button onClick={() => setGallery('overview')}><LayoutTemplate size={16}/>模板库</button>}
                <button onClick={() => setReading(!reading)} disabled={!preview.brief}><Eye size={16}/>{reading ? '返回编辑' : '预览'}</button>
                {source.data.fields.some(f => f.role === 'dimension') &&
                  <button className="bf-batch-button" disabled={!preview.brief || !!preview.error} onClick={() => setBatch(true)}
                    title="按维度批量生成" aria-label="批量生成"><Files size={16}/><span>批量生成</span></button>}
                <button className="solid" disabled={!preview.brief || !!preview.error}
                  onClick={() => { if (preview.brief && !preview.error) generate([preview.brief]) }}>
                  <FilePlus2 size={16}/>生成简报</button>
              </>}
          </div>
        </div>
        {analysis && analysisResult ? <BriefAnalysis key={analysis.id} source={analysis} sources={sources}
          choose={startAnalysis} result={analysisResult}
          update={next => {
            if (analysis.schemes !== next.schemes) saveSource({ ...sources.find(s => s.id === next.id)!, schemes: next.schemes })
            setAnalysis(next)
          }}
          savePlans={plans => {
            saveSource({ ...sources.find(s => s.id === analysis.id)!, plans })
            setAnalysis({ ...analysis, plans })
          }}/> : library ? <BriefLibrary {...controls} source={browse}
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
                    维度与指标 · {groupLabel}{source.binding.breakdown && ' × ' + source.data.fields.find(f => f.key === source.binding.breakdown)?.label} / {measureLabel}</span>
                </button>
                <button onClick={() => controls.edit()}><Plus size={15}/>自定义数据集</button>
              </div>
              <BriefFields {...controls} source={source} choose={choose} linked={() => setGallery('linked')}/>
            </div>}
            <div className="bench-screen">
              {merging ? <div className="brief-filter"><strong>简报合集 · {drafts.length} 份</strong>
                <small>按当前顺序导出全部稿件，每份从新的一页开始。</small>
              </div> : draft ? <div className="brief-filter">
                <select aria-label="选择稿件" value={current} onChange={e => switchTo('我的稿件', Number(e.target.value))}>
                  {drafts.map((item, index) => <option value={index} key={index}>{index + 1} · {item.title} / {item.stats.scope}</option>)}
                </select>
                <ToolIconButton label="复制稿件" onClick={() => {
                  setDrafts([...drafts, { ...draft, title: draft.title + '（副本）' }])
                  switchTo('我的稿件', drafts.length)
                }}><Copy size={16}/></ToolIconButton>
                <ToolIconButton label="删除稿件" onClick={removeDraft}><Trash2 size={16}/></ToolIconButton>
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
                  const before = (e.target as Element).closest<HTMLElement>('[data-block]')
                  insert(kind, before ? Number(before.dataset.block) : undefined)
                }}>
                {merging ? drafts.map((item, i) => <BriefPaper key={i} brief={item} page={i} selected={0}/>) : preview.brief
                  ? <BriefPaper brief={preview.brief} selected={selected} onSelect={reading ? undefined : edit}
                    onMove={draft || reading ? undefined : move} />
                  : <div className="bf-empty"><FileText size={34}/><p>{preview.error}</p>
                    <button onClick={() => edit(selected)}>检查属性与筛选</button>
                  </div>}
              </div>
            </div>
            <details className="brief-inspector" ref={inspector} open hidden={reading}>
              <summary><SlidersHorizontal size={17}/>{draft ? '稿件编辑' : '属性与筛选'}</summary>
              <BriefInspector key={draft ? 'draft' + current : 'template'} layout={layout} update={update}
                sources={sources} source={source}
                stats={local ?? preview.brief?.stats} selected={selected} select={setSelected} duplicate={add} move={move} draft={!!draft} />
              {!draft && <BriefFilters key={source.id} source={source} update={saveSource} count={preview.brief?.stats.variables.记录数}/>}
              {draft && <small>Word 按单栏排版，保留分栏请使用打印 / PDF。</small>}
            </details>
          </div>
        </>}
        {batch && <BriefBatch source={source} sources={sources} template={template} close={() => setBatch(false)} apply={generate}/>}
        {gallery && <BriefTemplates initial={gallery} source={source} sources={sources} template={template}
          close={() => setGallery(undefined)} apply={result => {
            if (result.sources) setSources(result.sources)
            else saveSource(result.source)
            setActive(result.source.id)
            setBrowsing(result.source.id)
            setTemplate(result.template)
            counter.current = Math.max(...result.template.blocks.map(b => b.id))
            setGallery(undefined)
            setShowFields(false)
            switchTo('模板设计')
          }}/>}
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
