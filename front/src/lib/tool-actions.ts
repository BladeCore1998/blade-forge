import { useRef, useState } from 'react'

export function useToolActions() {
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const revision = useRef(0)
  function reset() {
    revision.current += 1
    setMessage('')
    setFailed(false)
    setBusy(false)
  }

  async function copy(text: string) {
    reset()
    const current = revision.current
    setBusy(true)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(text)
      if (current === revision.current) setMessage('已复制到剪贴板')
    } catch {
      if (current === revision.current) {
        setFailed(true)
        setMessage('复制失败，请选中文本后手动复制')
      }
    } finally {
      if (current === revision.current) setBusy(false)
    }
  }

  function download(text: string | Blob, filename: string, type = 'text/plain;charset=utf-8') {
    reset()
    let url: string | undefined
    const anchor = document.createElement('a')
    try {
      url = URL.createObjectURL(typeof text === 'string' ? new Blob([text], { type }) : text)
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      setMessage('已发起下载')
    } catch {
      setFailed(true)
      setMessage('下载失败，请复制结果保存')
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
