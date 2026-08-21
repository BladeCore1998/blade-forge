<script setup lang="ts">
import { siteConfig } from '../config/site'
</script>

<template>
  <footer v-if="siteConfig.compliance.visible" class="site-compliance">
    <a :href="siteConfig.compliance.href">{{ siteConfig.compliance.text }}</a>
  </footer>
</template>

<style scoped>
.site-compliance { align-items: center; border-top: 1px solid var(--line); display: flex; font-family: var(--font-mono); font-size: .72rem; justify-content: center; padding: 18px 0 0; text-align: center; }
a { color: var(--muted); text-decoration: none; }
a:hover { color: var(--acid); }
</style>
