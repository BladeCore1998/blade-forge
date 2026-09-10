import { ref } from 'vue'

export function useToolActions() {
  const message = ref('')
  const failed = ref(false)
  const busy = ref(false)
  let revision = 0

  function reset() {
    revision += 1
    message.value = ''
    failed.value = false
    busy.value = false
  }

  async function copy(text: string) {
    reset()
    const current = revision
    busy.value = true
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(text)
      if (current === revision) message.value = '已复制到剪贴板'
    } catch {
      if (current === revision) {
        failed.value = true
        message.value = '复制失败，请选中文本后手动复制'
      }
    } finally {
      if (current === revision) busy.value = false
    }
  }

  function download(text: string, filename: string, type = 'text/plain;charset=utf-8') {
    reset()
    let url: string | undefined
    const anchor = document.createElement('a')
    try {
      url = URL.createObjectURL(new Blob([text], { type }))
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      message.value = '已发起下载'
    } catch {
      failed.value = true
      message.value = '下载失败，请复制结果保存'
    } finally {
      anchor.remove()
      if (url) {
        const objectUrl = url
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      }
    }
  }

  return { message, failed, busy, reset, copy, download }
}
