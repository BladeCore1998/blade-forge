<script setup lang="ts">
import type { Studio } from '../config/site'
import ToolShell from '../components/ToolShell.vue'
import StudioCanvas from '../components/StudioCanvas.vue'

defineProps<{ unit: Studio }>()
</script>

<template>
  <ToolShell :key="unit.id" :unit="unit.id">
    <StudioCanvas :unit="unit" />
  </ToolShell>
</template>
