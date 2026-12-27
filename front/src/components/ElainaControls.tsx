import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, Check, Layers, Mail, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react'
import {
  camera, effects, formats, journeys, lighting, portraits, scenes,
  type Composition, type Effect, type Layer, type Lighting, type Scene,
} from '../lib/studios/elaina'
import { maxOutline } from '../lib/studios/elaina/sticker'
import { eyeWindows, irisTones, tintThumbnail, type IrisTone } from '../lib/studios/elaina/iris'
import { photoTypes } from '../lib/studios/elaina/photo'
import type { useElainaPhoto } from './useElainaPhoto'
import type { TravelerOptions } from '../lib/studios/traveler/motion'
import type { Shot } from '../lib/studios/elaina/voyage'

function thumb(id: string) {
  return '/studios/elaina/thumbs/' + id + '.webp'
}

type Journey = typeof journeys[number]

export function JourneyStrip({ picture, animated, onSelect, flying, onFlight }: {
  flying: boolean; onFlight: () => void
  picture: Composition; animated: boolean; onSelect: (journey: Journey) => void
}) {
  return (
    <div className="elaina-journeys" role="group" aria-label="旅途预设">
      <button aria-pressed={flying} aria-label="应用预设「云上飞行」" onClick={onFlight}>
        <img className="elaina-flight-thumb" src="/studios/elaina/flight.png" alt="" />
        <span>云上飞行</span>
      </button>
      {journeys.map(item => {
        const { scene, portrait, name } = item
        const active = !animated && !picture.transparent && picture.scene === scene && picture.portrait === portrait
        return (
          <button key={name} aria-label={'应用预设「' + name + '」'} title={name + ' · ' + portrait.name + ' / ' + scene.name}
            aria-pressed={active} onClick={() => onSelect(item)}>
            <img src={thumb(scene.id)} alt="" />
            <img src={thumb(portrait.id)} alt="" onLoad={e => tintThumbnail(e.currentTarget, portrait.id)}
              style={{ transform: 'translateX(-' + portrait.eyeX * 100 + '%)' }} />
            <span>{name}</span>
          </button>
        )
      })}
    </div>
  )
}

type Choice = { id: string; name: string; tint?: string; eyeX?: number; eyeY?: number }

function Choices<T extends Choice>({ items, selected, choose, children }: {
  items: T[]; selected: T | null; choose: (item: T) => void; children?: ReactNode
}) {
  return (
    <div className="elaina-choices">
      {items.map(item => (
        <button key={item.id} aria-label={item.name} title={item.name} aria-pressed={item === selected}
          style={{ '--tint': item.tint } as CSSProperties} onClick={() => choose(item)}>
          <img src={thumb(item.id)} alt="" onLoad={item.eyeX ? e => tintThumbnail(e.currentTarget, item.id) : undefined}
            style={item.eyeX && item.eyeY ? {
            transform: 'translate(-' + item.eyeX * 100 + '%, -' + item.eyeY * 100 + '%)',
          } : undefined} />
          {item === selected && <Check strokeWidth={3} />}
        </button>
      ))}
      {children}
    </div>
  )
}

function Slider({ name, value, change, min = 0, max = 100, disabled, percent }: {
  name: string; value: number; change: (n: number) => void; min?: number; max?: number; disabled?: boolean; percent?: boolean
}) {
  return (
    <label>
      {name}
      <input type="range" aria-label={name} min={min} max={max} value={value}
        style={{ '--progress': (value - min) / (max - min) * 100 + '%' } as CSSProperties}
        disabled={disabled} onChange={e => change(e.target.valueAsNumber)} />
      <output>{value}{percent && '%'}</output>
    </label>
  )
}

type Props = {
  gallery: ReactNode
  tools: ReactNode
  playback?: { speed: number; setSpeed: (speed: number) => void }
  flight?: {
    light: number; setLight: (n: number) => void
    sky: number; setSky: (n: number) => void
    hat: number; setHat: (n: number) => void
    ride: number; setRide: (n: number) => void
  }
  recorder?: ReactNode
  shot?: Shot
  setShot: (shot: Shot) => void
  traveler?: TravelerOptions
  setTraveler: (options: TravelerOptions) => void
  motion?: { blur: number; setBlur: (blur: number) => void }
  iris: IrisTone
  setIris: (tone: IrisTone) => void
  picture: Composition
  openParts?: () => void
  photo: ReturnType<typeof useElainaPhoto>
  fit?: () => void
  lockPreview: boolean
  setLockPreview: (value: boolean) => void
  update: (change: Partial<Composition>) => void
  layer: Layer
  zoom: (zoom: number) => void
  reset: () => void
}

