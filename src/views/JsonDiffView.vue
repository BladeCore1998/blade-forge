<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Clipboard, Download, Trash2, Braces, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ListFilter } from 'lucide-vue-next'
import JsonDiffTree from '../components/JsonDiffTree.vue'
import ToolIconButton from '../components/ToolIconButton.vue'
import ToolWorkbench from '../components/ToolWorkbench.vue'
import ToolEditor from '../components/ToolEditor.vue'
import ToolShell from '../components/ToolShell.vue'
import { compareJsonDocuments, DiffOptionError, parseJsonDocument, summarize, type DiffKind } from '../lib/json-diff'
import { useToolActions } from '../lib/tool-actions'

const leftInput = ref('')
const rightInput = ref('')
const leftParsed = computed(() => parseJsonDocument(leftInput.value))
const rightParsed = computed(() => parseJsonDocument(rightInput.value))
const leftError = computed(() => leftInput.value.trim() && !leftParsed.value.ok ? leftParsed.value.error : '')
const rightError = computed(() => rightInput.value.trim() && !rightParsed.value.ok ? rightParsed.value.error : '')
const comparison = ref<ReturnType<typeof compareJsonDocuments> | null>(null)
const comparisonError = ref('')
const arrayKey = ref('')
const ignoreKeys = ref('')
const tolerance = ref('')
const trimStrings = ref(false)
const ignoreCase = ref(false)
const rules = computed(() => ({
  arrayKey: arrayKey.value.trim(),
  ignoreKeys: ignoreKeys.value.split(/[,，]/).map(key => key.trim()).filter(Boolean),
  tolerance: Number(tolerance.value),
  trimStrings: trimStrings.value,
  ignoreCase: ignoreCase.value,
}))
const customRules = computed(() => !!(rules.value.arrayKey || rules.value.ignoreKeys.length || rules.value.tolerance || trimStrings.value || ignoreCase.value))
function resetSettings() {
  arrayKey.value = ignoreKeys.value = tolerance.value = ''
  trimStrings.value = ignoreCase.value = false
}
const category = ref<DiffKind | 'all'>('all')
const query = ref('')
const page = ref(1)
const active = ref(-1)
const pageSize = 50
const { message, failed, busy, reset, copy, download } = useToolActions()
const currentValid = computed(() => leftParsed.value.ok && rightParsed.value.ok && !comparisonError.value)
const stale = computed(() => !!comparison.value && !currentValid.value)
const kinds = [{ value: 'added', label: '新增' }, { value: 'removed', label: '删除' }, { value: 'modified', label: '修改' }] as const
const filtered = computed(() => {
  const term = query.value.toLowerCase().trim()
  return (comparison.value?.differences ?? []).filter(item => {
    if (category.value !== 'all' && category.value !== item.kind) return false
    if (!term || (item.path || '$').toLowerCase().includes(term)) return true
    return [item.left, item.right].some(value => value !== undefined && JSON.stringify(value).toLowerCase().includes(term))
  })
})
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))

