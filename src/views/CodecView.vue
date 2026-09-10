<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowLeftRight, Clipboard, Download, FileText, Trash2 } from 'lucide-vue-next'
import ToolShell from '../components/ToolShell.vue'
import ToolIconButton from '../components/ToolIconButton.vue'
import ToolEditorGroup from '../components/ToolEditorGroup.vue'
import { convertCodec, type CodecDirection, type CodecMode } from '../lib/codec'
import { useToolActions } from '../lib/tool-actions'

const mode = ref<CodecMode>('base64')
const direction = ref<CodecDirection>('encode')
const input = ref('')
const lastValidResult = ref('')
const hasResult = ref(false)
const error = ref('')
const { message, failed, busy, reset, copy, download } = useToolActions()
const inputLength = computed(() => Array.from(input.value).length)
const outputLength = computed(() => Array.from(lastValidResult.value).length)
const canUseResult = computed(() => hasResult.value && !error.value)
const directionOptions = computed(() => mode.value === 'json'
  ? [{ value: 'format', label: '格式化' }, { value: 'minify', label: '压缩' }]
  : [{ value: 'encode', label: '编码' }, { value: 'decode', label: '解码' }])

watch(mode, () => {
  direction.value = mode.value === 'json' ? 'format' : 'encode'
  lastValidResult.value = ''
  hasResult.value = false
}, { flush: 'sync' })

watch([mode, direction, input], () => {
  reset()
  if (!input.value) {
    error.value = ''
    lastValidResult.value = ''
    hasResult.value = false
    return
  }
  const result = convertCodec(mode.value, direction.value, input.value)
  if (result.ok) {
    lastValidResult.value = result.value
    hasResult.value = true
    error.value = ''
  } else {
    error.value = result.error
  }
}, { immediate: true })

function clearAll() {
  input.value = ''
  lastValidResult.value = ''
  hasResult.value = false
  error.value = ''
  reset()
}

function swapValues() {
  if (!canUseResult.value) return
  input.value = lastValidResult.value
  direction.value = ({ encode: 'decode', decode: 'encode', format: 'minify', minify: 'format' } as const)[direction.value]
}

function loadExample() {
  const examples = { base64: '你好，Blade Forge!', url: 'https://example.com/search?q=你好 world', unicode: '你好 👋', json: '{"name":"Blade Forge","tools":["codec","json-diff"],"local":true}' }
  const example = examples[mode.value]
  if (direction.value === 'decode') {
    const encoded = convertCodec(mode.value, 'encode', example)
    input.value = encoded.ok ? encoded.value : example
  } else input.value = example
}

function downloadResult() {
  if (canUseResult.value) download(lastValidResult.value, mode.value === 'json' ? 'converted.json' : 'converted.txt')
}

onBeforeUnmount(reset)
</script>

<template>
  <ToolShell title="编解码工作台" description="Base64、URL、Unicode 转义与 JSON">
    <section class="tool-toolbar" aria-label="转换控制">
      <div class="tool-actions codec-selects">
        <label class="tool-select">转换类型<select v-model="mode" aria-label="转换类型"><option value="base64">Base64</option><option value="url">URL</option><option value="unicode">Unicode 转义</option><option value="json">JSON</option></select></label>
        <label class="tool-select">转换方向<select v-model="direction" aria-label="转换方向"><option v-for="option in directionOptions" :key="option.value" :value="option.value">{{ option.label }}</option></select></label>
      </div>
      <div class="tool-actions">
        <ToolIconButton label="填入示例" :disabled="!!input" @click="loadExample"><FileText :size="17" /></ToolIconButton>
        <ToolIconButton label="交换输入与结果" :disabled="!canUseResult" @click="swapValues"><ArrowLeftRight :size="17" /></ToolIconButton>
        <ToolIconButton label="清空" :disabled="!input && !hasResult" @click="clearAll"><Trash2 :size="17" /></ToolIconButton>
      </div>
    </section>
    <ToolEditorGroup>
      <div class="tool-editor">
        <div class="editor-heading"><label for="codec-input">输入</label><span class="editor-meta">{{ inputLength.toLocaleString() }} 字符</span></div>
        <textarea id="codec-input" v-model="input" aria-label="输入内容" :aria-invalid="!!error" :aria-describedby="error ? 'codec-error' : undefined" placeholder="输入内容…" spellcheck="false"></textarea>
        <p v-if="error" id="codec-error" class="error" role="alert">错误：{{ error }}</p>
      </div>
      <div class="tool-editor">
        <div class="editor-heading">
          <label for="codec-output">{{ error && hasResult ? '上次有效结果' : '结果' }}</label>
          <div class="tool-actions"><span class="editor-meta">{{ outputLength.toLocaleString() }} 字符</span>
            <ToolIconButton label="复制结果" :disabled="!canUseResult || busy" @click="copy(lastValidResult)"><Clipboard :size="16" /></ToolIconButton>
            <ToolIconButton label="下载结果" :disabled="!canUseResult" @click="downloadResult"><Download :size="16" /></ToolIconButton>
          </div>
        </div>
        <textarea id="codec-output" :value="lastValidResult" aria-label="转换结果" placeholder="暂无结果" readonly spellcheck="false"></textarea>
      </div>
    </ToolEditorGroup>
    <p class="tool-feedback" :class="{ 'is-error': failed }" role="status">{{ message }}</p>
  </ToolShell>
</template>

<style scoped>
.codec-selects { flex-wrap: wrap; gap: 16px; }
@media (max-width: 720px) { .codec-selects { flex-shrink: 1; width: 100%; } }
</style>
