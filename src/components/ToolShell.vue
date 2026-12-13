<script setup lang="ts">
import { ArrowLeft, ArrowUpRight, ShieldCheck } from 'lucide-vue-next'
import { siteConfig, studios, type Experiment } from '../config/site'
import AppHeader from './AppHeader.vue'
import UnitMark from './UnitMark.vue'
import SiteComplianceFooter from './SiteComplianceFooter.vue'
import '../styles/tools.css'

const { unit } = defineProps<{ unit: Experiment['id'] }>()
const current = siteConfig.units.find(item => item.id === unit)!
const index = studios.findIndex(item => item.id === unit)
const other = index >= 0 ? studios[(index + 1) % studios.length]! : siteConfig.units[unit === 'codec' ? 1 : 0]
</script>

<template>
  <div class="tool-page">
    <AppHeader />
    <main class="frame tool-shell unit" :data-unit="current.id">
      <nav aria-label="实验单元导航">
        <a href="/#experiments"><ArrowLeft :size="16" />返回实验单元</a>
        <RouterLink :to="other.to">{{ other.title }}<ArrowUpRight :size="16" /></RouterLink>
      </nav>
      <div class="tool-heading">
        <UnitMark :unit="current.id" />
        <div>
          <span class="unit-label">{{ current.label }}</span>
          <h1>{{ current.title }}</h1>
        </div>
        <span class="local"><ShieldCheck :size="16" />仅在浏览器本地处理</span>
      </div>
      <div class="tool-workspace"><slot /></div>
    </main>
    <SiteComplianceFooter class="frame tool-compliance" />
  </div>
</template>

<style scoped>
.tool-page { min-height: 100svh; display: flex; flex-direction: column; }
.tool-shell { flex: 1; padding-block: 21px 40px; }
.tool-compliance { margin-bottom: 28px; }
nav, a, .local, .tool-heading { display: flex; align-items: center; }
nav { justify-content: space-between; }
a, .local { text-decoration: none; gap: 8px; font-size: 14px; color: var(--muted); }
a:hover, .local svg { color: var(--accent); }
.tool-heading { gap: 20px; border-bottom: 1px solid var(--line); padding-block: 18px; margin-bottom: 18px; }
.local { margin-left: auto; font-size: 13px; }
h1 { font-size: 29px; line-height: 1.3; margin: 4px 0 0; }
@media (max-width: 720px) {
  .tool-shell { padding-block: 22px; }
  a, .local { font-size: 12px; gap: 5px; }
  .tool-heading { flex-wrap: wrap; gap: 13px; }
  .local { width: 100%; }
  h1 { font-size: 23px; }
}
</style>