watch([leftInput, rightInput, rules], () => {
  reset()
  comparisonError.value = ''
  if (!leftInput.value.trim() && !rightInput.value.trim()) comparison.value = null
  else if (leftParsed.value.ok && rightParsed.value.ok) {
    if (!Number.isFinite(rules.value.tolerance) || rules.value.tolerance < 0) {
      comparisonError.value = '数值容差必须是非负数'
      return
    }
    try { comparison.value = compareJsonDocuments(leftParsed.value.value, rightParsed.value.value, rules.value) }
    catch (error) { comparisonError.value = error instanceof DiffOptionError ? error.message : '对比失败：JSON 嵌套过深或数据过大，请精简后重试' }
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
  leftInput.value = JSON.stringify({ name: 'Blade Forge', version: 1, legacy: true, tools: [{ id: 'codec', modes: 4 }, { id: 'diff', modes: 1 }] }, null, 2)
  rightInput.value = JSON.stringify({ name: 'Blade Forge', version: 2, local: true, tools: [{ id: 'diff', modes: 2 }, { id: 'codec', modes: 10 }] }, null, 2)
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
function exportReport(selection = false, clipboard = false) {
  if (!currentValid.value || !comparison.value) return
  const report = selection ? { differences: filtered.value, summary: summarize(filtered.value) } : comparison.value
  const text = JSON.stringify({ ...report, rules: customRules.value ? rules.value : undefined }, null, 2)
  if (clipboard) copy(text)
  else download(text, selection ? 'json-diff-filtered.json' : 'json-diff.json', 'application/json;charset=utf-8')
}
onBeforeUnmount(reset)
</script>

<template>
  <ToolShell unit="json-diff">
    <ToolWorkbench settings="对比规则" :summary="customRules ? '自定义' : '严格对比'" swap-label="交换左右" clear-label="清空全部"
      :empty="!leftInput && !rightInput" :can-swap="!!leftInput || !!rightInput" :message="message" :failed="failed"
      @clear="clearAll" @swap="swap" @example="example" @reset="resetSettings">
      <template #default="{ wrap }">
        <ToolEditor id="left-json" v-model="leftInput" label="左侧 JSON" title="基准版本" :wrap="wrap"
          :error="leftError ? '左侧 JSON：' + leftError : ''" placeholder="基准 JSON 或本地文件…">
          <ToolIconButton label="格式化左侧" :disabled="!leftParsed.ok" @click="formatSide('left')"><Braces :size="16" /></ToolIconButton>
          <ToolIconButton label="复制左侧" :disabled="!leftInput || busy" @click="copy(leftInput)"><Clipboard :size="16" /></ToolIconButton>
          <ToolIconButton label="清空左侧" :disabled="!leftInput" @click="leftInput = ''"><Trash2 :size="16" /></ToolIconButton>
        </ToolEditor>
        <ToolEditor id="right-json" v-model="rightInput" label="右侧 JSON" title="对比版本" :wrap="wrap"
          :error="rightError ? '右侧 JSON：' + rightError : ''" placeholder="对比 JSON 或本地文件…">
          <ToolIconButton label="格式化右侧" :disabled="!rightParsed.ok" @click="formatSide('right')"><Braces :size="16" /></ToolIconButton>
          <ToolIconButton label="复制右侧" :disabled="!rightInput || busy" @click="copy(rightInput)"><Clipboard :size="16" /></ToolIconButton>
          <ToolIconButton label="清空右侧" :disabled="!rightInput" @click="rightInput = ''"><Trash2 :size="16" /></ToolIconButton>
        </ToolEditor>
      </template>
      <template #export>
        <ToolIconButton label="下载差异报告" :disabled="!currentValid || !comparison" @click="exportReport()"><Download :size="18" /></ToolIconButton>
      </template>
      <template #settings>
        <label class="field">数组匹配字段<input v-model="arrayKey" type="text" placeholder="默认按位置 · 例 id" /></label>
        <label class="field">忽略字段<input v-model="ignoreKeys" type="text" placeholder="timestamp, traceId" /></label>
        <label class="field">数值容差<input v-model="tolerance" type="number" min="0" step="any" placeholder="0" /></label>
        <label class="switch-row">忽略首尾空白<input v-model="trimStrings" type="checkbox" /></label>
        <label class="switch-row">忽略大小写<input v-model="ignoreCase" type="checkbox" /></label>
      </template>
    </ToolWorkbench>
    <section class="diff-area" aria-label="对比结果">
      <div class="tool-toolbar">
        <h2><ListFilter :size="18" />差异明细 <span class="editor-meta">{{ filtered.length }} / {{ comparison?.differences.length ?? 0 }}</span></h2>
        <div class="tool-actions">
          <ToolIconButton label="复制筛选报告" :disabled="!currentValid || !filtered.length || busy" @click="exportReport(true, true)"><Clipboard :size="16" /></ToolIconButton>
          <ToolIconButton label="下载筛选报告" :disabled="!currentValid || !filtered.length" @click="exportReport(true)"><Download :size="16" /></ToolIconButton>
        </div>
      </div>
      <div v-if="comparison?.differences.length" class="distribution" aria-hidden="true">
        <i v-for="kind in kinds" :key="kind.value" :class="kind.value" :style="{ flex: comparison.summary[kind.value] }"></i>
      </div>
      <p v-if="comparisonError" class="error" role="alert">{{ comparisonError }}</p>
      <p v-if="stale" class="tool-state is-stale" role="status">当前对比无效，以下为上次有效对比。</p>
      <div class="tool-filters">
        <div class="summary-actions" aria-label="差异分类">
          <button type="button" :aria-pressed="category === 'all'" @click="category = 'all'">全部 {{ comparison?.differences.length ?? 0 }}</button>
          <button v-for="kind in kinds" :key="kind.value" type="button" :data-kind="kind.value" :aria-pressed="category === kind.value" @click="category = kind.value">{{ kind.label }} {{ comparison?.summary[kind.value] ?? 0 }}</button>
        </div>
        <input v-model="query" type="search" aria-label="搜索差异路径" placeholder="搜索路径或值" />
        <div class="tool-actions">
          <ToolIconButton label="上一处差异" :disabled="!filtered.length" @click="navigate(-1)"><ArrowUp :size="16" /></ToolIconButton>
          <span class="editor-meta">{{ active < 0 ? 0 : active + 1 }} / {{ filtered.length }}</span>
          <ToolIconButton label="下一处差异" :disabled="!filtered.length" @click="navigate(1)"><ArrowDown :size="16" /></ToolIconButton>
        </div>
      </div>
      <p v-if="!comparison && !comparisonError" class="tool-state">{{ leftError || rightError ? 'JSON 格式无效，暂无可用对比。' : '等待两份有效 JSON。' }}</p>
      <p v-else-if="comparison && !comparison.differences.length" class="tool-state" :class="{ 'is-equal': !stale }">{{ stale ? '上次对比无差异。' : customRules ? '按当前规则无差异。' : '两份 JSON 完全一致。' }}</p>
      <p v-else-if="comparison && !filtered.length" class="tool-state">没有匹配的差异。</p>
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
h2 { display: flex; align-items: center; gap: 10px; font-size: 16px; margin: 0; }
h2 svg { color: var(--accent); }
.distribution { display: flex; height: 3px; }
.distribution i { background: currentColor; }
.diff-area .tool-toolbar { margin-bottom: 10px; }
.diff-area .tool-actions { gap: 4px; }
.summary-actions { display: flex; flex-wrap: wrap; gap: 4px; }
.summary-actions button { background: transparent; border: 1px solid transparent; border-radius: 4px; color: var(--muted); font-size: .8rem; min-height: 36px; padding: 6px 10px; }
.summary-actions button[aria-pressed="true"] { background: var(--surface-raised); border-color: var(--electric); color: var(--ink); }
.summary-actions button[data-kind="added"], .added { color: var(--acid); }
.summary-actions button[data-kind="removed"], .removed { color: var(--danger); }
.summary-actions button[data-kind="modified"], .modified { color: var(--electric); }
</style>
