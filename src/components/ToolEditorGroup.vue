<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const group = ref<HTMLElement | null>(null)
let observer: MutationObserver | undefined

onMounted(() => {
  const editors = Array.from(group.value?.querySelectorAll('textarea') ?? [])
  const heights = new Map(editors.map(editor => [editor, editor.style.height]))
  observer = new MutationObserver(records => {
    const changed = records.map(record => record.target as HTMLTextAreaElement)
      .filter(editor => heights.get(editor) !== editor.style.height)
    const source = changed[changed.length - 1]
    if (!source) return
    const height = source.style.height
    for (const editor of editors) {
      heights.set(editor, height)
      if (editor.style.height !== height) editor.style.height = height
    }
  })
  for (const editor of editors) observer.observe(editor, { attributes: true, attributeFilter: ['style'] })
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section ref="group" class="tool-editors"><slot /></section>
</template>
