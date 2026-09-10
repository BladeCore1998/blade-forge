<script setup lang="ts">
import AppHeader from './AppHeader.vue'
import SiteComplianceFooter from './SiteComplianceFooter.vue'
import '../styles/tools.css'

defineProps<{ title: string; description: string }>()
</script>

<template>
  <div class="tool-page">
    <AppHeader />
    <main class="tool-shell">
      <div class="tool-heading">
        <p class="eyebrow">EXPERIMENT UNIT</p>
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
        <span>所有处理仅在本地浏览器完成</span>
      </div>
      <div class="tool-workspace"><slot /></div>
    </main>
    <SiteComplianceFooter class="tool-compliance" />
  </div>
</template>

<style scoped>
.tool-page { display: flex; flex-direction: column; min-height: 100vh; }
.tool-shell { flex: 1; margin: 0 auto; max-width: 1440px; padding: 32px clamp(20px, 5vw, 72px) 40px; width: 100%; }
.tool-compliance { margin: 0 clamp(20px, 5vw, 72px) 30px; }
.tool-heading { border-bottom: 1px solid var(--line); margin-bottom: 24px; padding-bottom: 20px; }
.eyebrow { color: var(--acid); font-family: Consolas, monospace; font-size: 0.72rem; letter-spacing: 0.08em; margin: 0 0 12px; }
h1 { font-size: 2rem; line-height: 1.3; margin: 0; }
.tool-heading > p:not(.eyebrow) { color: var(--muted); margin: 12px 0; max-width: 680px; }
span { color: var(--electric); font-size: 0.8rem; }
</style>
