<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Download, Maximize2, Minimize2, Pause, Play, RotateCcw, Shuffle, SlidersHorizontal, Trash2, Undo2 } from 'lucide-vue-next'
import type { Studio } from '../config/site'
import { settings } from '../lib/studios/settings'
import { sky, type Frame } from '../lib/studios/paint'
import { createGalaxy } from '../lib/studios/galaxy'
import { aurora } from '../lib/studios/aurora'
import { brushPoint, kaleidoscope, type Stroke } from '../lib/studios/kaleidoscope'

const { unit } = defineProps<{ unit: Studio }>()
const drawing = unit.id === 'kaleidoscope'
const options = settings[unit.id]
const defaults = () => options.sliders.map(s => s[3])
const values = ref(defaults())
const palette = ref(0)
const scheme = computed(() => options.colors[palette.value]!)
const canvas = ref<HTMLCanvasElement>()
const expanded = ref(false)
const playing = ref(false)
const hasInk = ref(false)
const error = ref('')
const position = { x: .5, y: .5 }
const strokes: Stroke[] = []
const galaxy = createGalaxy()
let background: HTMLCanvasElement | undefined
let backgroundKey = ''
let pattern = true
let pointer: number | null = null
let seed = 1
let time = 0
let last = 0
let frame = 0
let visible = true
let motion: MediaQueryList
let observer: IntersectionObserver

function paint(target: HTMLCanvasElement) {
  const ctx = target.getContext('2d')
  if (!ctx) {
    error.value = '当前浏览器无法绘制画布'
    return false
  }
  const data: Frame = {
    ctx, width: 1000, height: 600, ink: scheme.value.ink, time, position, seed, values: values.value,
  }
  ctx.save()
  ctx.scale(target.width / data.width, target.height / data.height)
  if (drawing) {
    // 手绘时保留底纹，只重画笔迹。缓存属于当前实验，导出时按目标分辨率重建。
    const key = [seed, pattern, palette.value, ...values.value, target.width].join()
    if (!background || backgroundKey !== key) {
      sky(data)
      if (pattern) kaleidoscope(data, [], true)
      background = document.createElement('canvas')
      background.width = target.width
      background.height = target.height
      background.getContext('2d')!.drawImage(target, 0, 0)
      backgroundKey = key
      ctx.restore()
      ctx.save()
      ctx.scale(target.width / data.width, target.height / data.height)
    } else ctx.drawImage(background, 0, 0, data.width, data.height)
    ctx.globalCompositeOperation = 'lighter'
    if (strokes.length) kaleidoscope(data, strokes, false)
  } else {
    sky(data)
    if (unit.id === 'galaxy') galaxy(data)
    else aurora(data)
  }
  ctx.restore()
  return true
}

function invalidate() {
  if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
}
function draw(now: number) {
  frame = 0
  if (!canvas.value || !visible || document.hidden) return
  if (playing.value && last) time += Math.min(now - last, 100) / 1000
  last = playing.value ? now : 0
  if (paint(canvas.value) && playing.value) invalidate()
}
function reduce() {
  if (motion.matches) playing.value = false
}
onMounted(() => {
  motion = matchMedia('(prefers-reduced-motion: reduce)')
  playing.value = !drawing && !motion.matches
  motion.addEventListener('change', reduce)
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    last = 0
    invalidate()
  })
  observer.observe(canvas.value!)
  document.addEventListener('visibilitychange', invalidate)
  invalidate()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  motion.removeEventListener('change', reduce)
  observer.disconnect()
  document.removeEventListener('visibilitychange', invalidate)
})
watch([values, palette, playing], invalidate, { deep: true })

