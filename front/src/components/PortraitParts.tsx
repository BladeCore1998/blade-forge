import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Download, Eye, EyeOff, Layers, X } from 'lucide-react'
import { splitPortrait } from '../lib/studios/elaina/layers'
import { useToolActions } from '../lib/tool-actions'
import type { Section } from '../lib/studios/elaina/details'
import PortraitMotion from './PortraitMotion'
import './PortraitParts.css'

type Props = {
  portrait: { id: string; name: string }
  image: HTMLImageElement | HTMLCanvasElement
  background?: HTMLImageElement | HTMLCanvasElement | null
  close: () => void
}

function OriginalLayers({ portrait, image }: Pick<Props, 'portrait' | 'image'>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [parts, setParts] = useState<ReturnType<typeof splitPortrait>>()
  const [filter, setFilter] = useState<Section>('头发')
  const [mask, setMask] = useState<Set<number>>()
  const [zoom, setZoom] = useState(false)
  const [reference, setReference] = useState(false)
  const [count, setCount] = useState(0)
  const visible = mask ?? parts?.all
  const selected = visible?.size === 1 ? [...visible][0] : -1
  const soloLayer = parts?.layers[selected]
  const face = parts?.layers.find(l => l.name === '面部与耳朵')
  const focus = soloLayer ?? face
  const frame = zoom && focus ? focus.frame : parts?.full
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const file = useToolActions()
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const frame = requestAnimationFrame(() => {
      try { setParts(splitPortrait(portrait.id, image)) }
      catch { setError('无法读取原画图层，请重新打开。') }
    })
    return () => { alive.current = false; cancelAnimationFrame(frame) }
  }, [portrait.id, image])
  useLayoutEffect(() => {
    if (parts && canvas.current && visible && frame) {
      parts.preview(canvas.current, visible, frame, reference && visible.size < parts.layers.length)
    }
  }, [visible, parts, frame, reference])

  function showAll() {
    setMask(undefined)
    setZoom(false)
    setReference(false)
    file.reset()
  }

  function solo(i: number) {
    if (!parts) return
    if (selected === i) return showAll()
    setFilter(parts.layers[i].section)
    setMask(new Set([i]))
    setZoom(true)
    file.reset()
  }

  function toggle(i: number) {
    const next = new Set(visible)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    if (!next.size) return
    setMask(next)
    setZoom(false)
    file.reset()
  }
  async function save(all: boolean) {
    if (!parts || !visible || busy) return
    setBusy(true)
    setCount(0)
    setError('')
    file.reset()
    try {
      const blob = all ? await parts.archive(n => {
        if (alive.current) setCount(n)
        return alive.current
      }) : await parts.png(visible)
      const name = all ? '图层.zip' : (soloLayer?.name ?? '可见图层') + '.png'
      if (alive.current) file.download(blob, portrait.name + '-' + name)
    } catch {
      if (alive.current) setError('图层导出失败，请重试。')
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return (
    <div className="parts-grid parts-original">
      <div className="parts-stage">
          <canvas ref={canvas} aria-label="原画分层预览" width={image.width} height={image.height}
            style={{ width: 'min(100cqw, ' + image.width / image.height * 100 + 'cqh)' }}
          onClick={e => {
            if (!parts || !frame) return
            const box = e.currentTarget.getBoundingClientRect()
            const i = parts.pick((e.clientX - box.x) / box.width, (e.clientY - box.y) / box.height, frame)
            if (i != null) solo(i)
          }} />
        {!parts && <span role="status">{error || '正在分离图层…'}</span>}
        {parts && frame && <>
          <span className="parts-dim">{soloLayer?.name ?? '原画'} · {(image.width / frame.w).toFixed(1)}×</span>
          <div className="parts-inspect">
            <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
              {zoom ? '查看全幅' : soloLayer ? '局部放大' : '面部特写'}
            </button>
            {visible?.size !== parts.layers.length &&
              <button aria-pressed={reference} onClick={() => setReference(!reference)}>原图参照</button>}
          </div>
        </>}
      </div>
      <section className="parts-tools" aria-label="图层列表">
        <div className="parts-row">
          <strong>{portrait.name} · {parts?.layers.length ?? '–'} 层</strong>
          <button onClick={showAll}>显示全部</button>
        </div>
        <div className="parts-groups" role="group" aria-label="图层分类">
          {(['头发', '表情', '服饰'] as const).map(section => (
            <button key={section} aria-pressed={filter === section} aria-label={section} onClick={() => setFilter(section)}>
              {section}<small>{parts?.layers.filter(l => l.section === section).length}</small>
            </button>
          ))}
        </div>
        <div className="parts-list">
          {parts?.layers.map(({ name, section }, i) => {
            if (section !== filter) return null
            const shown = !!visible?.has(i)
            return (
              <div key={name} data-active={selected === i} data-shown={shown}>
                <button title="单独查看或返回合成" aria-pressed={selected === i} onClick={() => solo(i)}>
                  {name}
                </button>
                <button aria-label={'显示' + name} aria-pressed={shown} disabled={selected === i}
                  onClick={() => toggle(i)}>
                  {shown ? <Eye /> : <EyeOff />}
                </button>
              </div>
            )
          })}
        </div>
        <p role="status">已显示 {visible?.size ?? 0} 层{soloLayer && ' · ' + soloLayer.name}。左右按画面划分，遮挡处不补绘。放大和参照仅用于预览。</p>
        <div className="parts-actions">
          <button onClick={() => save(false)} disabled={!parts || busy}>导出可见层</button>
          <button className="primary" onClick={() => save(true)} disabled={!parts || busy}>
            <Download />{busy ? (count ? count + ' / ' + parts?.layers.length : '生成中…') : '全部图层 ZIP'}
          </button>
        </div>
        {(error || file.message) && <p role={error || file.failed ? 'alert' : 'status'}>{error || file.message}</p>}
      </section>
    </div>
  )
}

export default function PortraitParts({ portrait, image, background, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [motion, setMotion] = useState(false)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} className="portrait-parts" aria-label="立绘分层与微动" onCancel={close}>
      <div className="parts-head">
        <Layers />
        <button aria-pressed={!motion} onClick={() => setMotion(false)}>原画分层</button>
        <button aria-pressed={motion} onClick={() => setMotion(true)}>导入微动</button>
        <button aria-label="关闭分层与微动" onClick={close}><X /></button>
      </div>
      <div hidden={motion}><OriginalLayers image={image} portrait={portrait} /></div>
      <div hidden={!motion}><PortraitMotion active={motion} background={background} /></div>
    </dialog>
  )
}
