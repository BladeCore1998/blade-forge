import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CodecView from './CodecView.vue'

describe('CodecView', () => {
  it('keeps multiline batch outputs downloadable without swapping away record boundaries', async () => {
    const wrapper = mount(CodecView, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
    await wrapper.get('[aria-label="转换类型"]').setValue('json')
    await wrapper.get('[aria-label="JSON 缩进"]').setValue('4')
    await wrapper.findAll('input[type="checkbox"]')[1]!.setValue(true)
    await wrapper.get('[aria-label="输入内容"]').setValue('{"a":1}\n{"b":2}')
    expect((wrapper.get('#codec-output').element as HTMLTextAreaElement).value).toContain('\n    "b"')
    expect(wrapper.get('[aria-label="交换输入与结果"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[aria-label="下载结果"]').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('keeps the last valid result when the next input is invalid', async () => {
    const wrapper = mount(CodecView, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    await wrapper.get('textarea[aria-label="输入内容"]').setValue('你好')
    expect((wrapper.get('textarea[aria-label="转换结果"]').element as HTMLTextAreaElement).value).toBe('5L2g5aW9')

    await wrapper.get('select[aria-label="转换方向"]').setValue('decode')
    await wrapper.get('textarea[aria-label="输入内容"]').setValue('%%%')

    expect((wrapper.get('textarea[aria-label="转换结果"]').element as HTMLTextAreaElement).value).toBe('5L2g5aW9')
    expect(wrapper.text()).toContain('错误')
  })
})
