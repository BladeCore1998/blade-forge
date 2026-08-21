<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeftRight, Clipboard, Trash2 } from 'lucide-vue-next'
import ToolShell from '../components/ToolShell.vue'
import { convertCodec, type CodecDirection, type CodecMode } from '../lib/codec'

const mode = ref<CodecMode>('base64')
const direction = ref<CodecDirection>('encode')
const input = ref('')
const lastValidResult = ref('')
const error = ref('')
const copied = ref(false)

const directionOptions = computed(() => mode.value === 'json'
  ? [{ value: 'format', label: '格式化' }, { value: 'minify', label: '压缩' }]
  : [{ value: 'encode', label: '编码' }, { value: 'decode', label: '解码' }])

watch(mode, () => {
  direction.value = mode.value === 'json' ? 'format' : 'encode'
})

watch([mode, direction, input], () => {
  if (!input.value) {
    error.value = ''
    lastValidResult.value = ''
    return
  }

  const result = convertCodec(mode.value, direction.value, input.value)
  if (result.ok) {
    lastValidResult.value = result.value
    error.value = ''
  } else {
    error.value = result.error
  }
}, { immediate: true })

async function copyResult() {
  if (!lastValidResult.value) return
  await navigator.clipboard?.writeText(lastValidResult.value)
  copied.value = true
  window.setTimeout(() => { copied.value = false }, 1200)
}

function clearAll() {
  input.value = ''
  lastValidResult.value = ''
  error.value = ''
}

function swapValues() {
  if (!lastValidResult.value) return
  const previousInput = input.value
  input.value = lastValidResult.value
  lastValidResult.value = previousInput
}
</script>

<template>
  <ToolShell title="编解码工作台" description="Base64、URL、Unicode 转义与 JSON 的实时本地转换。">
    <section class="codec-controls" aria-label="转换控制">
      <label>转换类型<select v-model="mode" aria-label="转换类型"><option value="base64">Base64</option><option value="url">URL</option><option value="unicode">Unicode 转义</option><option value="json">JSON</option></select></label>
      <label>转换方向<select v-model="direction" aria-label="转换方向"><option v-for="option in directionOptions" :key="option.value" :value="option.value">{{ option.label }}</option></select></label>
      <div class="actions"><button type="button" title="交换输入与结果" aria-label="交换输入与结果" @click="swapValues"><ArrowLeftRight :size="18" /></button><button type="button" title="复制结果" aria-label="复制结果" @click="copyResult"><Clipboard :size="18" /></button><button type="button" title="清空" aria-label="清空" @click="clearAll"><Trash2 :size="18" /></button></div>
    </section>

    <section class="workbench">
      <label class="pane"><span>INPUT</span><textarea v-model="input" aria-label="输入内容" placeholder="在这里粘贴或输入内容..." spellcheck="false"></textarea></label>
      <div class="divider" aria-hidden="true"></div>
      <label class="pane"><span>OUTPUT</span><textarea :value="lastValidResult" aria-label="转换结果" placeholder="转换结果会在此实时出现" readonly spellcheck="false"></textarea><p v-if="error" class="error">错误：{{ error }}</p><p v-else-if="copied" class="success">已复制到剪贴板</p></label>
    </section>
  </ToolShell>
</template>

<style scoped>
.codec-controls { align-items: end; display: grid; gap: 14px; grid-template-columns: minmax(160px, 1fr) minmax(160px, 1fr) auto; margin-bottom: 18px; }
label { color: var(--muted); display: grid; font-size: .77rem; gap: 8px; letter-spacing: .04em; }
select, textarea { background: #0c0f0d; border: 1px solid var(--line); color: var(--ink); outline: none; }
select { min-height: 43px; padding: 0 10px; }
select:focus, textarea:focus { border-color: var(--electric); }
.actions { display: flex; gap: 8px; }
.actions button { align-items: center; background: var(--surface-raised); border: 1px solid var(--line); color: var(--ink); display: inline-flex; height: 43px; justify-content: center; width: 43px; }
.actions button:hover { border-color: var(--acid); color: var(--acid); }
.workbench { display: grid; grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr); min-height: 500px; }
.pane { background: var(--surface-raised); padding: 17px; }
.pane > span { color: var(--electric); font-family: Consolas, monospace; font-size: .72rem; }
textarea { font-family: Consolas, monospace; font-size: .86rem; line-height: 1.7; margin-top: 8px; min-height: 430px; padding: 13px; resize: vertical; width: 100%; }
.divider { background: var(--line); }
.error, .success { font-size: .8rem; margin: 10px 0 0; }
.error { color: var(--danger); }
.success { color: var(--acid); }
@media (max-width: 720px) { .codec-controls { align-items: stretch; grid-template-columns: 1fr 1fr; } .actions { grid-column: span 2; } .workbench { grid-template-columns: 1fr; } .divider { height: 1px; width: 100%; } textarea { min-height: 310px; } }
</style>
