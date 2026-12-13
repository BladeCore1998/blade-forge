<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Clipboard, ChevronDown, ChevronUp } from 'lucide-vue-next'
import ToolIconButton from './ToolIconButton.vue'
import type { JsonDiff } from '../lib/json-diff'

const props = defineProps<{ difference: JsonDiff }>()
defineEmits<{ 'copy-path': [path: string] }>()
const expanded = ref(false)
const left = computed(() => display(props.difference.left))
const right = computed(() => display(props.difference.right))
const long = computed(() => left.value.length > 1600 || right.value.length > 1600)
watch(() => props.difference, () => { expanded.value = false })
function display(value: unknown): string { return value === undefined ? '不存在' : JSON.stringify(value, null, 2) }
function preview(value: string) { return !expanded.value && value.length > 1600 ? value.slice(0, 1600) + '\n…' : value }
const change = computed(() => {
  const a = left.value
  const b = right.value
  if (long.value || props.difference.kind !== 'modified' || typeof props.difference.left !== 'string' || typeof props.difference.right !== 'string') return null
  const before = Array.from(a)
  const after = Array.from(b)
  const end = Math.min(before.length, after.length)
  let start = 0
  let tail = 0
  while (start < end && before[start] === after[start]) start++
  while (tail < end - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++
  return [before, after].map(chars => ({
    prefix: chars.slice(0, start).join(''),
    edit: chars.slice(start, chars.length - tail).join(''),
    suffix: chars.slice(chars.length - tail).join(''),
  }))
})
const labels = { added: '新增', removed: '删除', modified: '修改' } as const
</script>

<template>
  <article class="diff-node" :class="difference.kind" tabindex="-1">
    <header>
      <span class="kind">{{ labels[difference.kind] }}</span>
      <code>{{ difference.path || '$' }}</code>
      <div class="tool-actions">
        <ToolIconButton label="复制路径" @click="$emit('copy-path', difference.path || '$')"><Clipboard :size="15" /></ToolIconButton>
        <ToolIconButton v-if="long" :label="expanded ? '收起值' : '展开完整值'" :aria-expanded="expanded" @click="expanded = !expanded">
          <ChevronUp v-if="expanded" :size="15" /><ChevronDown v-else :size="15" />
        </ToolIconButton>
      </div>
    </header>
    <div v-for="(value, index) in [left, right]" :key="index" class="value" :class="{ missing: (index ? difference.right : difference.left) === undefined }">
      <span>{{ index ? '对比' : '基准' }}</span>
      <pre v-if="change">{{ change[index]!.prefix }}<mark>{{ change[index]!.edit }}</mark>{{ change[index]!.suffix }}</pre>
      <pre v-else>{{ preview(value) }}</pre>
    </div>
  </article>
</template>

<style scoped>
.diff-node { display: grid; grid-template-columns: minmax(0,1.1fr) repeat(2,minmax(0,1fr)); border-bottom: 1px solid var(--line); scroll-margin-top: 84px; }
.diff-node.active, .diff-node:focus { outline: 1px solid var(--electric); outline-offset: 0; }
.diff-node:hover, .diff-node.active { background: var(--panel); }
header, .value { display: flex; align-items: center; gap: 12px; padding: 9px 12px; }
header { padding-left: 0; }
code { color: var(--ink); font: 13px var(--font-mono); min-width: 0; overflow-wrap: anywhere; }
.tool-actions { margin-left: auto; }
button { width: 30px; height: 30px; }
span { color: var(--muted); font-size: 12px; flex: none; }
.kind { color: var(--accent); }
.added .kind { color: var(--acid); }
.removed .kind { color: var(--danger); }
.value { border-left: 1px solid var(--line); }
.value:nth-child(2) { --tint: var(--danger); }
.value:nth-child(3) { --tint: var(--acid); }
pre { color: var(--ink); font: 13px/1.65 var(--font-mono); margin: 0; max-height: 400px; overflow: auto; overflow-wrap: anywhere; white-space: pre-wrap; }
.missing pre { color: var(--muted); }
mark { color: var(--tint); background: color-mix(in srgb, var(--tint) 13%, transparent); }
@media (max-width: 760px) {
  .diff-node { grid-template-columns: repeat(2, minmax(0,1fr)); }
  header { grid-column: 1/-1; padding: 6px 0 3px; }
  .value { display: block; padding: 4px 8px 12px; }
  .value:nth-child(2) { border: 0; padding-left: 0; }
  pre { margin-top: 4px; }
}
</style>
