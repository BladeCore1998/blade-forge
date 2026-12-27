import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { Scene } from '../lib/studios/elaina'
import { readPhoto } from '../lib/studios/elaina/photo'

export function useElainaPhoto(select: (scene: Scene) => void) {
  const [photo, setPhoto] = useState<Scene>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const revision = useRef(0)

  useEffect(() => () => { revision.current++ }, [])

  function cancel() {
    revision.current++
    setError('')
    setLoading(false)
  }

  function clear() {
    cancel()
    setPhoto(undefined)
  }

  async function load(file: File) {
    const id = ++revision.current
    setError('')
    setLoading(true)
    try {
      const scene = await readPhoto(file)
      if (id !== revision.current) return
      setPhoto(scene)
      select(scene)
    } catch {
      if (id === revision.current) setError('无法读取照片，请选用 25 MB 以内的 JPG、PNG 或 WebP 图片。')
    } finally {
      if (id === revision.current) setLoading(false)
    }
  }

  const drop = {
    onDragOver(event: DragEvent) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
      setDragging(true)
    },
    onDragLeave(event: DragEvent) {
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false)
    },
    onDrop(event: DragEvent) {
      event.preventDefault()
      setDragging(false)
      const file = event.dataTransfer.files[0]
      if (file) void load(file)
    },
  }
  return { scene: photo, error, loading, dragging, load, cancel, clear, drop }
}
