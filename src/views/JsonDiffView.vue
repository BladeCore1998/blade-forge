<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, Pencil } from 'lucide-vue-next'
import JsonDiffTree from '../components/JsonDiffTree.vue'
import ToolShell from '../components/ToolShell.vue'
import { compareJsonDocuments, parseJsonDocument, type DiffKind } from '../lib/json-diff'

const leftInput = ref('')
const rightInput = ref('')
const leftError = ref('')
const rightError = ref('')
const lastValidComparison = ref<ReturnType<typeof compareJsonDocuments> | null>(null)

watch([leftInput, rightInput], () => {
  const left = parseJsonDocument(leftInput.value)
  const right = parseJsonDocument(rightInput.value)
  leftError.value = left.ok ? '' : left.error
  rightError.value = right.ok ? '' : right.error

  if (left.ok && right.ok) {
    lastValidComparison.value = compareJsonDocuments(left.value, right.value)
  }
}, { immediate: true })

const comparison = computed(() => lastValidComparison.value)

function focusFirst(kind: DiffKind) {
  const first = comparison.value?.differences.find((difference) => difference.kind === kind)
  const id = `diff-${first?.path || 'root'}`
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
</script>

<template>
  <ToolShell title="JSON 对比检查器" description="按结构定位两份 JSON 的新增、删除与修改，数组按索引逐项比较。">
    <section class="json-inputs">
      <label><span>LEFT JSON</span><textarea v-model="leftInput" aria-label="左侧 JSON" placeholder="粘贴基准 JSON..." spellcheck="false"></textarea><p v-if="leftError" class="error">左侧 JSON：{{ leftError }}</p></label>
      <label><span>RIGHT JSON</span><textarea v-model="rightInput" aria-label="右侧 JSON" placeholder="粘贴待比较 JSON..." spellcheck="false"></textarea><p v-if="rightError" class="error">右侧 JSON：{{ rightError }}</p></label>
    </section>

    <section class="diff-area" aria-live="polite">
      <div class="summary">
        <div><p class="eyebrow">DIFFERENCE SUMMARY</p><h2>结构化变化</h2></div>
        <div class="summary-actions">
          <button type="button" :disabled="!comparison?.summary.added" @click="focusFirst('added')"><ArrowDown :size="16" /> 新增 {{ comparison?.summary.added ?? 0 }}</button>
          <button type="button" :disabled="!comparison?.summary.removed" @click="focusFirst('removed')"><ArrowUp :size="16" /> 删除 {{ comparison?.summary.removed ?? 0 }}</button>
          <button type="button" :disabled="!comparison?.summary.modified" @click="focusFirst('modified')"><Pencil :size="15" /> 修改 {{ comparison?.summary.modified ?? 0 }}</button>
        </div>
      </div>
      <div v-if="comparison && comparison.differences.length" class="tree"><JsonDiffTree v-for="difference in comparison.differences" :key="`${difference.kind}-${difference.path}`" :difference="difference" /></div>
      <p v-else class="empty">输入两份有效 JSON 后将在此显示结构化差异。</p>
    </section>
  </ToolShell>
</template>

<style scoped>
.json-inputs { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
label { background: var(--surface-raised); border: 1px solid var(--line); display: grid; gap: 9px; padding: 16px; }
label > span, .eyebrow { color: var(--electric); font-family: Consolas, monospace; font-size: .72rem; letter-spacing: .08em; margin: 0; }
textarea { background: #0c0f0d; border: 1px solid var(--line); color: var(--ink); font-family: Consolas, monospace; font-size: .84rem; line-height: 1.65; min-height: 260px; outline: none; padding: 12px; resize: vertical; }
textarea:focus { border-color: var(--electric); }
.error { color: var(--danger); font-size: .78rem; margin: 0; overflow-wrap: anywhere; }
.diff-area { border-top: 1px solid var(--line); margin-top: 34px; padding-top: 26px; }
.summary { align-items: end; display: flex; gap: 20px; justify-content: space-between; margin-bottom: 22px; }
h2 { font-size: clamp(1.55rem, 2.6vw, 2.5rem); margin: 8px 0 0; }
.summary-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.summary-actions button { align-items: center; background: transparent; border: 1px solid var(--line); color: var(--ink); display: inline-flex; font-size: .8rem; gap: 5px; min-height: 38px; padding: 0 10px; }
.summary-actions button:not(:disabled):hover { border-color: var(--acid); color: var(--acid); }
.summary-actions button:disabled { color: var(--muted); cursor: default; opacity: .55; }
.empty { color: var(--muted); line-height: 1.7; padding: 36px 0; }
@media (max-width: 720px) { .json-inputs { grid-template-columns: 1fr; } .summary { align-items: start; flex-direction: column; } .summary-actions { justify-content: flex-start; } }
</style>
