import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CodecView from './CodecView.vue'

describe('CodecView', () => {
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
