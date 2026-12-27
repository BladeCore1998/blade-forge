import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FlipVertical2, Focus, Pause, Play, Shuffle } from 'lucide-react'
import {
  bounds, camera, compose, fitSticker, formats, framing, journeys, portraits, reframe, scenes, startJourney,
  type Composition, type Crop, type Layer, type Point,
} from '../lib/studios/elaina'
import { createLandscape, soften } from '../lib/studios/elaina/paint'
import { irisTones, renderPortrait, type IrisTone } from '../lib/studios/elaina/iris'
import { prepareSticker } from '../lib/studios/elaina/sticker'
import { useToolActions } from '../lib/tool-actions'
import StudioScreen from './StudioScreen'
import ElainaControls, { JourneyStrip } from './ElainaControls'
import { useElainaFraming } from './useElainaFraming'
import { useElainaPhoto } from './useElainaPhoto'
import { useTravelAnimation } from './useTravelAnimation'
import { travelerDefaults, type TravelerOptions } from '../lib/studios/traveler/motion'
import { drawVoyage, restPortrait, rigVoyage, type Shot } from '../lib/studios/elaina/voyage'
import { voyageDefaults } from '../lib/studios/elaina/voyage-motion'
import { flightArt, flightDefaultHat, flightDefaultLight, flightDefaultRide, flightDefaultSky, flightPortrait, rigFlight } from '../lib/studios/elaina/flight'
import { reframeFlight } from '../lib/studios/elaina/flight-view'
import panoramaUrl from '../assets/elaina/flight-panorama.png'
import cloudUrl from '../assets/elaina/flight-clouds.png'
import VoyageRecorder from './VoyageRecorder'
import './ElainaStudio.css'

const PortraitParts = lazy(() => import('./PortraitParts'))
const liveArt = { id: 'voyage', name: '持杖微动' }
type AnimatedView = 'flight' | 'voyage' | 'landscape' | 'traveler'

// 缩略图与原图分开。只解码当前图层，快速切换后丢弃过期请求的结果。
function useArtwork(id: string | undefined, attempt: number) {
  const [loaded, setLoaded] = useState<{ id: string; attempt: number; image: HTMLImageElement | null }>()
  useEffect(() => {
    if (!id) return
    let active = true
    const image = new Image()
    const url = id === 'flight-panorama' ? panoramaUrl
      : id === 'flight-clouds' ? cloudUrl
      : '/studios/elaina/' + id + (id === liveArt.id || id === flightArt.id ? '.png' : '.webp')
    image.src = url
    image.decode().then(
      () => { if (active) setLoaded({ id, attempt, image }) },
      () => { if (active) setLoaded({ id, attempt, image: null }) },
    )
    return () => { active = false }
  }, [id, attempt])
  return loaded && loaded.id === id && loaded.attempt === attempt ? loaded.image : undefined
}

function other<T>(choices: T[], current: T) {
  const pool = choices.filter(item => item !== current)
  return pool[Math.floor(Math.random() * pool.length)]
}