function Scenery({ picture, update, photo }: Pick<Props, 'picture' | 'update' | 'photo'>) {
  const { scene, transparent, format } = picture
  const input = useRef<HTMLInputElement>(null)
  const local = photo.scene
  const selected = !!local && scene === local && !transparent
  function select(next: Scene) {
    update({ scene: next, transparent: false, effect: next.effect })
  }
  function remove() {
    if (scene === local) update({ scene: scenes[0], effect: scenes[0].effect })
    photo.clear()
  }
  return (
    <div className="elaina-scenes" role="group" aria-label="旅途风景">
      <div className="elaina-row">
        旅途风景
        <span>{!transparent && scene.name}</span>
        <label>
          <input type="checkbox" checked={transparent} onChange={e => update({
            transparent: e.target.checked, format: format.key === 'card' ? formats[0] : format,
          })} />
          透明背景
        </label>
      </div>
      <input ref={input} hidden type="file" aria-label="本地照片" accept={photoTypes.join(',')}
        onChange={e => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) void photo.load(file)
        }} />
      <Choices items={scenes} selected={transparent ? null : scene} choose={select}>
        {local ? (
          <button type="button" title="我的照片" aria-label="我的照片" aria-pressed={selected} onClick={() => select(local)}>
            <img src={local.photo?.thumb} alt="" />
            {selected && <Check strokeWidth={3} />}
          </button>
        ) : (
          <button className="elaina-import" aria-label="导入本地照片" onClick={() => input.current?.click()}
            title="选择照片或拖入画面，支持 25 MB 以内的 JPG、PNG、WebP">
            <Plus />照片
          </button>
        )}
      </Choices>
      {local && (
        <div className="elaina-photo-actions">
          <button onClick={() => input.current?.click()}>替换照片</button>
          <button aria-label="移除照片" title="移除照片" onClick={remove}><Trash2 /></button>
        </div>
      )}
    </div>
  )
}

function Atmosphere({ picture, update, fit }: Pick<Props, 'picture' | 'update' | 'fit'>) {
  const { effect } = picture
  if (picture.transparent) {
    return (
      <div className="elaina-sticker">
        <div className="elaina-sliders">
          <Slider name="贴纸白边" value={picture.outline} max={maxOutline} change={outline => update({ outline })} />
        </div>
        <div className="elaina-fit">
          横幅居中，四周留白
          <button onClick={fit} disabled={!fit}>完整贴纸</button>
        </div>
      </div>
    )
  }
  return (
    <div className="elaina-atmosphere" role="group" aria-label="光影与氛围">
      <div className="elaina-row">
        光影
        <div className="elaina-options">
          {(Object.keys(lighting) as Lighting[]).map(key => (
            <button key={key} aria-pressed={picture.lighting === key} onClick={() => update({ lighting: key })}>
              <i style={{ background: 'linear-gradient(145deg,' + lighting[key].high + ' 25%,' + lighting[key].low + ' 80%)' }} />
              {lighting[key].name}
            </button>
          ))}
        </div>
      </div>
      {picture.lighting !== 'natural' && (
        <div className="elaina-sliders">
          <Slider name="光影强度" value={picture.intensity} change={intensity => update({ intensity })} />
        </div>
      )}
      <div className="elaina-row">
        氛围
        <div className="elaina-options">
          {(Object.keys(effects) as Effect[]).map(key => (
            <button key={key} aria-pressed={effect === key}
              onClick={() => update({ effect: key })}>{effects[key]}</button>
          ))}
        </div>
      </div>
      <div className="elaina-sliders">
        <Slider name={effects[effect] + '数量'} value={picture.amount}
          change={amount => update({ amount })} />
      </div>
    </div>
  )
}

export default function ElainaControls({ gallery, recorder, reset, ...settings }: Props) {
  const [editing, setEditing] = useState(false)
  return (
    <aside className={editing ? 'elaina-editor' : 'elaina-gallery'} aria-label={editing ? '画面参数' : '选择场景'}>
      <div className="panel-head">
        {!editing && <h2>旅途场景</h2>}
        <button className="elaina-adjust" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          {editing ? <><ArrowLeft />返回场景</> : <><SlidersHorizontal />调整画面</>}
        </button>
        {recorder}
        {editing && <button aria-label="重置实验" title="重置实验" onClick={reset}><RotateCcw />重置</button>}
      </div>
      {editing ? <PictureSettings {...settings} /> : gallery}
    </aside>
  )
}

