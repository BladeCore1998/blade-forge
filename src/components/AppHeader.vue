<script setup lang="ts">
import { ref } from 'vue'
import { ArrowUpRight, Github, Menu, X } from 'lucide-vue-next'
import ForgeMark from './ForgeMark.vue'
import { siteConfig } from '../config/site'

const open = ref(false)
function closeOutside(event: FocusEvent) {
  if (event.currentTarget instanceof HTMLElement && !event.currentTarget.contains(event.relatedTarget as Node | null)) open.value = false
}
</script>

<template>
  <header class="app-header" @keydown.esc="open = false" @focusout="closeOutside">
    <div class="frame bar">
      <RouterLink class="brand" to="/" @click="open = false"><ForgeMark />{{ siteConfig.name }}</RouterLink>
      <button aria-label="导航菜单" aria-controls="sections" :aria-expanded="open" @click="open = !open">
        <X v-if="open" :size="21" /><Menu v-else :size="21" />
      </button>
      <nav id="sections" :class="{ open }" aria-label="全局导航" @click="open = false">
        <a href="/#experiments">实验单元</a>
        <a href="/#about" aria-label="关于 Blade Core">关于作者</a>
      </nav>
      <a class="github" :href="siteConfig.githubUrl" target="_blank" rel="noreferrer" aria-label="GitHub">
        <Github :size="18" /><span>GitHub</span><ArrowUpRight :size="14" />
      </a>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--surface) 94%, transparent);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--line);
}
.bar, nav, a { display: flex; align-items: center; }
.bar { gap: 34px; height: var(--header-height); }
a { color: var(--ink); min-height: 42px; text-decoration: none; font-size: 14px; }
nav { gap: 32px; }
.brand { margin-right: auto; gap: 10px; font-size: 21px; font-weight: 700; }
.github { gap: 9px; }
.github::before { content: ""; height: 18px; width: 1px; background: var(--line); margin-right: 23px; }
button { display: none; color: inherit; background: none; border: 0; padding: 0; }
:is(button,a):hover { color: var(--acid); }
@media (max-width: 720px) {
  .bar { gap: 18px; }
  .brand { font-size: 18px; gap: 6px; }
  .brand svg { width: 29px; }
  .github::before, .github span, .github svg:last-child, nav { display: none; }
  button { display: grid; place-items: center; min-height: 42px; width: 32px; order: 1; }
  nav.open { display: flex; background: var(--panel); position: absolute; inset: 100% 0 auto; padding: 10px 5%; justify-content: space-between; border-block: 1px solid var(--line); }
}
</style>
