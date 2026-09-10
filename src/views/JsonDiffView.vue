<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowLeftRight, Clipboard, Download, FileText, Trash2, Braces, ChevronLeft, ChevronRight, ArrowUp, ArrowDown } from 'lucide-vue-next'
import JsonDiffTree from '../components/JsonDiffTree.vue'
import ToolIconButton from '../components/ToolIconButton.vue'
import ToolEditorGroup from '../components/ToolEditorGroup.vue'
import ToolShell from '../components/ToolShell.vue'
import { compareJsonDocuments, parseJsonDocument, type DiffKind } from '../lib/json-diff'
import { useToolActions } from '../lib/tool-actions'

const leftInput = ref('')
const rightInput = ref('')
const leftParsed = computed(() => parseJsonDocument(leftInput.value))
const rightParsed = computed(() => parseJsonDocument(rightInput.value))
const leftError = computed(() => leftInput.value.trim() && !leftParsed.value.ok ? leftParsed.value.error : '')
const rightError = computed(() => rightInput.value.trim() && !rightParsed.value.ok ? rightParsed.value.error : '')
const comparison = ref<ReturnType<typeof compareJsonDocuments> | null>(null)
const comparisonError = ref('')
const category = ref<DiffKind | 'all'>('all')
const query = ref('')
const page = ref(1)
const active = ref(-1)
const pageSize = 50
const { message, failed, busy, reset, copy, download } = useToolActions()
const currentValid = computed(() => leftParsed.value.ok && rightParsed.value.ok && !comparisonError.value)
const stale = computed(() => !!comparison.value && !currentValid.value)
const kinds = [{ value: 'added', label: '新增' }, { value: 'removed', label: '删除' }, { value: 'modified', label: '修改' }] as const
const filtered = computed(() => (comparison.value?.differences ?? []).filter(item =>
  (category.value === 'all' || category.value === item.kind) && (item.path || '$').toLowerCase().includes(query.value.trim().toLowerCase())))
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))

watch([leftInput, rightInput], () => {
  reset()
  comparisonError.value = ''
  if (!leftInput.value.trim() && !rightInput.value.trim()) comparison.value = null
  else if (leftParsed.value.ok && rightParsed.value.ok) {
    try { comparison.value = compareJsonDocuments(leftParsed.value.value, rightParsed.value.value) }
    catch { comparisonError.value = '对比失败：JSON 嵌套过深或数据过大，请精简后重试' }
  }
}, { immediate: true })
watch([filtered], () => { page.value = 1; active.value = -1 })

function formatSide(side: 'left' | 'right') {
  const parsed = side === 'left' ? leftParsed.value : rightParsed.value
  if (!parsed.ok) return
  if (side === 'left') leftInput.value = JSON.stringify(parsed.value, null, 2)
  else rightInput.value = JSON.stringify(parsed.value, null, 2)
}
function clearAll() {
  leftInput.value = ''; rightInput.value = ''; comparison.value = null
  category.value = 'all'; query.value = ''; reset()
}
function swap() { [leftInput.value, rightInput.value] = [rightInput.value, leftInput.value] }
function example() {
  leftInput.value = JSON.stringify({ name: 'Blade Forge', version: 1, legacy: true, tools: ['codec'] }, null, 2)
  rightInput.value = JSON.stringify({ name: 'Blade Forge', version: 2, local: true, tools: ['codec', 'json-diff'] }, null, 2)
}
async function navigate(offset: number) {
  if (!filtered.value.length) return
  active.value = active.value < 0 ? (offset > 0 ? 0 : filtered.value.length - 1) : (active.value + offset + filtered.value.length) % filtered.value.length
  page.value = Math.floor(active.value / pageSize) + 1
  await nextTick()
  const element = document.getElementById('diff-item-' + active.value)
  element?.focus({ preventScroll: true })
  element?.scrollIntoView({ behavior: 'auto', block: 'center' })
}
function exportReport() {
  if (currentValid.value && comparison.value) download(JSON.stringify(comparison.value, null, 2), 'json-diff.json', 'application/json;charset=utf-8')
}
onBeforeUnmount(reset)
</script>

