<script setup lang="ts">
import { Github } from 'lucide-vue-next'
import { siteConfig } from '../config/site'
</script>

<template>
  <header class="app-header">
    <RouterLink class="brand" to="/">{{ siteConfig.name }}</RouterLink>
    <nav aria-label="全局导航">
      <a href="/#experiments">实验单元</a>
      <a href="/#about">关于 {{ siteConfig.author }}</a>
      <a :href="siteConfig.githubUrl" aria-label="GitHub" title="GitHub" target="_blank" rel="noreferrer">
        <Github :size="18" aria-hidden="true" />
      </a>
    </nav>
  </header>
</template>

<style scoped>
.app-header { align-items: center; background: color-mix(in srgb, var(--surface) 88%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--line) 65%, transparent); display: flex; height: 64px; justify-content: space-between; padding: 0 clamp(20px, 5vw, 72px); position: sticky; top: 0; z-index: 20; backdrop-filter: blur(18px); }
.brand { color: var(--ink); font-family: Consolas, monospace; font-size: 0.94rem; font-weight: 700; letter-spacing: 0; text-decoration: none; }
nav { align-items: center; display: flex; gap: clamp(14px, 2vw, 28px); }
nav a { align-items: center; color: var(--muted); display: inline-flex; font-size: 0.86rem; min-height: 32px; text-decoration: none; }
nav a:hover { color: var(--acid); }
@media (max-width: 620px) { nav a:not(:last-child) { font-size: 0.75rem; } .app-header { padding-inline: 18px; } }
</style>
