<script setup lang="ts">
import { siteConfig } from '../config/site'

const copyrightYear = new Date().getFullYear()
</script>

<template>
  <footer class="site-compliance">
    <span class="copyright">© {{ copyrightYear }} {{ siteConfig.name }}</span>
    <a v-if="siteConfig.compliance.visible" :href="siteConfig.compliance.href" target="_blank" rel="noopener noreferrer">
      <img src="/beian-icon.png" alt="" width="20" height="22" />
      <span>ICP备案：{{ siteConfig.compliance.text }}</span>
    </a>
  </footer>
</template>

<style scoped>
.site-compliance { align-items: center; border-top: 1px solid var(--line); color: var(--muted); display: flex; flex-wrap: wrap; font-family: var(--font-mono); font-size: .75rem; gap: 10px 24px; justify-content: center; line-height: 1.6; padding: 16px 0 0; text-align: center; }
.copyright { white-space: nowrap; }
@media (max-width: 760px) { .site-compliance { flex-direction: column; } }
a { align-items: center; color: var(--muted); display: inline-flex; gap: 6px; text-decoration: none; }
img { flex-shrink: 0; object-fit: contain; }
a:hover { color: var(--acid); }
</style>
