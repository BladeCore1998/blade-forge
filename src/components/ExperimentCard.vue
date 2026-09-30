<script setup lang="ts">
import { ArrowUpRight, Cpu } from 'lucide-vue-next'

defineProps<{ title: string; description: string; to: string }>()
</script>

<template>
  <RouterLink class="experiment-card" :to="to">
    <div class="card-top"><Cpu :size="22" /></div>
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
    <ArrowUpRight :size="20" class="arrow" aria-hidden="true" />
  </RouterLink>
</template>

<style scoped>
.experiment-card { background: #101715; border: 1px solid var(--line); color: var(--ink); display: block; min-height: 244px; overflow: hidden; padding: 26px; position: relative; text-decoration: none; transition: background 180ms ease, border-color 180ms ease, transform 180ms ease; }
.experiment-card::after { background: var(--acid); content: ''; height: 2px; left: 0; position: absolute; top: 0; transform: scaleX(0); transform-origin: left; transition: transform 180ms ease; width: 100%; }
.experiment-card:hover { background: #17201c; border-color: color-mix(in srgb, var(--electric) 70%, var(--line)); transform: translateY(-4px); }
.experiment-card:hover::after { transform: scaleX(1); }
.experiment-card:focus-visible { outline: 2px solid var(--electric); outline-offset: 4px; }
.card-top { align-items: center; color: var(--electric); display: flex; }
h3 { font-size: 1.35rem; margin: 56px 0 10px; }
p { color: var(--muted); line-height: 1.7; margin: 0; max-width: 28ch; }
.arrow { bottom: 22px; position: absolute; right: 22px; }
</style>
