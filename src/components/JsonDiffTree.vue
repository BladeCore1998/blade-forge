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
const labels = { added: '新增', removed: '删除', modified: '修改' } as const
</script>

<template>
  <article class="diff-node" :class="difference.kind" tabindex="-1">
    <header><code>{{ difference.path || '$' }}</code><div class="tool-actions">
      <span>{{ labels[difference.kind] }}</span>
      <ToolIconButton label="复制路径" @click="$emit('copy-path', difference.path || '$')"><Clipboard :size="15" /></ToolIconButton>
      <ToolIconButton v-if="long" :label="expanded ? '收起值' : '展开完整值'" :aria-expanded="expanded" @click="expanded = !expanded"><ChevronUp v-if="expanded" :size="15" /><ChevronDown v-else :size="15" /></ToolIconButton>
    </div></header>
    <div class="values"><div><span class="value-label">左侧 · 基准</span><pre>{{ preview(left) }}</pre></div><div><span class="value-label">右侧 · 对比</span><pre>{{ preview(right) }}</pre></div></div>
  </article>
</template>

<style scoped>
.diff-node { border: 1px solid var(--line); border-radius: 6px; margin-bottom: 12px; overflow: hidden; scroll-margin-top: 84px; }
.diff-node.active, .diff-node:focus { outline: 2px solid var(--electric); outline-offset: 2px; }
header { align-items: center; background: var(--surface-raised); display: flex; gap: 12px; justify-content: space-between; padding: 8px 12px; }
code { color: var(--electric); font-size: .8rem; min-width: 0; overflow-wrap: anywhere; }
span { color: var(--ink); font-size: .76rem; }
.added header { border-left: 3px solid var(--acid); }
.removed header { border-left: 3px solid var(--danger); }
.modified header { border-left: 3px solid var(--electric); }
.values { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.values > div { min-width: 0; padding: 10px 12px; }
.values > div + div { border-left: 1px solid var(--line); }
.value-label { color: var(--muted); font-size: .7rem; }
pre { color: var(--ink); font-family: var(--font-mono); font-size: .8rem; line-height: 1.65; margin: 8px 0 0; max-height: 400px; min-height: 28px; overflow: auto; overflow-wrap: anywhere; white-space: pre-wrap; }
@media (max-width: 720px) { .values { grid-template-columns: 1fr; } .values > div + div { border-left: 0; border-top: 1px solid var(--line); } }
</style>
