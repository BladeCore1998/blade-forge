import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Download, Pause, Play, RotateCcw, Upload } from 'lucide-react'
import { defaults, geometry, loopSeconds, readCutout, rigPortrait, scenery, type Point } from '../lib/studios/portrait-motion'
import { useToolActions } from '../lib/tool-actions'

type Props = { active: boolean; background?: HTMLImageElement | HTMLCanvasElement | null }

export default function PortraitMotion({ active, background }: Props) {
  const [source, setSource] = useState<HTMLCanvasElement>()
  const [points, setPoints] = useState<Point[]>([])
  const [cursor, setCursor] = useState<Point>()
  const [checkBlink, setCheckBlink] = useState(false)
  const [settings, setSettings] = useState(defaults)
  const [paused, setPaused] = useState(true)
  const [inScene, setInScene] = useState(!!background)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const revision = useRef(0)
  const time = useRef(0)
  const capture = useRef<(() => void) | undefined>(undefined)
  const file = useToolActions()
  const scene = useMemo(() => source && scenery(source.width, source.height, inScene ? background : null),
    [source, inScene, background])
  const rig = useMemo(() => source && points.length === 2 ? rigPortrait(source, points[0], points[1]) : null,
    [points, source])

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    function stop() {
      capture.current?.()
      setPaused(true)
    }
    function hidden() { if (document.hidden) stop() }
    reduce.addEventListener('change', stop)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      revision.current++
      capture.current?.()
      reduce.removeEventListener('change', stop)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])

  useLayoutEffect(() => {
    if (!active) {
      capture.current?.()
      setPaused(true)
      return
    }
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !source || !scene) return
    let frame = 0, last = performance.now()
    function paint() {
      if (!ctx || !scene || !source) return
      ctx.drawImage(scene, 0, 0)
      if (rig) rig.draw(ctx, checkBlink ? 1.33 : time.current, settings)
      else ctx.drawImage(source, 0, 0)
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      if (now - last < 1000 / 32) return
      time.current = (time.current + (now - last) / 1000) % loopSeconds
      last = now
      paint()
    }
    paint()
    if (rig && !paused && !checkBlink) frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [active, source, scene, rig, paused, settings, recording, checkBlink])

  async function load(image: File) {
    const id = ++revision.current
    setReading(true)
    setError('')
    file.reset()
    try {
      const next = await readCutout(image)
      if (id !== revision.current) return
      setSource(next)
      setCheckBlink(false)
      setCursor(undefined)
      setPaused(true)
      setPoints([])
      setSettings(defaults)
      time.current = 0
    } catch {
      if (id === revision.current) setError('请选择有透明背景的 PNG 或 WebP 人物图，文件不超过 25 MB。')
    } finally {
      if (id === revision.current) setReading(false)
    }
  }

  function mark(p: Point) {
    if (rig || !source) return
    const alpha = source.getContext('2d')!.getImageData(p.x, p.y, 1, 1).data[3]
    if (alpha < 128) return setError('请点在人物的眼睛中心。')
    if (points.length) {
      const { d, angle } = geometry(points[0], p)
      if (d < 8 || Math.abs(angle) > .72 || d > source.width * .6) return setError('两个标记距离或角度异常，请重新点选另一只眼睛。')
      time.current = 0
      setPaused(matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
    setError('')
    setCursor(undefined)
    setPoints([...points, p])
  }

  function record() {
    const target = canvas.current
    if (!target || !rig || capture.current) return
    file.reset()
    setError('')
    let stream: MediaStream | undefined
    try {
      if (typeof MediaRecorder === 'undefined') throw new Error()
      const type = ['video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t))
      if (!type) throw new Error()
      stream = target.captureStream(30)
      const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6000000 })
      const chunks: Blob[] = []
      const id = revision.current
      let cancelled = false
      const close = () => stream?.getTracks().forEach(track => track.stop())
      const stop = () => { if (recorder.state !== 'inactive') recorder.stop() }
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      recorder.onstop = () => {
        clearTimeout(timer)
        close()
        capture.current = undefined
        if (revision.current !== id) return
        setRecording(false)
        setPaused(cancelled || paused)
        if (cancelled) return
        if (!chunks.length) return setError('没有录到画面，请重试。')
        file.download(new Blob(chunks, { type }), 'portrait.' + type.split('/')[1])
      }
      recorder.onerror = () => {
        cancelled = true
        setError('录制中断，请重新录制。')
      }
      recorder.start()
      const timer = window.setTimeout(stop, loopSeconds * 1000)
      capture.current = () => { cancelled = true; clearTimeout(timer); stop(); close() }
      time.current = 0
      setCheckBlink(false)
      setPaused(false)
      setRecording(true)
    } catch {
      stream?.getTracks().forEach(track => track.stop())
      setError('当前浏览器不支持录制视频，仍可预览微动。')
    }
  }

  return (
    <div className="parts-grid">
      <div className="parts-stage motion-stage">
        {source ? (
          <div className="motion-target" style={{ width: 'min(100cqw, ' + 100 * source.width / source.height + 'cqh)' }}>
            <canvas width={source.width} height={source.height} ref={canvas} tabIndex={0}
              data-ready={!!rig} aria-label={rig ? '微动预览，空格键播放或暂停' : '依次点选两只眼睛中心，方向键移动，回车确认'}
              onKeyDown={e => {
                if (e.key === ' ' && rig && !recording) {
                  e.preventDefault()
                  setCheckBlink(false)
                  setPaused(!paused && !checkBlink)
                }
                if (rig || e.ctrlKey || e.altKey || e.metaKey) return
                const p = cursor ?? points[0] ?? { x: source.width / 2, y: source.height * .4 }
                if (e.key === 'Enter') { e.preventDefault(); mark(p); return }
                if (!e.key.startsWith('Arrow')) return
                e.preventDefault()
                const step = e.shiftKey ? 12 : 2
                const x = p.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0)
                const y = p.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0)
                setCursor({ x: Math.max(0, Math.min(source.width - 1, x)), y: Math.max(0, Math.min(source.height - 1, y)) })
              }}
              onClick={e => {
                const box = e.currentTarget.getBoundingClientRect()
                mark({ x: (e.clientX - box.x) / box.width * source.width, y: (e.clientY - box.y) / box.height * source.height })
              }} />
            {!rig && (cursor ? [...points, cursor] : points).map((p, i) => (
              <i key={i} data-cursor={p === cursor} style={{ left: p.x / source.width * 100 + '%', top: p.y / source.height * 100 + '%' }} />
            ))}
          </div>
        ) : (
          <button className="motion-empty" disabled={reading} onClick={() => input.current?.click()}>
            <Upload />导入透明人物图
            <span>PNG / WebP · 最大 25 MB</span>
          </button>
        )}
      </div>
      <section className="parts-tools" aria-label="微动调节">
        <input ref={input} type="file" hidden accept="image/png,image/webp" aria-label="本地人物图"
          onChange={e => {
            const next = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (next) void load(next)
          }} />
        <div className="parts-row">
          <strong>本地立绘</strong>
          {source && <button disabled={recording || reading} onClick={() => input.current?.click()}>更换图片</button>}
        </div>
        <p role="status">{reading ? '正在读取立绘…' : !source ? '选择一张双眼睁开的透明半身像。图片只在浏览器里处理。'
          : !rig ? (points.length ? '再点另一只眼睛的中心。' : '依次点选两只眼睛的中心。')
          : settings.blink && settings.wink !== 'both' ? '按画面方向先单眼轻眨，再双眼自然眨眼。'
          : '已按眼位估算头颈和两侧发束。可以检查闭眼范围。'}</p>
        {!!points.length && (
          <div className="parts-row">
            <button disabled={recording} onClick={() => {
              setPoints([]); setCursor(undefined); setError(''); setPaused(true); setCheckBlink(false)
            }}><RotateCcw />重新定位</button>
            {rig && settings.blink && <button disabled={recording} aria-pressed={checkBlink}
              onClick={() => setCheckBlink(!checkBlink)}>{checkBlink ? '返回预览' : '检查闭眼'}</button>}
          </div>
        )}
        <div className="parts-groups" role="group" aria-label="眨眼方式">
          {([['both', '双眼'], ['left', '左眼轻眨'], ['right', '右眼轻眨']] as const).map(([wink, label]) => (
            <button key={wink} aria-pressed={settings.wink === wink} disabled={!rig || recording || !settings.blink}
              onClick={() => setSettings({ ...settings, wink })}>{label}</button>
          ))}
        </div>
        <div className="motion-settings">
          {([['breath', '呼吸'], ['wind', '发梢摆幅'], ['follow', '发梢延迟'], ['eyeWidth', '眼睑宽度'], ['eyeHeight', '眼睑高度']] as const).map(([key, label]) => (
            <label key={key}>{label}
              <input type="range" min="0" max="100" aria-label={label} value={settings[key]}
                disabled={!rig || recording || (key.startsWith('eye') && !settings.blink) || (key === 'follow' && !settings.wind)}
                onChange={e => setSettings({ ...settings, [key]: e.target.valueAsNumber })} />
              <output>{settings[key]}</output>
            </label>
          ))}
          <label><input type="checkbox" checked={settings.blink} disabled={!rig || recording}
            onChange={e => { setCheckBlink(false); setSettings({ ...settings, blink: e.target.checked }) }} />启用眨眼</label>
          <label><input type="checkbox" checked={inScene} disabled={!background || recording}
            onChange={e => setInScene(e.target.checked)} />沿用当前风景</label>
        </div>
        <div className="parts-actions">
          <button disabled={!rig || recording} onClick={() => { setCheckBlink(false); setPaused(!paused && !checkBlink) }}>
            {paused || checkBlink ? <Play /> : <Pause />}{paused || checkBlink ? '播放' : '暂停'}
          </button>
          <button className="primary" disabled={!rig || reading} onClick={() => recording ? capture.current?.() : record()}>
            {recording ? '取消录制' : <><Download />录制 6 秒</>}
          </button>
        </div>
        {(error || file.message) && <p role={error || file.failed ? 'alert' : 'status'}>{error || file.message}</p>}
      </section>
    </div>
  )
}
