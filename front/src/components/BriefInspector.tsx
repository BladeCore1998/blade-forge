import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react'
import { kinds, type Block, type Layout, type Stats } from '../lib/brief'
import { dimensions, measures, operations, mapFilters, type Binding, type Source } from '../lib/brief-data'
import ToolIconButton from './ToolIconButton'

type Props = {
  layout: Layout
  update: (next: Layout) => void
  sources: Source[]
  source: Source
  variables?: Stats['variables']
  selected: number
  select: (id: number) => void
  duplicate: (block: Block) => void
  draft: boolean
}

function ImageField({ onChange }: { onChange: (value: string) => void }) {
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  return (
    <label className="field">本地图片（PNG、JPEG、WebP，最多 5 MB）
      <input type="file" ref={input} accept="image/png,image/jpeg,image/webp" onChange={async e => {
        const file = e.target.files?.[0]
        if (!file) return
        setError('')
        try {
          if (file.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error()
          const reader = new FileReader()
          const src = await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(String(reader.result))
            reader.onerror = reject
            reader.readAsDataURL(file)
          })
          const image = new Image()
          image.src = src
          await image.decode()
          if (input.current?.files?.[0] === file) onChange(src)
        } catch {
          if (input.current?.files?.[0] === file) setError('图片读取失败，请检查图片格式和大小。')
        }
      }} />
      {error && <span className="error" role="alert">{error}</span>}
    </label>
  )
}

