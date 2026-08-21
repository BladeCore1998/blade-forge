<script setup lang="ts">
import { CircleUserRound, Github } from 'lucide-vue-next'
import ForgeMark from './ForgeMark.vue'
import { siteConfig } from '../config/site'
</script>

<template>
  <header class="app-header">
    <RouterLink class="brand" to="/"><ForgeMark /><span>{{ siteConfig.name }}</span></RouterLink>
    <nav aria-label="全局导航">
      <a href="/#about" aria-label="关于 Blade Core" title="关于 Blade Core"><CircleUserRound :size="18" aria-hidden="true" /></a>
      <a :href="siteConfig.githubUrl" aria-label="GitHub" title="GitHub" target="_blank" rel="noreferrer">
        <Github :size="18" aria-hidden="true" />
      </a>
    </nav>
  </header>
</template>

<style scoped>
.app-header { align-items: center; background: color-mix(in srgb, var(--surface) 88%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--line) 65%, transparent); display: flex; height: 64px; justify-content: space-between; padding: 0 clamp(20px, 5vw, 72px); position: sticky; top: 0; z-index: 20; backdrop-filter: blur(18px); }
.brand { align-items: center; color: var(--ink); display: inline-flex; font-family: var(--font-mono); font-size: 0.96rem; font-weight: 700; gap: 10px; letter-spacing: 0; text-decoration: none; }
nav { align-items: center; display: flex; gap: 10px; }
nav a { align-items: center; color: var(--muted); display: inline-flex; font-size: 0.86rem; height: 34px; justify-content: center; text-decoration: none; width: 34px; }
nav a:hover { color: var(--acid); }
@media (max-width: 620px) { .app-header { padding-inline: 18px; } }
</style>
