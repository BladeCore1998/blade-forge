import { useEffect, useMemo, useRef, useState, type ReactNode, type DragEvent } from 'react'
import { FolderOpen } from 'lucide-react'
import ToolIconButton from './ToolIconButton'

type Props = {
  id: string
  label: string
  title: string
  value: string
  placeholder: string
  onChange?: (text: string) => void
  error?: string
  wrap: boolean
  children: ReactNode
}

export default function ToolEditor({ id, label, title, value, placeholder, onChange, error, wrap, children }: Props) {
  const picker = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState('')
  const revision = useRef(0)
  const stats = useMemo(() => {
    let chars = 0
    let lines = value ? 1 : 0
    for (const c of value) {
      chars++
      if (c === '\n') lines++
    }
    const bytes = new TextEncoder().encode(value).length
    return [lines.toLocaleString() + ' 行', chars.toLocaleString() + ' 字符', bytes.toLocaleString() + ' B'].join(
      '  ·  ',
    )
  }, [value])

  useEffect(() => {
    setFileError('')
    return () => {
      revision.current++
    }
  }, [value])

  async function readFile(files?: FileList | null) {
    if (!files?.length || !onChange) return
    const current = ++revision.current
    setFileError('')
    if (files.length !== 1) {
      setFileError('每个编辑区一次只能导入一个文件')
      return
    }
    try {
      const data = await files[0]!.arrayBuffer()
      if (revision.current !== current) return
      const content = new TextDecoder('utf-8', { fatal: true }).decode(data)
      if (content.includes('\0')) throw new Error()
      onChange(content.replace(/\r\n?/g, '\n'))
    } catch {
      if (revision.current === current) setFileError('读取失败，请选择 UTF-8 文本文件')
    }
  }

  function dragOver(event: DragEvent) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragging(!!onChange)
  }
  function drop(event: DragEvent) {
    setDragging(false)
    if (!event.dataTransfer.files.length) return
    event.preventDefault()
    void readFile(event.dataTransfer.files)
  }
  return (
    <div
      className={dragging ? 'tool-editor dragging' : 'tool-editor'}
      onDragOver={dragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <div className="editor-heading">
        <label htmlFor={id}>{title}</label>
        <div className="tool-actions">
          {onChange && (
            <>
              <input
                ref={picker}
                type="file"
                hidden
                onChange={(e) => {
                  void readFile(e.target.files)
                  e.target.value = ''
                }}
              />
              <ToolIconButton label={'导入' + title + '文件'} onClick={() => picker.current?.click()}>
                <FolderOpen size={16} />
              </ToolIconButton>
            </>
          )}
          {children}
        </div>
      </div>
      <textarea
        id={id}
        aria-label={label}
        value={value}
        readOnly={!onChange}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : undefined}
        wrap={wrap ? 'soft' : 'off'}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onChange={(e) => onChange?.(e.target.value)}
      />
      {fileError && (
        <p className="error" role="alert">
          {fileError}
        </p>
      )}
      {error && (
        <p id={id + '-error'} className="error" role="alert">
          {error}
        </p>
      )}
      <div className="editor-foot editor-meta">{stats}</div>
    </div>
  )
}
