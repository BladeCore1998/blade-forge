<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import type { Experiment } from '../config/site'
import UnitMark from './UnitMark.vue'

defineProps<{ unit: Experiment }>()
</script>

<template>
  <RouterLink class="unit experiment-card" :class="{ visual: !('description' in unit) }" :data-unit="unit.id" :to="unit.to">
    <img :src="'/studios/' + unit.id + '.webp'" alt="" :width="'description' in unit ? 1440 : 800" height="480" />
    <div class="caption">
      <UnitMark v-if="'description' in unit" :unit="unit.id" />
      <div>
        <span class="unit-label">{{ unit.label }}</span>
        <h3>{{ unit.title }}</h3>
      </div>
      <ArrowUpRight class="arrow" :size="21" aria-hidden="true" />
    </div>
  </RouterLink>
</template>

<style scoped>
.experiment-card {
  display: block;
  overflow: hidden;
  color: var(--ink);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  text-decoration: none;
  transition: border-color .2s, background .2s;
}
.arrow { color: var(--muted); margin-left: auto; transition: transform .2s; }
.experiment-card:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); background: color-mix(in srgb, var(--accent) 3%, var(--panel)); }
.experiment-card:hover .arrow { color: var(--accent); transform: translate(3px, -3px); }
img { display: block; width: 100%; height: auto; object-fit: cover; transition: transform .5s; }
.caption { display: flex; align-items: center; gap: 15px; position: relative; padding: 17px 22px 20px; background: inherit; border-top: 1px solid var(--line); }
.unit-mark { width: 48px; height: 48px; }
.unit-mark :deep(svg) { width: 28px; height: 28px; }
@media (prefers-reduced-motion: no-preference) {
  .experiment-card:is(:hover, :focus-visible) img { transform: scale(1.05); }
}
h3 { margin: 7px 0 0; font-size: 21px; }
@media (max-width: 1140px) {
  .caption { padding: 12px 14px 15px; gap: 8px; }
  h3 { font-size: 18px; }
  .arrow { width: 17px; }
  .unit-label { font-size: 10px; }
  .unit-mark { width: 35px; height: 35px; }
}
@media (max-width: 680px) {
  .experiment-card:not(.visual) img { aspect-ratio: 2.1; }
}
</style>
