<script setup lang="ts">
import type { JsonDiff } from '../lib/json-diff'

defineProps<{ difference: JsonDiff }>()

function display(value: unknown): string {
  return value === undefined ? '—' : JSON.stringify(value, null, 2)
}

const labels = { added: '新增', removed: '删除', modified: '修改' } as const
</script>

<template>
  <article :id="`diff-${difference.path || 'root'}`" class="diff-node" :class="difference.kind">
    <header><code>{{ difference.path || '$' }}</code><span>{{ labels[difference.kind] }}</span></header>
    <div class="values"><pre>{{ display(difference.left) }}</pre><pre>{{ display(difference.right) }}</pre></div>
  </article>
</template>

<style scoped>
.diff-node { border: 1px solid var(--line); margin-bottom: 10px; scroll-margin-top: 84px; }
header { align-items: center; background: #111612; display: flex; justify-content: space-between; padding: 9px 12px; }
code { color: var(--electric); font-size: .78rem; }
span { color: var(--ink); font-size: .76rem; }
.added header { border-left: 3px solid var(--acid); }
.removed header { border-left: 3px solid var(--danger); }
.modified header { border-left: 3px solid var(--electric); }
.values { display: grid; grid-template-columns: 1fr 1fr; }
pre { color: var(--muted); font-family: Consolas, monospace; font-size: .75rem; line-height: 1.55; margin: 0; min-height: 46px; overflow: auto; padding: 10px; white-space: pre-wrap; word-break: break-word; }
pre + pre { border-left: 1px solid var(--line); color: var(--ink); }
@media (max-width: 720px) { .values { grid-template-columns: 1fr; } pre + pre { border-left: 0; border-top: 1px solid var(--line); } }
</style>
