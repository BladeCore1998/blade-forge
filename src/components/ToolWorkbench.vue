<script setup lang="ts">
import { ref } from 'vue'
import { ArrowLeftRight, ChevronDown, FileText, Maximize2, Minimize2, RotateCcw, SlidersHorizontal, Trash2, WrapText } from 'lucide-vue-next'
import ToolIconButton from './ToolIconButton.vue'
import ToolEditorGroup from './ToolEditorGroup.vue'

defineProps<{
  settings: string
  summary: string
  swapLabel: string
  clearLabel: string
  empty: boolean
  canSwap: boolean
  message: string
  failed: boolean
}>()
defineEmits<{ example: []; clear: []; swap: []; reset: [] }>()
const expanded = ref(false)
const showSettings = ref(false)
const wrap = ref(true)
</script>

<template>
  <div class="workbench" :class="{ expanded }" @keydown.esc="expanded = false">
    <section class="bench-screen">
      <ToolEditorGroup><slot :wrap="wrap" /></ToolEditorGroup>
      <div class="bench-bar">
        <button class="sample" aria-label="填入示例" title="填入示例" :disabled="!empty" @click="$emit('example')">
          <FileText :size="16" />示例
        </button>
        <ToolIconButton :label="swapLabel" :disabled="!canSwap" @click="$emit('swap')"><ArrowLeftRight :size="17" /></ToolIconButton>
        <ToolIconButton label="自动换行" :aria-pressed="wrap" @click="wrap = !wrap"><WrapText :size="17" /></ToolIconButton>
        <ToolIconButton :label="clearLabel" :disabled="empty" @click="$emit('clear')"><Trash2 :size="17" /></ToolIconButton>
        <ToolIconButton class="wide-toggle" :label="expanded ? '还原工作区' : '展开工作区'" @click="expanded = !expanded">
          <Minimize2 v-if="expanded" :size="17" /><Maximize2 v-else :size="17" />
        </ToolIconButton>
        <div class="tool-actions bench-export"><slot name="export" /></div>
      </div>
      <p class="tool-feedback" :class="{ 'is-error': failed }" role="status">{{ message }}</p>
    </section>
    <aside class="bench-settings" :class="{ open: showSettings }" :aria-label="settings">
      <div class="settings-title">
        <SlidersHorizontal :size="18" /><span>{{ settings }}</span>
        <button class="settings-toggle" :aria-expanded="showSettings" :aria-label="settings" @click="showSettings = !showSettings">
          {{ settings }}<small>{{ summary }}</small><ChevronDown :size="16" />
        </button>
        <ToolIconButton :label="'重置' + settings" @click="$emit('reset')"><RotateCcw :size="17" /></ToolIconButton>
      </div>
      <div class="settings-fields"><slot name="settings" /></div>
    </aside>
  </div>
</template>
