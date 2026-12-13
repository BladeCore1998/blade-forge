<script setup lang="ts">
import type { Experiment } from '../config/site'

defineProps<{ unit: Experiment['id'] }>()
</script>

<template>
  <span class="unit-mark">
    <svg viewBox="0 0 48 48" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.6" aria-hidden="true">
      <path v-if="unit === 'codec'" d="M5 18 15 8h15m-7-5 8 5-8 8M43 30 33 40H18m7 5-8-5 8-8M30 18l6 6-6 6m-12 0-6-6 6-6" />
      <path v-else-if="unit === 'json-diff'" d="M14 6h-3c-3 0-3 3-3 5v8l-5 5 5 5v8c0 3 1 5 4 5h2M34 6h3c3 0 3 3 3 5v8l5 5-5 5v8c0 3-1 5-4 5h-2M19 16h10m-10 16h10m-5-5v10" />
      <g v-else-if="unit === 'galaxy'">
        <ellipse cx="24" cy="24" rx="23" ry="9" transform="rotate(-32 24 24)" />
        <path d="M10 22a14 14 0 0 1 24-8m4 12a14 14 0 0 1-24 8" />
        <circle cx="24" cy="24" r="3" fill="currentColor" />
      </g>
      <path v-else-if="unit === 'aurora'" d="M4 31Q12 31 16 15T24 17T32 23T44 9M4 39Q13 39 17 25T25 27T33 33T44 19" />
      <g v-else>
        <path v-for="i in 6" :key="i" :transform="'rotate(' + i*60 + ' 24 24)'" d="M24 24 17 12 24 3 31 12Z" />
      </g>
    </svg>
  </span>
</template>

<style scoped>
.unit-mark {
  color: var(--accent);
  background: color-mix(in srgb, currentColor 6%, var(--panel));
  border: 1px solid color-mix(in srgb, currentColor 15%, var(--panel));
  border-radius: 6px;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  flex: none;
}
svg { width: 36px; height: 36px; }
@media (max-width: 980px) {
  .unit-mark { height: 42px; width: 42px; background: none; border: none; }
  svg { height: 32px; width: 32px; }
}
</style>
