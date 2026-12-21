import { useEffect, useRef, type ReactNode } from 'react'

export default function ToolEditorGroup({ children }: { children: ReactNode }) {
  const group = useRef<HTMLElement>(null)
  useEffect(() => {
    const editors = Array.from(group.current?.querySelectorAll('textarea') ?? [])
    const heights = new Map(editors.map((editor) => [editor, editor.style.height]))
    const observer = new MutationObserver((records) => {
      const changed = records
        .map((record) => record.target as HTMLTextAreaElement)
        .filter((editor) => heights.get(editor) !== editor.style.height)
      const source = changed[changed.length - 1]
      if (!source) return
      const height = source.style.height
      for (const editor of editors) {
        heights.set(editor, height)
        if (editor.style.height !== height) editor.style.height = height
      }
    })
    for (const editor of editors) observer.observe(editor, { attributes: true, attributeFilter: ['style'] })
    return () => observer.disconnect()
  }, [])
  return (
    <section className="tool-editors" ref={group}>
      {children}
    </section>
  )
}