<template>
  <ToolShell title="JSON 对比检查器" description="结构化差异 · 数组按索引比较">
    <div class="tool-toolbar">
      <span class="editor-meta">基准版本 / 待比较版本</span>
      <div class="tool-actions">
        <ToolIconButton label="填入示例" :disabled="!!leftInput || !!rightInput" @click="example"><FileText :size="17" /></ToolIconButton>
        <ToolIconButton label="交换左右" :disabled="!leftInput && !rightInput" @click="swap"><ArrowLeftRight :size="17" /></ToolIconButton>
        <ToolIconButton label="清空全部" :disabled="!leftInput && !rightInput" @click="clearAll"><Trash2 :size="17" /></ToolIconButton>
        <ToolIconButton label="下载差异报告" :disabled="!currentValid || !comparison" @click="exportReport"><Download :size="17" /></ToolIconButton>
      </div>
    </div>
    <ToolEditorGroup>
      <div class="tool-editor">
        <div class="editor-heading"><label for="left-json">左侧 JSON</label><div class="tool-actions">
          <ToolIconButton label="格式化左侧" :disabled="!leftParsed.ok" @click="formatSide('left')"><Braces :size="16" /></ToolIconButton>
          <ToolIconButton label="复制左侧" :disabled="!leftInput || busy" @click="copy(leftInput)"><Clipboard :size="16" /></ToolIconButton>
          <ToolIconButton label="清空左侧" :disabled="!leftInput" @click="leftInput = ''"><Trash2 :size="16" /></ToolIconButton>
        </div></div>
        <textarea id="left-json" v-model="leftInput" aria-label="左侧 JSON" :aria-invalid="!!leftError" :aria-describedby="leftError ? 'left-error' : undefined" placeholder="基准 JSON…" spellcheck="false"></textarea>
        <p v-if="leftError" id="left-error" class="error" role="alert">左侧 JSON：{{ leftError }}</p>
      </div>
      <div class="tool-editor">
        <div class="editor-heading"><label for="right-json">右侧 JSON</label><div class="tool-actions">
          <ToolIconButton label="格式化右侧" :disabled="!rightParsed.ok" @click="formatSide('right')"><Braces :size="16" /></ToolIconButton>
          <ToolIconButton label="复制右侧" :disabled="!rightInput || busy" @click="copy(rightInput)"><Clipboard :size="16" /></ToolIconButton>
          <ToolIconButton label="清空右侧" :disabled="!rightInput" @click="rightInput = ''"><Trash2 :size="16" /></ToolIconButton>
        </div></div>
        <textarea id="right-json" v-model="rightInput" aria-label="右侧 JSON" :aria-invalid="!!rightError" :aria-describedby="rightError ? 'right-error' : undefined" placeholder="待比较 JSON…" spellcheck="false"></textarea>
        <p v-if="rightError" id="right-error" class="error" role="alert">右侧 JSON：{{ rightError }}</p>
      </div>
    </ToolEditorGroup>
    <p class="tool-feedback" :class="{ 'is-error': failed }" role="status">{{ message }}</p>
    <section class="diff-area" aria-label="对比结果">
      <div class="tool-toolbar"><h2>结构化变化</h2><span class="editor-meta">{{ comparison?.differences.length ?? 0 }} 项差异</span></div>
      <p v-if="comparisonError" class="error" role="alert">{{ comparisonError }}</p>
      <p v-if="stale" class="tool-state is-stale" role="status">当前输入未通过校验，以下为上次有效对比。</p>
      <div class="tool-filters">
        <div class="summary-actions" aria-label="差异分类">
          <button type="button" :aria-pressed="category === 'all'" @click="category = 'all'">全部 {{ comparison?.differences.length ?? 0 }}</button>
          <button v-for="kind in kinds" :key="kind.value" type="button" :data-kind="kind.value" :aria-pressed="category === kind.value" @click="category = kind.value">{{ kind.label }} {{ comparison?.summary[kind.value] ?? 0 }}</button>
        </div>
        <input v-model="query" type="search" aria-label="搜索差异路径" placeholder="搜索路径" />
        <div class="tool-actions">
          <ToolIconButton label="上一处差异" :disabled="!filtered.length" @click="navigate(-1)"><ArrowUp :size="16" /></ToolIconButton>
          <span class="editor-meta">{{ active < 0 ? 0 : active + 1 }} / {{ filtered.length }}</span>
          <ToolIconButton label="下一处差异" :disabled="!filtered.length" @click="navigate(1)"><ArrowDown :size="16" /></ToolIconButton>
        </div>
      </div>
      <p v-if="!comparison" class="tool-state">{{ leftError || rightError ? 'JSON 格式无效，暂无可用对比。' : '等待两份有效 JSON。' }}</p>
      <p v-else-if="!comparison.differences.length" class="tool-state" :class="{ 'is-equal': !stale }">{{ stale ? '上次对比无差异。' : '两份 JSON 完全一致。' }}</p>
      <p v-else-if="!filtered.length" class="tool-state">没有匹配的差异。</p>
      <div v-else class="tree">
        <JsonDiffTree v-for="(difference, index) in visible" :id="'diff-item-' + ((page - 1) * pageSize + index)" :key="difference.path" :difference="difference" :class="{ active: active === (page - 1) * pageSize + index }" @copy-path="copy" />
      </div>
      <nav v-if="pageCount > 1" class="tool-pagination" aria-label="差异分页">
        <ToolIconButton label="上一页" :disabled="page <= 1" @click="page--; active = -1"><ChevronLeft :size="17" /></ToolIconButton>
        <span>第 {{ page }} / {{ pageCount }} 页 · 每页 {{ pageSize }} 项</span>
        <ToolIconButton label="下一页" :disabled="page >= pageCount" @click="page++; active = -1"><ChevronRight :size="17" /></ToolIconButton>
      </nav>
    </section>
  </ToolShell>
</template>

<style scoped>
.diff-area { border-top: 1px solid var(--line); padding-top: 20px; }
h2 { font-size: 1.2rem; margin: 0; }
.summary-actions { display: flex; flex-wrap: wrap; gap: 4px; }
.summary-actions button { background: transparent; border: 1px solid transparent; border-radius: 4px; color: var(--muted); font-size: .8rem; min-height: 36px; padding: 6px 10px; }
.summary-actions button[aria-pressed="true"] { background: var(--surface-raised); border-color: var(--electric); color: var(--ink); }
.summary-actions button[data-kind="added"] { color: var(--acid); }
.summary-actions button[data-kind="removed"] { color: var(--danger); }
.summary-actions button[data-kind="modified"] { color: var(--electric); }
.tree { padding-top: 16px; }
</style>