function PictureSettings({
  tools, playback, picture, iris, setIris, motion, shot, flight, setShot, traveler, setTraveler,
  openParts, photo, fit, lockPreview, setLockPreview, update, layer, zoom,
}: Omit<Props, 'gallery' | 'recorder' | 'reset'>) {
  const { format, portrait, scene, transparent } = picture
  const editingPerson = layer === 'person'
  return (
    <>
      {tools}
      {traveler && (
        <div className="elaina-traveler" role="group" aria-label={shot ? '伊蕾娜微动' : '晴汐微动'}>
          {shot && <div className="elaina-row">
            取景
            <div className="elaina-options">
              {([['bust', '半身'], ['face', '面部'], ['full', flight ? '全幅' : '全身']] as const).map(([value, label]) => (
                <button key={value} aria-pressed={shot === value} onClick={() => setShot(value)}>{label}</button>
              ))}
            </div>
          </div>}
          <div className="elaina-row">
            表情
            <div className="elaina-options">
              {([['natural', flight ? '自然眨眼' : shot ? '淡然' : '轻眨'], ['joy', shot ? '浅笑' : '微笑'], ['wink', shot ? '单眼轻眨' : '俏皮眨眼']] as const).filter(([key]) => !flight || key !== 'joy').map(([key, label]) => (
                <button key={key} aria-pressed={traveler.expression === key}
                  onClick={() => setTraveler({ ...traveler, expression: key })}>{label}</button>
              ))}
            </div>
          </div>
          <div className="elaina-sliders">
            <Slider name="发丝摆幅" value={traveler.breeze} change={breeze => setTraveler({ ...traveler, breeze })} />
            {flight && <Slider name="帽檐摆幅" value={flight.hat} change={flight.setHat} />}
            {flight && shot === 'full' && <Slider name="飞行摆幅" value={flight.ride} change={flight.setRide} />}
            <Slider name="呼吸幅度" value={traveler.breathing} change={breathing => setTraveler({ ...traveler, breathing })} />
            {flight && <Slider name="云海动效" value={flight.sky} change={flight.setSky} />}
            {flight && <Slider name="人物光彩" value={flight.light} change={flight.setLight} />}
          </div>
        </div>
      )}
      <div className="elaina-portraits" role="group" aria-label="角色造型">
        <div className="elaina-row">伊蕾娜<span>{shot ? '静态造型' : motion ? '点击切换立绘' : portrait.name}</span>
          <button className="parts-open" aria-haspopup="dialog" disabled={!openParts} onClick={openParts}>
            <Layers />分层与微动
          </button>
        </div>
        <Choices items={portraits} selected={motion ? null : portrait} choose={portrait => update({ portrait })} />
        <div className="elaina-iris" role="group" aria-label="瞳色">
          瞳色
          {shot || eyeWindows[portrait.id] ? irisTones.map(tone => (
            <button key={tone.name} aria-pressed={tone === iris} onClick={() => setIris(tone)}>
              <i aria-hidden="true" style={{ backgroundColor: tone.color }} />{tone.name}
            </button>
          )) : <span>闭眼造型</span>}
        </div>
      </div>
      {!flight && <Scenery picture={picture} update={update} photo={photo} />}
      <div className="elaina-formats" role="group" aria-label="画幅">
        <div className="elaina-row">
          画幅
          {format.key === 'square' && (
            <label title="导出时圆形以外的区域透明">
              <input type="checkbox" checked={picture.round} onChange={e => update({ round: e.target.checked })} />
              圆形裁切
            </label>
          )}
          {format.key === 'phone' && (
            <label title="仅预览时间的位置，不随图片导出">
              <input type="checkbox" checked={lockPreview} onChange={e => setLockPreview(e.target.checked)} />
              锁屏预览
            </label>
          )}
          <output>{format.width} × {format.height} px</output>
        </div>
        <div className="elaina-options">
          {formats.map(item => (
            <button key={item.key} title={item.name} aria-pressed={format === item}
              onClick={() => update({ format: item, transparent: item.key !== 'card' && transparent })}>
              {item.key === 'card' ? <Mail /> : <i style={{ aspectRatio: item.width / item.height }} />}
              {item.name}
            </button>
          ))}
        </div>
        {format.key === 'card' && (
          <div className="elaina-note">
            <label>寄语
              <input type="text" placeholder={scene.greeting} value={picture.message} maxLength={28}
                autoComplete="off" onChange={e => update({ message: e.target.value })} />
            </label>
            <label>地点
              <input type="text" placeholder={scene.location} value={picture.place} maxLength={22}
                autoComplete="off" onChange={e => update({ place: e.target.value })} />
            </label>
            <label>署名
              <input type="text" placeholder="Elaina" value={picture.signature} maxLength={12}
                autoComplete="off" onChange={e => update({ signature: e.target.value })} />
            </label>
          </div>
        )}
      </div>
      <div className="elaina-sliders">
        {playback && <Slider name="播放速度" percent value={playback.speed} min={25} max={200} change={playback.setSpeed} />}
        {!(shot && transparent) && <Slider name={flight ? '画面大小' : editingPerson ? '人物大小' : '风景大小'} percent value={camera(picture)[layer].zoom}
          min={editingPerson ? 60 : 100} max={200} change={zoom} />}
        {!editingPerson && !transparent && <p className="elaina-tip">{flight ? '放大后可拖动取景。切换到静态立绘可更换背景。' : '放大风景后，可在画面上拖动取景'}</p>}
        <Slider name="画面色温" disabled={!!shot && transparent} value={picture.warmth} min={-100} change={warmth => update({ warmth })} />
        {!flight && <Slider name="背景虚化" value={motion?.blur ?? picture.blur} disabled={transparent}
          change={motion?.setBlur ?? (blur => update({ blur }))} />}
      </div>
      {!flight && !(shot && transparent) && <Atmosphere picture={picture} update={update} fit={fit} />}
    </>
  )
}
