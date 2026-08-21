import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import JsonDiffView from './JsonDiffView.vue'

describe('JsonDiffView', () => {
  it('shows an invalid side error while preserving the last valid summary', async () => {
    const wrapper = mount(JsonDiffView, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
    const inputs = wrapper.findAll('textarea')

    await inputs[0].setValue('{"a":1}')
    await inputs[1].setValue('{"a":2,"b":true}')
    expect(wrapper.text()).toContain('新增 1')
    expect(wrapper.text()).toContain('修改 1')

    await inputs[0].setValue('{')
    expect(wrapper.text()).toContain('左侧 JSON')
    expect(wrapper.text()).toContain('新增 1')
  })
})