function begin(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || pointer !== null) return
  pointer = event.pointerId
  canvas.value!.setPointerCapture(pointer)
  if (drawing) {
    strokes.push([])
    hasInk.value = true
  }
  move(event)
}
function move(event: PointerEvent) {
  if (pointer !== event.pointerId) return
  const rect = canvas.value!.getBoundingClientRect()
  position.x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  position.y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  if (drawing) {
    strokes[strokes.length - 1]?.push(brushPoint(position.x * 1000, position.y * 600, 1000, 600, values.value[2]!))
  }
  invalidate()
}
function end(event: PointerEvent) {
  if (event.pointerId === pointer) pointer = null
}
function cycleFocus(event: KeyboardEvent) {
  if (!expanded.value) return
  const controls = (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('canvas[tabindex="0"], button:enabled')
  const first = controls[0]
  const lastControl = controls[controls.length - 1]
  if (event.shiftKey && event.target === first) {
    event.preventDefault()
    lastControl?.focus()
  } else if (!event.shiftKey && event.target === lastControl) {
    event.preventDefault()
    first?.focus()
  }
}
function key(event: KeyboardEvent) {
  if (drawing || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return
  event.preventDefault()
  if (event.key === 'ArrowLeft') position.x -= .04
  if (event.key === 'ArrowRight') position.x += .04
  if (event.key === 'ArrowUp') position.y -= .04
  if (event.key === 'ArrowDown') position.y += .04
  position.x = Math.max(0, Math.min(1, position.x))
  position.y = Math.max(0, Math.min(1, position.y))
  invalidate()
}
function clear() {
  strokes.length = 0
  hasInk.value = pattern = false
  invalidate()
}
function undo() {
  strokes.pop()
  hasInk.value = strokes.length > 0
  invalidate()
}
function reset() {
  clear()
  pattern = true
  values.value = defaults()
  palette.value = 0
  position.x = position.y = .5
  seed = 1
  time = last = 0
}
function shuffle() {
  seed++
  pattern = true
  values.value = options.sliders.map(([, min, max]) => min + Math.floor(Math.random() * (max - min + 1)))
}
function save() {
  error.value = ''
  try {
    const image = document.createElement('canvas')
    image.width = 2000
    image.height = 1200
    if (!paint(image)) return
    const link = document.createElement('a')
    link.href = image.toDataURL('image/png')
    link.download = 'blade-forge-' + unit.id + '.png'
    link.click()
  } catch {
    error.value = '图片导出失败，请重试'
  }
}
</script>

<template>
  <div class="studio">
    <div class="screen" :class="{ expanded }" :role="expanded ? 'dialog' : 'region'"
      :aria-modal="expanded || undefined" :aria-label="unit.title" @keydown.tab="cycleFocus" @keydown.esc="expanded = false">
      <canvas
        ref="canvas" width="1200" height="720" :tabindex="drawing ? -1 : 0"
        :class="{ drawing }" :aria-label="unit.title + '，' + options.gesture" :title="options.gesture"
        @pointerdown="begin" @pointermove="move" @pointerup="end" @pointercancel="end" @lostpointercapture="end" @keydown="key"
      ></canvas>
      <div class="toolbar">
        <template v-if="drawing">
          <button aria-label="撤销一笔" title="撤销一笔" :disabled="!hasInk" @click="undo"><Undo2 /></button>
          <button aria-label="清空画布" title="清空画布" @click="clear"><Trash2 /></button>
        </template>
        <button v-else :aria-label="playing ? '暂停' : '播放'" :title="playing ? '暂停' : '播放'" @click="playing = !playing">
          <Pause v-if="playing" /><Play v-else />
        </button>
        <button aria-label="随机生成" title="随机生成" @click="shuffle"><Shuffle /></button>
        <button :aria-label="expanded ? '退出大图' : '查看大图'" :title="expanded ? '退出大图' : '查看大图'" @click="expanded = !expanded">
          <Minimize2 v-if="expanded" /><Maximize2 v-else />
        </button>
        <button class="save" aria-label="导出 PNG" title="导出 PNG · 2000 × 1200" @click="save"><Download /></button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <aside aria-label="画面参数">
      <div class="panel-head"><SlidersHorizontal />画面参数
        <button aria-label="重置实验" title="重置实验" @click="reset"><RotateCcw /></button>
      </div>
      <label v-for="([name, min, max], index) in options.sliders" :key="name">
        <span>{{ name }}</span><output>{{ values[index] }}{{ name === '旋转角度' ? '°' : '' }}</output>
        <input type="range" :aria-label="name" v-model.number="values[index]" :min="min" :max="max" />
      </label>
      <div class="palette"><span>配色</span><output>{{ scheme.name }}</output>
        <div class="swatches">
          <button
            v-for="(choice, i) in options.colors" :key="choice.name" :aria-pressed="i === palette"
            :aria-label="choice.name" :title="choice.name" @click="palette = i"
          ><span v-for="c in choice.ink" :key="c" :style="{ background: c }"></span></button>
        </div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.studio { display: grid; grid-template-columns: minmax(0, 1fr) 276px; gap: 26px; padding-bottom: 18px; }
.screen { display: flex; flex-direction: column; background: #04050c; border: 1px solid var(--line); border-radius: 7px; overflow: hidden; }
canvas { display: block; width: 100%; height: auto; aspect-ratio: 5 / 3; margin: auto; touch-action: none; cursor: grab; }
canvas:active { cursor: grabbing; }
canvas.drawing { cursor: crosshair; }
canvas:focus-visible { outline-offset: -3px; }
.toolbar,.panel-head,button,.swatches { display: flex; align-items: center; }
.toolbar { padding: 7px 12px; gap: 6px; border-top: 1px solid var(--line); background: var(--panel); }
button { background: none; color: #c3cad0; border: 0; border-radius: 5px; padding: 0; justify-content: center; width: 40px; height: 40px; }
button:disabled { opacity: .36; cursor: default; }
button:hover:not(:disabled) { background: var(--surface-raised); color: var(--accent); }
svg { width: 18px; height: 18px; }
.save { margin-left: auto; color: var(--accent); }
.expanded { position: fixed; inset: 0; z-index: 40; border: 0; border-radius: 0; }
.expanded canvas { width: min(100%, calc((100dvh - 55px) * 5 / 3)); }
:global(html:has(.studio .expanded)) { overflow: hidden; }
:global(.tool-page:has(.studio .expanded) :is(.app-header, nav, .tool-heading, aside, .site-compliance)) { visibility: hidden; }
@media (min-width: 851px) {
  .screen:not(.expanded) canvas { max-width: max(560px, calc((100svh - 285px) * 5 / 3)); }
}
aside { align-self: center; }
.panel-head { font-size: 16px; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid var(--line); }
.panel-head > svg { color: var(--accent); }
.panel-head button { margin-left: auto; }
label,.palette { display: grid; grid-template-columns: 1fr auto; gap: 7px; align-items: center; margin-top: 18px; font-size: 14px; color: #d5dadf; }
output { color: var(--accent); font: 14px var(--font-mono); }
input,.swatches { grid-column: 1 / -1; }
input { width: 100%; height: 24px; margin: 0; accent-color: var(--accent); cursor: pointer; }
.swatches { gap: 12px; margin: 6px 4px; }
.swatches button { flex: 1; overflow: hidden; height: 36px; }
.swatches button[aria-pressed="true"] { outline: 2px solid var(--ink); outline-offset: 3px; }
.swatches span { flex: 1; height: 100%; }
.swatches button:hover { filter: brightness(1.24); }
.screen p { margin: 0; padding: 8px 14px; color: var(--danger); }
@media(max-width: 1040px) {
  .studio { grid-template-columns: minmax(0, 1fr) 228px; gap: 20px; }
  label,.palette { margin-top: 10px; }
}
@media(max-width: 850px) {
  .studio { grid-template-columns: 1fr; gap: 11px; }
  aside { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 26px; }
  .panel-head { grid-column: 1 / -1; padding-bottom: 3px; }
  .swatches { gap: 10px; margin-block: 0; }
  .swatches button { height: 26px; width: auto; }
  .toolbar { padding-block: 3px; }
}
@media(max-width: 540px) {
  aside { display: block; }
  label { grid-template-columns: 72px 1fr 36px; gap: 12px; min-height: 38px; }
  label output { grid-column: 3; text-align: right; }
  label input { grid-column: 2; grid-row: 1; }
  .swatches { margin-top: 6px; gap: 15px; }
  .swatches button { height: 34px; }
}
</style>
