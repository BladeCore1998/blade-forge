<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowRight, Clipboard, Download } from 'lucide-vue-next'
import ToolShell from '../components/ToolShell.vue'
import ToolIconButton from '../components/ToolIconButton.vue'
import ToolWorkbench from '../components/ToolWorkbench.vue'
import ToolEditor from '../components/ToolEditor.vue'
import { codecModes, reverseSteps, runCodec, type CodecIndent, type CodecMode, type CodecStep } from '../lib/codec'
import { useToolActions } from '../lib/tool-actions'

const defaults = (): CodecStep[] => [{ mode: 'base64', direction: 'encode' }]
const steps = ref(defaults())
const indent = ref<CodecIndent>(2)
const byLine = ref(false)
const input = ref('')
const lastValidResult = ref('')
const hasResult = ref(false)
const error = ref('')
const { message, failed, busy, reset, copy, download } = useToolActions()
const canUseResult = computed(() => hasResult.value && !error.value)
const ambiguousLines = ref(false)
const canSwap = computed(() => canUseResult.value && !!lastValidResult.value && !ambiguousLines.value)
const hasFormat = computed(() => steps.value.some(step => step.direction === 'format'))
const chained = computed({
  get: () => steps.value.length === 2,
  set: (enabled: boolean) => {
    if (enabled) steps.value.push({ mode: 'component', direction: 'encode' })
    else steps.value.pop()
  },
})
const directions = { encode: '编码', decode: '解码', format: '格式化', minify: '压缩' }
const summary = computed(() => steps.value.map(s => codecModes[s.mode] + ' ' + directions[s.direction]).join(' → '))
const inputBytes = computed(() => new TextEncoder().encode(input.value).length)
const outputBytes = computed(() => new TextEncoder().encode(lastValidResult.value).length)
const maxBytes = computed(() => Math.max(1, inputBytes.value, canUseResult.value ? outputBytes.value : 0))

watch([steps, input, byLine, indent], () => {
  reset()
  if (!input.value) {
    clearAll()
    return
  }
  const result = runCodec(input.value, steps.value, byLine.value, indent.value)
  ambiguousLines.value = !!result.ambiguousLines
  if (result.ok) {
    lastValidResult.value = result.value
    hasResult.value = true
    error.value = ''
  } else {
    error.value = result.error
  }
}, { deep: true })

function changeMode(step: CodecStep, event: Event) {
  step.mode = (event.target as HTMLSelectElement).value as CodecMode
  step.direction = step.mode === 'json' ? 'format' : 'encode'
  hasResult.value = false
  lastValidResult.value = ''
}

function resetSettings() {
  steps.value = defaults()
  byLine.value = false
  indent.value = 2
}

function clearAll() {
  input.value = ''
  ambiguousLines.value = false
  lastValidResult.value = ''
  hasResult.value = false
  error.value = ''
  reset()
}

function swapValues() {
  if (!canSwap.value) return
  input.value = lastValidResult.value
  steps.value = reverseSteps(steps.value)
}

function loadExample() {
  const first = steps.value[0]!
  const examples = {
    base64: '你好，Blade Forge!', base64url: 'Blade Forge / 工具箱 🚀',
    url: 'https://example.com/search?q=你好 world', component: '实验 & 设计 / 2026',
    unicode: '你好 👋', html: '<span title="Blade Forge">A & B</span>',
    string: 'Blade Forge\n"Hello, world!"', json: '{"name":"Blade Forge","tools":["codec","json-diff"],"local":true}',
    hex: 'Blade Forge · 十六进制', binary: 'Blade',
  }
  let text = examples[first.mode]
  if (byLine.value) text = text.replace(/\n/g, ' ')
  const source = byLine.value ? text + '\n' + (first.mode === 'json' ? '{"local":true}' : 'Blade Core') : text
  const prepare = first.direction === 'decode' ? runCodec(source, reverseSteps([first]), byLine.value, indent.value) : null
  input.value = prepare?.ok ? prepare.value : source
}

