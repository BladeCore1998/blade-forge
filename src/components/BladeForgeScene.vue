<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Orbit,
  Plus,
  Minus,
  FolderOpen,
  Box,
  Play,
  Pause,
  Flame,
  Sword,
} from 'lucide-vue-next'
import type { createViewer, ViewerState } from '../lib/forge-viewer'

const target = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const ready = ref(false)
const expanded = ref(false)
const blocked = ref(false)
const busy = ref(false)
const error = ref('')
const name = ref('')
const flags = reactive<ViewerState>({ spin: false, live: false, active: null })
let view: ReturnType<typeof createViewer> | undefined
let motion: MediaQueryList | undefined

function toggle() {
  expanded.value = !expanded.value
  document.documentElement.classList.toggle('inspect', expanded.value)
  error.value = ''
  nextTick(() => target.value?.focus({ preventScroll: true }))
}

function clearMotion() {
  if (motion?.matches) flags.live = flags.spin = false
}
function reset() {
  flags.spin = false
  view?.reset()
}
function move(x: number, y = 0, scale = 1) {
  flags.spin = false
  view?.orbit(x, y, scale)
}
function key(event: KeyboardEvent) {
  if (event.key === 'Escape' && expanded.value) return toggle()
  if (!ready.value || event.target !== target.value) return
  const commands: Record<string, () => void> = {
    ArrowUp: () => move(0, -0.14),
    ArrowDown: () => move(0, 0.14),
    ArrowLeft: () => move(-0.18),
    ArrowRight: () => move(0.18),
    '+': () => move(0, 0, 0.89),
    '=': () => move(0, 0, 0.89),
    '-': () => move(0, 0, 1.12),
    Home: reset,
  }
  if (Object.prototype.hasOwnProperty.call(commands, event.key)) {
    event.preventDefault()
    commands[event.key]!()
  }
}
async function show(file?: File) {
  if (!view) return
  busy.value = true
  error.value = ''
  try {
    flags.spin = false
    await view.load(file)
    name.value = file?.name ?? ''
    ready.value = true
    if (expanded.value) target.value?.focus({ preventScroll: true })
  } catch {
    if (!ready.value) {
      blocked.value = true
      view?.stop()
      view = undefined
    } else error.value = '无法读取模型，请选择资源内嵌且未压缩的 GLB。'
  } finally {
    busy.value = false
  }
}
function chosen(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  if (file) show(file)
  field.value = ''
}
onMounted(async () => {
  if (!window.WebGL2RenderingContext) {
    blocked.value = true
    return
  }
  motion = matchMedia('(prefers-reduced-motion: reduce)')
  flags.live = !motion.matches
  motion.addEventListener('change', clearMotion)
  try {
    const { createViewer } = await import('../lib/forge-viewer')
    if (!target.value) return
    view = createViewer(target.value, flags)
    await show()
  } catch {
    blocked.value = true
  }
})
watch(flags, () => view?.invalidate())
onBeforeUnmount(() => {
  motion?.removeEventListener('change', clearMotion)
  document.documentElement.classList.remove('inspect')
  view?.stop()
  view = undefined
})
</script>

<template>
  <section
    class="blade-forge-scene atelier"
    :data-resonance="flags.active ?? 'idle'"
    :class="{ expanded }"
    :role="expanded ? 'dialog' : 'region'"
    :aria-modal="expanded || undefined"
    aria-label="铸剑台 3D 视图"
    @keydown="key"
  >
    <div class="ruler"></div>
    <div v-if="expanded" class="bar">
      <span><Box :size="18" /> {{ name || '钛金铸剑台' }}</span>
      <button title="打开本地 GLB" :disabled="busy" @click="input?.click()"><FolderOpen :size="17" /> 打开 GLB</button>
      <button v-if="name" title="恢复铸剑台" :disabled="busy" @click="show()"><Box :size="17" /> 恢复</button>
      <input hidden ref="input" type="file" accept=".glb" @change="chosen" />
    </div>
    <div
      ref="target"
      class="turn"
      :tabindex="ready ? 0 : -1"
      role="group"
      aria-label="模型视角，拖动旋转，滚轮或双指缩放，Home 复位"
    >
      <img v-if="!ready" class="forge-fallback" src="/forge.png" alt="钛金铸剑台" />
    </div>
    <div v-if="ready" class="orbit">
      <template v-if="!name">
        <button
          title="唤醒铸剑台"
          aria-label="唤醒铸剑台"
          class="heat"
          :class="{ lit: flags.active === 'forge' }"
          @click="view?.trigger('forge')"
        >
          <Flame :size="19" />
        </button>
        <button
          title="点亮剑身"
          aria-label="点亮剑身"
          class="radiance"
          :class="{ lit: flags.active === 'blade' }"
          @click="view?.trigger('blade')"
        >
          <Sword :size="19" />
        </button>
        <span class="divider"></span>
      </template>
      <button title="自动旋转" aria-label="自动旋转" :aria-pressed="flags.spin" @click="flags.spin = !flags.spin">
        <Orbit :size="18" />
      </button>
      <button title="缩小" aria-label="缩小" @click="move(0, 0, 1.14)"><Minus :size="16" /></button>
      <button title="放大" aria-label="放大" @click="move(0, 0, 1 / 1.14)"><Plus :size="16" /></button>
      <button title="视角复位" aria-label="视角复位" @click="reset"><RotateCcw :size="16" /></button>
      <button
        v-if="!name"
        :title="flags.live ? '暂停动效' : '播放动效'"
        :aria-label="flags.live ? '暂停动效' : '播放动效'"
        @click="flags.live = !flags.live"
      >
        <Pause v-if="flags.live" :size="15" /><Play v-else :size="15" />
      </button>
      <button
        class="expand"
        :title="expanded ? '退出大图' : '查看大图'"
        :aria-label="expanded ? '退出大图' : '查看大图'"
        @click="toggle"
      >
        <Minimize2 v-if="expanded" :size="17" /><Maximize2 v-else :size="17" />
      </button>
    </div>
    <span role="status" v-if="error || (busy && ready) || blocked" class="alert">{{
      blocked ? '静态预览' : error || '正在加载模型…'
    }}</span>
  </section>