export default function BriefInspector({ layout, update, source, sources, variables, selected,
  select, duplicate, draft }: Props) {
  const { blocks } = layout
  const index = blocks.findIndex(item => item.id === selected)
  const block = blocks[index]
  const binding = block?.binding
  const target = sources.find(s => s.id === binding?.sourceId) ?? source
  const editor = useRef<HTMLTextAreaElement>(null)
  const updateRef = useRef<(src: string) => void>(() => {})
  function change(patch: Partial<Block>) {
    update({ ...layout, blocks: blocks.map(item => item === block ? { ...item, ...patch } : item) })
  }
  updateRef.current = src => change({ image: src })
  function move(offset: number) {
    const next = [...blocks]
    next.splice(index, 1)
    next.splice(index + offset, 0, block)
    update({ ...layout, blocks: next })
  }
  function insert(key: string) {
    const area = editor.current!
    const token = '{{' + key + '}}'
    const cursor = area.selectionStart + token.length
    change({ text: block.text.slice(0, area.selectionStart) + token + block.text.slice(area.selectionEnd) })
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(cursor, cursor)
    })
  }

  return (
    <div className="brief-fields">
      {!draft && !block && <div className="bf-colors"><span>简报配色</span>
        {Object.entries({ 紫藤: '#6042a4', 松绿: '#12675f', 靛蓝: '#235392', 朱红: '#ab3929' }).map(([label, color]) =>
          <button key={color} title={label} aria-label={label} aria-pressed={layout.color === color}
            style={{ background: color }} onClick={() => update({ ...layout, color })} />)}
      </div>}
      <label className="field">编辑位置
        <select value={selected} onChange={e => select(Number(e.target.value))}>
          <option value={0}>报头</option>
          {blocks.map((item, i) => <option key={item.id} value={item.id}>{i + 1} · {kinds[item.kind]} {item.text.slice(0, 14)}</option>)}
        </select>
      </label>
      {!block ? <>
        <label className="field">简报标题<input value={layout.title} onChange={e => update({ ...layout, title: e.target.value })} /></label>
        <label className="field">期次与署名<input value={layout.byline} onChange={e => update({ ...layout, byline: e.target.value })} /></label>
      </> : <>
        {!draft && <div className="brief-ops">
          <label><input type="checkbox" checked={!!block.half} onChange={e => change({ half: e.target.checked })} /> 半栏</label>
          <ToolIconButton label="上移组件" disabled={!index} onClick={() => move(-1)}><ArrowUp size={16} /></ToolIconButton>
          <ToolIconButton label="下移组件" disabled={index === blocks.length - 1} onClick={() => move(1)}><ArrowDown size={16} /></ToolIconButton>
          <ToolIconButton label="复制组件" onClick={() => duplicate(block)}><Copy size={16} /></ToolIconButton>
          <ToolIconButton label="删除组件" onClick={() => {
            update({ ...layout, blocks: blocks.filter(item => item !== block) })
            select(0)
          }}><Trash2 size={16} /></ToolIconButton>
        </div>}
        {!draft && ['chart', 'table', 'summary', 'text'].includes(block.kind) && <>
          <label className="field">组件数据集
            <select value={binding?.sourceId ?? ''} onChange={e => {
              const next = sources.find(s => String(s.id) === e.target.value)
              change({ binding: next ? { ...next.binding, sourceId: next.id, followFilters: true } : undefined })
            }}>
              <option value="">跟随模板</option>
              {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          {binding && <>
            <div className="brief-pair">
              <label className="field">分组维度
                <select value={binding.dimension} onChange={e => change({ binding: { ...binding, dimension: e.target.value } })}>
                  <option value="">不分组</option>
                  {dimensions(target.data).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                </select>
              </label>
              <label className="field">指标字段
                <select value={binding.operation === '计数' ? '' : binding.measure} onChange={e => change({ binding: {
                  ...binding, measure: e.target.value, operation: e.target.value ? '合计' : '计数',
                } })}>
                  <option value="">记录数</option>
                  {measures(target.data).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                </select>
              </label>
              <label className="field">聚合方式
                <select value={binding.operation} onChange={e => change({ binding: { ...binding, operation: e.target.value as Binding['operation'] } })}>
                  {operations.map(op => <option key={op} disabled={!binding.measure && op !== '计数'}>{op}</option>)}
                </select>
              </label>
              <label className="field">排序
                <select value={binding.order} onChange={e => change({ binding: { ...binding, order: e.target.value as Binding['order'] } })}>
                  <option>原始顺序</option><option>从高到低</option><option>从低到高</option>
                </select>
              </label>
            </div>
            <label><input type="checkbox" checked={binding.followFilters}
              onChange={e => change({ binding: { ...binding, followFilters: e.target.checked } })} /> 同步同编码维度的筛选</label>
            {binding.followFilters && <small>匹配字段 · {mapFilters(source, target).map(f => f.field).join('、') || '无'}</small>}
          </>}
        </>}
        {block.kind === 'image' && <ImageField key={block.id} onChange={src => updateRef.current(src)} />}
        {block.kind === 'chart' && !draft && <label className="field">图表类型
          <select value={block.chart} onChange={e => change({ chart: e.target.value as Block['chart'] })}>
            <option value="bar">柱状图</option><option value="line">折线图</option>
          </select>
        </label>}
        <label className="field">{block.kind === 'image' ? '图片说明' : block.kind === 'text' ? '正文内容' : '组件标题'}
          <textarea key={block.id} ref={editor} value={block.text} rows={block.kind === 'text' ? 5 : 2}
            onChange={e => change({ text: e.target.value })} />
        </label>
        {!draft && variables && <div className="brief-variables">
          插入变量
          <div>{Object.entries(variables).map(([key, value]) =>
            <button key={key} title={value} onClick={() => insert(key)}>{key}</button>
          )}</div>
        </div>}
        {['text', 'heading'].includes(block.kind) && <div className="brief-pair">
          <label className="field">字号
            <select value={block.size ?? 'normal'} onChange={e => change({ size: e.target.value as Block['size'] })}>
              <option value="small">小</option><option value="normal">标准</option><option value="large">大</option>
            </select>
          </label>
          <label className="field">对齐
            <select value={block.align ?? 'left'} onChange={e => change({ align: e.target.value as Block['align'] })}>
              <option value="left">居左</option><option value="center">居中</option><option value="right">居右</option>
            </select>
          </label>
          {block.kind === 'text' && <label><input type="checkbox" checked={!!block.bold} onChange={e => change({ bold: e.target.checked })} /> 加粗</label>}
        </div>}
      </>}
      <small>{draft ? '数据已固定。修改仅作用于这份稿件。' : '点选报头或任一组件即可编辑。两个相邻的半栏组件可并排显示。'}</small>
    </div>
  )
}