function downloadResult() {
  const finalMode = steps.value[steps.value.length - 1]!.mode
  if (canUseResult.value) download(lastValidResult.value, finalMode === 'json' && !byLine.value ? 'converted.json' : 'converted.txt')
}

onBeforeUnmount(reset)
</script>

<template>
  <ToolShell unit="codec">
    <ToolWorkbench settings="转换参数" :summary="summary" swap-label="交换输入与结果" clear-label="清空"
      :empty="!input" :can-swap="canSwap" :message="message || (ambiguousLines ? '有记录转为空值或多行，无法逐行反向转换。' : '')" :failed="failed"
      @clear="clearAll" @swap="swapValues" @example="loadExample" @reset="resetSettings">
      <template #default="{ wrap }">
        <ToolEditor id="codec-input" v-model="input" label="输入内容" title="输入" :wrap="wrap"
          :error="error ? '错误：' + error : ''" placeholder="输入文本或拖入文件…">
          <ToolIconButton label="复制输入" :disabled="!input || busy" @click="copy(input)"><Clipboard :size="16" /></ToolIconButton>
        </ToolEditor>
        <ToolEditor id="codec-output" :model-value="lastValidResult" label="转换结果" :wrap="wrap"
          :title="error && hasResult ? '上次有效结果' : '转换结果'" :placeholder="summary" readonly>
          <ToolIconButton label="复制结果" :disabled="!canUseResult || busy" @click="copy(lastValidResult)"><Clipboard :size="16" /></ToolIconButton>
        </ToolEditor>
      </template>
      <template #export>
        <ToolIconButton label="下载结果" :disabled="!canUseResult" @click="downloadResult"><Download :size="18" /></ToolIconButton>
      </template>
      <template #settings>
        <div v-for="(step, i) in steps" :key="i" class="codec-step">
          <label class="field">{{ i ? '第二步' : chained ? '第一步' : '转换类型' }}
            <select :value="step.mode" :aria-label="i ? '第二步类型' : '转换类型'" @change="changeMode(step, $event)">
              <option v-for="(name, mode) in codecModes" :key="mode" :value="mode">{{ name }}</option>
            </select>
          </label>
          <label class="field">方向
            <select v-model="step.direction" :aria-label="i ? '第二步方向' : '转换方向'">
              <template v-if="step.mode === 'json'"><option value="format">格式化</option><option value="minify">压缩</option></template>
              <template v-else><option value="encode">编码</option><option value="decode">解码</option></template>
            </select>
          </label>
        </div>
        <label v-if="hasFormat" class="field">JSON 缩进
          <select v-model="indent" aria-label="JSON 缩进"><option :value="2">2 空格</option><option :value="4">4 空格</option><option :value="'\t'">Tab</option></select>
        </label>
        <label class="switch-row">串联转换<input v-model="chained" type="checkbox" /></label>
        <label class="switch-row">逐行处理<input v-model="byLine" type="checkbox" /></label>
        <div class="byte-meter">
          <div>UTF-8 <span v-if="canUseResult">{{ inputBytes.toLocaleString() }} B <ArrowRight :size="14" /> {{ outputBytes.toLocaleString() }} B</span><span v-else>—</span></div>
          <div class="track"><i :style="{ width: inputBytes / maxBytes * 100 + '%' }"></i></div>
          <div class="track"><i :style="{ width: canUseResult ? outputBytes / maxBytes * 100 + '%' : '0%' }"></i></div>
        </div>
      </template>
    </ToolWorkbench>
  </ToolShell>
</template>

<style scoped>
.codec-step { display: grid; grid-template-columns: minmax(0, 1fr) 95px; gap: 10px; }
.byte-meter { border-top: 1px solid var(--line); padding-top: 18px; font: 12px var(--font-mono); color: var(--muted); }
.byte-meter div:first-child, .byte-meter span { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.byte-meter span { color: var(--ink); }
.track { margin-top: 10px; background: var(--surface-raised); height: 4px; }
.track i { display: block; background: var(--muted); height: 100%; }
.track:last-child i { background: var(--accent); }
</style>