</template>
<style>
html.inspect {
  overflow: hidden;
}
.inspect .hero {
  isolation: auto;
}
.inspect .app-header,
.inspect .intro,
.inspect .experiments,
.inspect .about,
.inspect .footer-tail {
  visibility: hidden;
}
</style>

<style scoped>
.atelier {
  position: absolute;
  inset: 0 -3% 0 47%;
  isolation: isolate;
}
.atelier button {
  background: none;
  border: 0;
  padding: 0;
  color: inherit;
}
.atelier .heat {
  color: #ffb15e;
}
.atelier .radiance {
  color: var(--acid);
}
.atelier .lit {
  background: var(--surface-raised);
  box-shadow: inset 0 -2px currentColor;
}
.divider {
  width: 1px;
  height: 16px;
  background: var(--line);
  margin: 0 8px;
}
.atelier .ruler {
  position: absolute;
  width: 15px;
  height: 62%;
  background: repeating-linear-gradient(transparent 0 11px, #99aabb55 11px 12px) right/6px 100% no-repeat;
}
.atelier.expanded {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: #0b0d10;
}
.atelier .ruler {
  right: 4.5%;
  top: 16%;
  opacity: 0.75;
}
.turn {
  position: absolute;
  inset: 0 0 55px;
  cursor: grab;
  touch-action: none;
}
.turn:active {
  cursor: grabbing;
}
.turn:focus-visible {
  outline: 1px dotted #86949c;
  outline-offset: -4px;
}
.turn img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.turn :deep(canvas) {
  display: block;
  filter: drop-shadow(0 12px 8px #0006);
}
.expanded .turn {
  inset: 60px 0 85px;
}
.orbit,
.bar,
.bar span,
.bar button,
.orbit button {
  display: flex;
  align-items: center;
}
.bar {
  height: 60px;
  padding: 0 max(18px, 5%);
  gap: 22px;
  font-size: 14px;
}
.bar span {
  gap: 10px;
  margin-right: auto;
  overflow: hidden;
  white-space: nowrap;
}
.bar span svg {
  color: var(--acid);
  flex: none;
}
.bar button {
  gap: 7px;
  flex: none;
  color: #cdd2d7;
  height: 44px;
}
.bar button:hover {
  color: var(--acid);
}
.orbit {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  gap: 3px;
  white-space: nowrap;
  color: #c5ccd3;
}
.orbit button {
  height: 36px;
  width: 36px;
  justify-content: center;
  border-radius: 5px;
}
.orbit button:hover,
.orbit button[aria-pressed='true'] {
  color: var(--acid);
  background: #ffffff0d;
}
.orbit .expand {
  border: 1px solid #3b4046;
  margin-left: 6px;
  color: #fff;
}
.alert {
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 13px;
  max-width: 96%;
  width: max-content;
  color: #eee;
  background: #12161b;
  padding: 8px 16px;
}
.expanded .orbit {
  bottom: 34px;
}
.expanded .orbit button {
  width: 44px;
  height: 44px;
}
.expanded .alert {
  bottom: 86px;
}
@media (max-width: 980px) {
  .atelier:not(.expanded) {
    left: 47%;
  }
  .atelier .ruler {
    display: none;
  }
}
@media (max-width: 720px) {
  .atelier:not(.expanded) {
    position: relative;
    inset: auto;
    height: clamp(255px, 37svh, 362px);
    margin-top: 4px;
  }
  .orbit {
    bottom: 8px;
    gap: 7px;
  }
  .orbit button {
    width: 39px;
    height: 39px;
  }
  .expanded .orbit {
    gap: 3px;
  }
  .bar {
    gap: 14px;
    font-size: 13px;
  }
  .bar span {
    gap: 6px;
  }
  .turn {
    bottom: 47px;
  }
}
@media (max-width: 365px) {
  .bar {
    padding: 0 10px;
    gap: 9px;
    font-size: 12px;
  }
  .orbit {
    gap: 4px;
  }
  .orbit button {
    width: 37px;
  }
}
@media (max-height: 680px) and (max-width: 720px) {
  .atelier:not(.expanded) {
    height: 224px;
  }
}
@media (max-height: 540px) and (min-width: 721px) {
  .atelier:not(.expanded) {
    position: absolute;
    inset: 0 0 0 49%;
    height: auto;
  }
  .orbit {
    gap: 1px;
    bottom: 6px;
  }
  .orbit button {
    width: 33px;
    height: 33px;
  }
}
@media (max-width: 980px) {
  .orbit,
  .expanded .orbit {
    gap: 0;
  }
  .orbit button,
  .expanded .orbit button {
    width: 35px;
  }
  .divider {
    margin: 0 3px;
  }
}
@media (max-width: 365px) {
  .orbit button,
  .expanded .orbit button {
    width: 32px;
  }
}
</style>
