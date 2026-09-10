import { flushPromises, mount } from '@vue/test-utils'
import JsonDiffTree from '../components/JsonDiffTree.vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CodecView from './CodecView.vue'
import JsonDiffView from './JsonDiffView.vue'
import { compareJsonDocuments } from '../lib/json-diff'
import { convertCodec } from '../lib/codec'

const global = { stubs: { RouterLink: { template: '<a><slot /></a>' } } }
afterEach(() => vi.unstubAllGlobals())

describe('tool enhancements', () => {
  it('reports successful copying and formats or swaps JSON without losing values', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const wrapper = mount(JsonDiffView, { global })
    await wrapper.get('[aria-label="左侧 JSON"]').setValue('{"a":1}')
    await wrapper.get('[aria-label="右侧 JSON"]').setValue('{"a":2}')
    await wrapper.get('[aria-label="格式化左侧"]').trigger('click')
    expect((wrapper.get('[aria-label="左侧 JSON"]').element as HTMLTextAreaElement).value).toBe(JSON.stringify({ a: 1 }, null, 2))
    await wrapper.get('[aria-label="复制左侧"]').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith(JSON.stringify({ a: 1 }, null, 2))
    expect(wrapper.text()).toContain('已复制到剪贴板')
    await wrapper.get('[aria-label="交换左右"]').trigger('click')
    expect((wrapper.get('[aria-label="左侧 JSON"]').element as HTMLTextAreaElement).value).toBe('{"a":2}')
    wrapper.unmount()
  })

  it('expands long difference values and emits the exact path', async () => {
    const wrapper = mount(JsonDiffTree, { props: { difference: { path: '["a.b"]', kind: 'added', right: 'x'.repeat(2000) } } })
    expect(wrapper.text()).not.toContain('x'.repeat(2000))
    await wrapper.get('[aria-label="展开完整值"]').trigger('click')
    expect(wrapper.text()).toContain('x'.repeat(2000))
    await wrapper.get('[aria-label="复制路径"]').trigger('click')
    expect(wrapper.emitted('copy-path')).toEqual([['["a.b"]']])
    wrapper.unmount()
  })
  it('reverses the conversion when swapping and disables stale actions', async () => {
    const wrapper = mount(CodecView, { global })
    await wrapper.get('[aria-label="输入内容"]').setValue('你好')
    await wrapper.get('[aria-label="交换输入与结果"]').trigger('click')
    expect((wrapper.get('[aria-label="转换结果"]').element as HTMLTextAreaElement).value).toBe('你好')
    await wrapper.get('[aria-label="输入内容"]').setValue('%%%')
    expect(wrapper.text()).toContain('上次有效结果')
    expect(wrapper.get('[aria-label="复制结果"]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('reports clipboard errors instead of claiming success', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    const wrapper = mount(CodecView, { global })
    await wrapper.get('[aria-label="输入内容"]').setValue('text')
    await wrapper.get('[aria-label="复制结果"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('复制失败')
    wrapper.unmount()
  })

  it('distinguishes empty, equal and stale JSON comparisons', async () => {
    const wrapper = mount(JsonDiffView, { global })
    expect(wrapper.find('.error').exists()).toBe(false)
    await wrapper.get('[aria-label="左侧 JSON"]').setValue('{"a":1}')
    await wrapper.get('[aria-label="右侧 JSON"]').setValue('{"a":1}')
    expect(wrapper.text()).toContain('两份 JSON 完全一致')
    await wrapper.get('[aria-label="左侧 JSON"]').setValue('{')
    expect(wrapper.text()).toContain('上次有效对比')
    await wrapper.get('[aria-label="清空全部"]').trigger('click')
    expect(wrapper.text()).not.toContain('上次有效对比')
    wrapper.unmount()
  })

  it('filters by path and category', async () => {
    const wrapper = mount(JsonDiffView, { global })
    await wrapper.get('[aria-label="左侧 JSON"]').setValue('{"a":1}')
    await wrapper.get('[aria-label="右侧 JSON"]').setValue('{"a":2,"b":3}')
    await wrapper.get('[aria-label="搜索差异路径"]').setValue('b')
    expect(wrapper.findAll('.diff-node')).toHaveLength(1)
    expect(wrapper.get('.diff-node').text()).toContain('b')
    await wrapper.get('[aria-label="搜索差异路径"]').setValue('')
    await wrapper.get('[data-kind="modified"]').trigger('click')
    expect(wrapper.findAll('.diff-node')).toHaveLength(1)
    wrapper.unmount()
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
    expect(new Set(result.differences.map(item => item.path)).size).toBe(3)
  })
})