export default function ElainaStudio({ title }: { title: string }) {
  const [picture, setPicture] = useState(() => startJourney())
  const [view, setView] = useState<Layer | AnimatedView>('flight')
  const [light, setLight] = useState(flightDefaultLight)
  const [sky, setSky] = useState(flightDefaultSky)
  const [hat, setHat] = useState(flightDefaultHat)
  const [ride, setRide] = useState(flightDefaultRide)
  const [shot, setShot] = useState<Shot>(() => typeof window !== 'undefined' && window.location.hash === '#full' ? 'full' : 'bust')
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null)
  const [voyageOptions, setVoyageOptions] = useState<TravelerOptions>(voyageDefaults)
  const [flightOptions, setFlightOptions] = useState<TravelerOptions>(voyageDefaults)
  const [traveler, setTraveler] = useState<TravelerOptions>(travelerDefaults)
  const [travelerBlur, setTravelerBlur] = useState(23)
  const [landscapeBlur, setLandscapeBlur] = useState(0)
  const flying = view === 'flight'
  const live = flying || view === 'voyage'
  const actor = view === 'traveler'
  const animated = view === 'landscape' || actor || live
  const layer = animated ? 'background' : view
  const [attempt, setAttempt] = useState(0)
  const [unavailable, setUnavailable] = useState(false)
  const [saving, setSaving] = useState(false)
  const [lockPreview, setLockPreview] = useState(false)
  const [showParts, setShowParts] = useState(false)
  const [iris, setIris] = useState<IrisTone>(irisTones[0])
  const [exportError, setExportError] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const actions = useToolActions()
  const photo = useElainaPhoto(scene => {
    update({ scene, effect: scene.effect, transparent: false })
    if (view !== 'voyage') setView('background')
  })
  const { format, portrait, scene, mirror, transparent } = picture
  const blur = actor ? travelerBlur : view === 'landscape' ? landscapeBlur : picture.blur
  const size = format.width + ' × ' + format.height
  const round = format.key === 'square' && picture.round
  // 横幅大图按窗口重新取景，头像、锁屏壁纸和明信片仍展示完整的成品边界。
  const adaptive = flying && format.key === 'wide'
  const screen = adaptive ? viewport : null
  const density = screen ? Math.min(window.devicePixelRatio || 1, 2560 / Math.max(screen.width, screen.height),
    Math.sqrt(format.width * format.height / (screen.width * screen.height))) : 1
  const width = screen ? Math.round(screen.width * density) : format.width
  const height = screen ? Math.round(screen.height * density) : format.height
  const previewWidth = round ? 'min(94cqw, 94cqh)' : 'min(100cqw, ' + 100 * format.width / format.height + 'cqh)'
  const art = flying ? flightArt : live ? liveArt : portrait
  const person = useArtwork(art.id, attempt)
  const fullFlight = flying && shot === 'full'
  const panorama = useArtwork(fullFlight ? 'flight-panorama' : undefined, attempt)
  const clouds = useArtwork(fullFlight ? 'flight-clouds' : undefined, attempt)
  const irisTexture = useArtwork(view === 'voyage' ? 'voyage-iris' : undefined, attempt)
  const model = useMemo(() => view === 'voyage' && person && irisTexture ? rigVoyage(person, irisTexture) : null,
    [view, person, irisTexture])
  const flightModel = useMemo(() => {
    if (!flying || !person) return null
    if (!fullFlight) return rigFlight(person)
    return panorama && clouds ? rigFlight(person, { panorama, clouds }) : null
  }, [flying, person, fullFlight, panorama, clouds])
  const flight = useMemo(() => ({ light, sky, hat, ride, warmth: picture.warmth, crop: camera(picture).background }),
    [picture,light,sky,hat,ride])
  const animation = useMemo(() => flightModel ? { model: flightModel, options: flightOptions, iris, shot, flight } :
    model ? { model, options: voyageOptions, iris, shot } : actor ? traveler : undefined,
    [model, voyageOptions, iris, shot, actor, traveler, flightModel, flightOptions, flight])
  const rendered = useMemo(() => !animated && person ? renderPortrait(person, art.id, iris, !transparent) : null,
    [animated, person, art.id, iris, transparent])
  const partImage = useMemo(() => {
    if (!showParts || !person) return null
    if (flying) return flightPortrait(person,iris,flight)
    if (live) return irisTexture ? restPortrait(person, irisTexture, iris) : null
    return renderPortrait(person, art.id, iris)
  }, [person, art.id, iris, showParts, live, irisTexture, flying, flight])
  const builtin = useArtwork(flying || transparent || scene.photo ? undefined : scene.id, attempt)
  const scenery = flying || transparent ? undefined : scene.photo?.image ?? builtin
  const outlined = !live && transparent && picture.outline > 0
  const sticker = useMemo(() => person && outlined ? prepareSticker(person) : null, [person, outlined])
  const failed = ((!animated || live) && person === null) || scenery === null || panorama === null || clouds === null
    || (view === 'voyage' && irisTexture === null)
  const ready = flying ? !!flightModel : (live ? !!model : animated || !!person) && (transparent || !!scenery)
  const background = useMemo(() => scenery ? soften(scenery, blur) : null, [scenery, blur])
  const hasMotion = animated || (!transparent && !scene.photo)
  const draw = useMemo(() => {
    if (!ready) return null
    if (animated) return createLandscape(picture, background)
    return rendered && createLandscape(picture, background, { person: rendered, sticker })
  }, [ready, animated, picture, background, rendered, sticker])
  const preview = useMemo(() => {
    if (!screen || !animation || !('flight' in animation)) return draw
    return (ctx: CanvasRenderingContext2D, time: number) => {
      ctx.clearRect(0, 0, width, height)
      drawVoyage(ctx, width, height, time, animation)
    }
  }, [screen, draw, animation, width, height])
  const motion = useTravelAnimation(canvas, preview,
    !hasMotion || showParts || photo.loading || photo.dragging, animation)
  const playLabel = (motion.playing ? '暂停' : '播放') + (actor || live ? '人物动画' : animated ? '风景' : '背景动画')
  const aspect = background ? background.width / background.height : 16 / 9
  const current = camera(picture)
  const gesture = '拖动或使用方向键移动' + (flying ? '画面' : layer === 'person' ? '人物' : '风景') + '，双指或聚焦后滚轮缩放'

  useEffect(() => {
    if (!actions.message || actions.failed) return
    const timer = window.setTimeout(actions.reset, 2400)
    return () => clearTimeout(timer)
  }, [actions.message, actions.failed])

  useLayoutEffect(() => {
    if (!ready) return
    setUnavailable(!draw || !canvas.current?.getContext('2d'))
  }, [ready, draw])

  function update(change: Partial<Composition>) {
    if (change.scene || change.transparent) photo.cancel()
    if ((change.transparent && !live) || change.portrait) setView('person')
    if (actions.failed || actions.message) actions.reset()
    if (exportError) setExportError(false)
    setPicture(current => compose(current, change))
  }

  function changeCrop(crop: Crop) {
    update({ crops: picture.crops.map(item => item === current ? { ...item, [layer]: crop } : item) })
  }
  function frameCrop(crop: Crop, delta: Point, zoom: number, anchor?: Point) {
    if (flying) return reframeFlight(screen ? { width, height } : bounds(format), shot, crop, delta, zoom, anchor)
    return reframe(picture, layer, crop, delta, zoom, aspect, anchor)
  }
  const gestures = useElainaFraming(canvas, picture, layer, ready, changeCrop, frameCrop)

  function switchView(next: AnimatedView | 'person') {
    if (transparent) update({ transparent: false })
    if (next === 'flight') {
      update({ ...startJourney(journeys[0],format), message: picture.message, signature: picture.signature, place: picture.place })
      setShot('bust')
    }
    setView(next)
    actions.reset()
  }

  function applyJourney(journey: typeof journeys[number]) {
    const defaults = startJourney(journey, format)
    const { message, signature, place, round } = picture
    update({ ...defaults, message, signature, place, round })
  }

  function shuffle() {
    if (flying) {
      setShot(other<Shot>(['bust','face','full'],shot))
      return
    }
    const next = other(scenes, scene)
    if (animated) {
      update({ scene: next, effect: next.effect, amount: 26 + Math.floor(Math.random() * 36) })
      return
    }
    const zoom = 90 + Math.floor(Math.random() * 31)
    const subject = { portrait: other(portraits, portrait), scene: next, mirror: Math.random() < .5 }
    const view = framing(format, subject)
    view.person.zoom = zoom
    update({
      ...subject, effect: next.effect, warmth: Math.round(Math.random() * 60 - 30),
      amount: Math.round(10 + Math.random() * 50),
      crops: formats.map(item => item === format ? view : framing(item, subject)),
    })
  }

  function save() {
    if (saving || !ready || !canvas.current) return
    actions.reset()
    let output = canvas.current
    if (screen) {
      // 导出保持用户选择的画幅，采用屏幕上这一帧的时间，不改动播放进度。
      output = document.createElement('canvas')
      output.width = format.width
      output.height = format.height
      const context = output.getContext('2d')
      if (!context || !draw) {
        setExportError(true)
        return
      }
      draw(context, motion.currentTime(), animation)
    }
    setSaving(true)
    setExportError(false)
    output.toBlob(blob => {
      setSaving(false)
      if (blob) actions.download(blob, 'blade-forge-' + (actor ? 'qingxi' : view === 'landscape' ? scene.id : 'elaina') + '.png')
      else setExportError(true)
    })
  }

  return (
    <div className="studio elaina" {...photo.drop}>
      <StudioScreen
        title={title}
        onExpandedResize={adaptive ? setViewport : undefined}
        hint={hasMotion ? '空格播放或暂停' : ''}
        action={hasMotion && (
          <button className="elaina-play" onClick={motion.toggle} disabled={!ready}
            aria-label={playLabel} title={playLabel} aria-keyshortcuts="Space">
            {motion.playing ? <Pause /> : <Play />}
            <span>{motion.playing ? '暂停' : '播放'}</span>
          </button>
        )}
        exportLabel="导出图片"
        save={save}
        size={size}
        disabled={!ready || unavailable || saving || photo.loading}
        error={photo.error || (unavailable ? '当前浏览器无法绘制画布' : exportError || actions.failed ? '图片导出失败，请重试' : '')}
      >
        <div className="elaina-paper" data-format={format.key} aria-busy={photo.loading || (!ready && !failed)}>
          {!transparent && format.key !== 'wide' && (
            <img className="elaina-matte" src={flying ? '/studios/elaina/flight.png' : scene.photo?.thumb ?? '/studios/elaina/thumbs/' + scene.id + '.webp'} alt="" />
          )}
          <canvas
            ref={canvas}
            width={width}
            height={height}
            style={screen ? { width: '100%', height: '100%' } : { width: previewWidth }}
            tabIndex={0}
            className={[transparent && 'transparent', round && 'round'].filter(Boolean).join(' ')}
            aria-label={(live ? '伊蕾娜微动，' : actor ? '原创人物晴汐，' : animated ? '动态风景，' : '伊蕾娜，' + portrait.name + '，') +
              (flying ? flightArt.name : transparent ? '透明背景' : scene.name) + '。' + gesture}
            title={gesture}
            {...gestures}
            onKeyDown={e => {
              if (hasMotion && e.key === ' ') {
                e.preventDefault()
                if (!e.repeat) motion.toggle()
              } else gestures.onKeyDown(e)
            }}
          />
          {ready && format.key === 'phone' && lockPreview && (
            <div aria-hidden="true" className="elaina-lock" style={{ width: previewWidth }}>
              <span>09:41</span>
            </div>
          )}
          {ready && (saving || (actions.message && !actions.failed)) && (
            <span role="status" className="elaina-export">{saving ? '正在生成图片…' : actions.message}</span>
          )}
          {photo.dragging || photo.loading ? (
            <div role="status" className="elaina-loading elaina-drop">
              {photo.dragging ? '松开设为旅途风景' : '正在读取本地照片…'}
            </div>
          ) : !ready && (
            <div className="elaina-loading">
              {failed ? (
                <div role="alert">
                  插画加载失败
                  <button onClick={() => setAttempt(value => value + 1)}>重新加载</button>
                </div>
              ) : <span role="status">正在加载插画…</span>}
            </div>
          )}
        </div>
      </StudioScreen>
      <ElainaControls
        gallery={<JourneyStrip picture={picture} animated={animated} flying={flying}
          onFlight={() => switchView('flight')} onSelect={applyJourney} />}
        tools={<div className="elaina-tools">
          <button className="elaina-switch" onClick={() => switchView(animated ? 'person' : 'flight')}
            title={animated ? '切换到伊蕾娜静态立绘' : '切换到伊蕾娜微动'}>
            {animated ? '角色立绘' : '人物微动'}
          </button>
          {animated ? (
            <select className="elaina-mode" aria-label="动画主角" value={view} onChange={e => switchView(e.target.value as AnimatedView)}>
              <option value="flight">云上飞行</option>
              <option value="voyage">{liveArt.name}</option>
              <option value="landscape">纯风景</option>
              <option value="traveler">晴汐</option>
            </select>
          ) : (
            <div className="elaina-layers" role="group" aria-label="取景图层">
              <button title="移动人物" aria-label="移动人物" aria-pressed={layer === 'person'}
                onClick={() => setView('person')}>人物</button>
              <button title="移动风景" aria-label="移动风景" aria-pressed={layer === 'background'}
                disabled={transparent} onClick={() => setView('background')}>风景</button>
            </div>
          )}
          <button aria-label="恢复取景" title="恢复当前图层取景" onClick={() => changeCrop(framing(format, picture)[layer])}>
            <Focus />
          </button>
          {!animated && <button aria-label="水平翻转人物" title="水平翻转人物" aria-pressed={mirror} onClick={() => update({ mirror: !mirror })}>
            <FlipVertical2 />
          </button>}
          <button aria-label="随机生成" title="随机生成" onClick={shuffle}><Shuffle /></button>
        </div>}
        playback={hasMotion ? motion : undefined}
        picture={picture}
        iris={iris}
        setIris={tone => { setIris(tone); if (!live) setView('person'); actions.reset() }}
        motion={animated ? { blur, setBlur: live ? blur => update({ blur }) : actor ? setTravelerBlur : setLandscapeBlur } : undefined}
        recorder={live && animation && 'model' in animation && draw && !showParts && (
          <VoyageRecorder draw={draw} actor={animation} format={format} speed={motion.speed} />
        )}
        shot={live ? shot : undefined}
        flight={flying ? { light, setLight, sky, setSky, hat, setHat, ride, setRide } : undefined}
        setShot={setShot}
        traveler={flying ? flightOptions : live ? voyageOptions : actor ? traveler : undefined}
        setTraveler={flying ? setFlightOptions : live ? setVoyageOptions : setTraveler}
        openParts={person && (view !== 'voyage' || irisTexture) ? () => setShowParts(true) : undefined}
        photo={photo}
        fit={person ? () => update(fitSticker(picture, person.naturalWidth / person.naturalHeight)) : undefined}
        lockPreview={lockPreview}
        setLockPreview={setLockPreview}
        update={update}
        layer={layer}
        zoom={zoom => changeCrop(frameCrop(current[layer], { x: 0, y: 0 }, zoom))}
        reset={() => {
          photo.clear()
          motion.reset()
          setTraveler(travelerDefaults)
          setTravelerBlur(23)
          setLandscapeBlur(0)
          setLockPreview(false)
          setIris(irisTones[0])
          update(startJourney())
          setShot('bust')
          setVoyageOptions(voyageDefaults)
          setFlightOptions(voyageDefaults)
          setLight(flightDefaultLight)
          setSky(flightDefaultSky)
          setHat(flightDefaultHat)
          setRide(flightDefaultRide)
          setView('flight')
        }}
      />
      {partImage && (
        <Suspense fallback={<span role="status">正在加载分层工具…</span>}>
          <PortraitParts portrait={art} image={partImage} background={background} close={() => setShowParts(false)} />
        </Suspense>
      )}
    </div>
  )
}
