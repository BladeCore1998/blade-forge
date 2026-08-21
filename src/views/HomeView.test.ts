import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HomeView from './HomeView.vue'

describe('HomeView', () => {
  it('shows only the available launch units and collaboration channels', () => {
    const wrapper = mount(HomeView, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.text()).toContain('编解码工作台')
    expect(wrapper.text()).toContain('JSON 对比检查器')
    expect(wrapper.text()).not.toContain('md2docx')
    expect(wrapper.text()).toContain('bladecore@foxmail.com')
  })
})
