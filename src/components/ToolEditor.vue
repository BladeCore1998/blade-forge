<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { FolderOpen } from 'lucide-vue-next'
import ToolIconButton from './ToolIconButton.vue'

const props = defineProps<{
  id: string
  label: string
  title: string
  modelValue: string
  placeholder: string
  readonly?: boolean
  error?: string
  wrap: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const picker = ref<HTMLInputElement>()
const dragging = ref(false)
const fileError = ref('')
let revision = 0
const stats = computed(() => {
  let chars = 0
  let lines = props.modelValue ? 1 : 0
  for (const c of props.modelValue) {
    chars++
    if (c === '\n') lines++
  }
  const bytes = new TextEncoder().encode(props.modelValue).length
  return [lines.toLocaleString() + ' 行', chars.toLocaleString() + ' 字符', bytes.toLocaleString() + ' B'].join('  ·  ')
})

watch(() => props.modelValue, () => {
  revision++
  fileError.value = ''
})
onBeforeUnmount(() => { revision++ })

async function readFile(files?: FileList | null) {
  if (!files?.length || props.readonly) return
  const current = ++revision
  fileError.value = ''
  if (files.length !== 1) {
    fileError.value = '每个编辑区一次只能导入一个文件'
    return
  }
  try {
    const data = await files[0]!.arrayBuffer()
    if (revision !== current) return
    const content = new TextDecoder('utf-8', { fatal: true }).decode(data)
    if (content.includes('\0')) throw new Error()
    emit('update:modelValue', content.replace(/\r\n?/g, '\n'))
  } catch {
    if (revision === current) fileError.value = '读取失败，请选择 UTF-8 文本文件'
  }
}

function pickFile(event: Event) {
  const input = event.target as HTMLInputElement
  readFile(input.files)
  input.value = ''
}

function dragOver(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  dragging.value = !props.readonly
}
function drop(event: DragEvent) {
  dragging.value = false
  if (!event.dataTransfer?.files.length) return
  event.preventDefault()
  readFile(event.dataTransfer.files)
}
</script>

<template>
  <div class="tool-editor" :class="{ dragging }" @dragover="dragOver" @dragleave="dragging = false" @drop="drop">
    <div class="editor-heading">
      <label :for="id">{{ title }}</label>
      <div class="tool-actions">
        <template v-if="!readonly">
          <input ref="picker" type="file" hidden @change="pickFile" />
          <ToolIconButton :label="'导入' + title + '文件'" @click="picker?.click()"><FolderOpen :size="16" /></ToolIconButton>
        </template>
        <slot />
      </div>
    </div>
    <textarea
      :id="id" :aria-label="label" :value="modelValue" :readonly="readonly" :placeholder="placeholder"
      :aria-invalid="!!error" :aria-describedby="error ? id + '-error' : undefined" :wrap="wrap ? 'soft' : 'off'"
      autocomplete="off" autocapitalize="off" spellcheck="false"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    ></textarea>
    <p v-if="fileError" class="error" role="alert">{{ fileError }}</p>
    <p v-if="error" :id="id + '-error'" class="error" role="alert">{{ error }}</p>
    <div class="editor-foot editor-meta">{{ stats }}</div>
  </div>
</template>
