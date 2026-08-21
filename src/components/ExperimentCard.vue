<script setup lang="ts">
import { ArrowUpRight, Cpu } from 'lucide-vue-next'

defineProps<{ title: string; description: string; to: string; status: string }>()
</script>

<template>
  <RouterLink class="experiment-card" :to="to">
    <div class="card-top"><Cpu :size="22" /><span>{{ status }}</span></div>
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
    <ArrowUpRight :size="20" class="arrow" aria-hidden="true" />
  </RouterLink>
</template>

<style scoped>
.experiment-card { background: var(--surface-raised); border: 1px solid var(--line); color: var(--ink); display: block; min-height: 230px; padding: 24px; position: relative; text-decoration: none; transition: border-color 180ms ease, transform 180ms ease; }
.experiment-card:hover { border-color: var(--acid); transform: translateY(-4px); }
.card-top { align-items: center; color: var(--electric); display: flex; justify-content: space-between; }
.card-top span { border: 1px solid color-mix(in srgb, var(--acid) 55%, transparent); color: var(--acid); font-family: Consolas, monospace; font-size: 0.7rem; padding: 5px 7px; }
h3 { font-size: 1.25rem; margin: 42px 0 8px; }
p { color: var(--muted); line-height: 1.7; margin: 0; max-width: 28ch; }
.arrow { bottom: 22px; position: absolute; right: 22px; }
</style>
