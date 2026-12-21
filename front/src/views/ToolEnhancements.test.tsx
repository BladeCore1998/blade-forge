import { render, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import JsonDiffTree from '../components/JsonDiffTree'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CodecView from './CodecView'
import JsonDiffView from './JsonDiffView'
import { compareJsonDocuments } from '../lib/json-diff'
import { convertCodec } from '../lib/codec'

afterEach(() => vi.unstubAllGlobals())

cleanAfter(cleanup)

describe('tool enhancements', () => {
  it('reports successful copying and formats or swaps JSON without losing values', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { container } = render(<JsonDiffView />)
    fireEvent.change(container.querySelector('[aria-label="左侧 JSON"]')!, { target: { value: '{"a":1}' } })
    fireEvent.change(container.querySelector('[aria-label="右侧 JSON"]')!, { target: { value: '{"a":2}' } })
    fireEvent.click(container.querySelector('[aria-label="格式化左侧"]')!)
    expect((container.querySelector('[aria-label="左侧 JSON"]') as HTMLTextAreaElement).value).toBe(
      JSON.stringify({ a: 1 }, null, 2),
    )
    fireEvent.click(container.querySelector('[aria-label="复制左侧"]')!)
    await screen.findByText('已复制到剪贴板')
    expect(writeText).toHaveBeenCalledWith(JSON.stringify({ a: 1 }, null, 2))
    expect(container.textContent).toContain('已复制到剪贴板')
    fireEvent.click(container.querySelector('[aria-label="交换左右"]')!)
    expect((container.querySelector('[aria-label="左侧 JSON"]') as HTMLTextAreaElement).value).toBe('{"a":2}')
  })

  it('expands long difference values and emits the exact path', async () => {
    const onCopy = vi.fn()
    const { container } = render(
      <JsonDiffTree
        difference={{ path: '["a.b"]', kind: 'added', right: 'x'.repeat(2000) }}
        index={0}
        active={false}
        onCopy={onCopy}
      />,
    )
    expect(container.textContent).not.toContain('x'.repeat(2000))
    fireEvent.click(container.querySelector('[aria-label="展开完整值"]')!)
    expect(container.textContent).toContain('x'.repeat(2000))
    fireEvent.click(container.querySelector('[aria-label="复制路径"]')!)
    expect(onCopy).toHaveBeenCalledWith('["a.b"]')
  })
  it('reverses the conversion when swapping and disables stale actions', async () => {
    const { container } = render(<CodecView />)
    fireEvent.change(container.querySelector('[aria-label="输入内容"]')!, { target: { value: '你好' } })
    fireEvent.click(container.querySelector('[aria-label="交换输入与结果"]')!)
    expect((container.querySelector('[aria-label="转换结果"]') as HTMLTextAreaElement).value).toBe('你好')
    fireEvent.change(container.querySelector('[aria-label="输入内容"]')!, { target: { value: '%%%' } })
    expect(container.textContent).toContain('上次有效结果')
    expect(container.querySelector('[aria-label="复制结果"]')!.getAttribute('disabled')).not.toBeNull()
  })

  it('reports clipboard errors instead of claiming success', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    const { container } = render(<CodecView />)
    fireEvent.change(container.querySelector('[aria-label="输入内容"]')!, { target: { value: 'text' } })
    fireEvent.click(container.querySelector('[aria-label="复制结果"]')!)
    await screen.findByText(/复制失败/)
    expect(container.textContent).toContain('复制失败')
  })

  it('distinguishes empty, equal and stale JSON comparisons', async () => {
    const { container } = render(<JsonDiffView />)
    expect(!!container.querySelector('.error')).toBe(false)
    fireEvent.change(container.querySelector('[aria-label="左侧 JSON"]')!, { target: { value: '{"a":1}' } })
    fireEvent.change(container.querySelector('[aria-label="右侧 JSON"]')!, { target: { value: '{"a":1}' } })
    expect(container.textContent).toContain('两份 JSON 完全一致')
    fireEvent.change(container.querySelector('[aria-label="左侧 JSON"]')!, { target: { value: '{' } })
    expect(container.textContent).toContain('上次有效对比')
    fireEvent.click(container.querySelector('[aria-label="清空全部"]')!)
    expect(container.textContent).not.toContain('上次有效对比')
  })

  it('filters by path and category', async () => {
    const { container } = render(<JsonDiffView />)
    fireEvent.change(container.querySelector('[aria-label="左侧 JSON"]')!, { target: { value: '{"a":1}' } })
    fireEvent.change(container.querySelector('[aria-label="右侧 JSON"]')!, { target: { value: '{"a":2,"b":3}' } })
    fireEvent.change(container.querySelector('[aria-label="搜索差异路径"]')!, { target: { value: 'b' } })
    expect(Array.from(container.querySelectorAll('.diff-node'))).toHaveLength(1)
    expect(container.querySelector('.diff-node')!.textContent).toContain('b')
    fireEvent.change(container.querySelector('[aria-label="搜索差异路径"]')!, { target: { value: '' } })
    fireEvent.click(container.querySelector('[data-kind="modified"]')!)
    expect(Array.from(container.querySelectorAll('.diff-node'))).toHaveLength(1)
  })

  it('handles large Base64 input without argument overflow', () => {
    const text = 'a'.repeat(200000)
    const encoded = convertCodec('base64', 'encode', text)
    expect(encoded.ok).toBe(true)
    if (encoded.ok) expect(convertCodec('base64', 'decode', encoded.value)).toEqual({ ok: true, value: text })
  })

  it('does not confuse literal path keys or inherited object properties', () => {
    const result = compareJsonDocuments({}, JSON.parse('{"toString":1,"a.b":2,"a":{"b":3}}'))
    expect(result.summary.added).toBe(3)
    expect(new Set(result.differences.map((item) => item.path)).size).toBe(3)
  })
})
