import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ToolShell from './ToolShell.vue'

describe('ToolShell', () => {
  it('renders the shared compliance footer below every tool page', () => {
    const wrapper = mount(ToolShell, {
      props: { unit: 'codec' },
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.get('h1').text()).toBe('编解码工作台')
    expect(wrapper.get('.tool-heading .unit-mark svg').exists()).toBe(true)
    expect(wrapper.get('.site-compliance a').text()).toBe('ICP备案：晋ICP备2026012907号')
    expect(wrapper.get('.site-compliance .copyright').text()).toBe('© ' + new Date().getFullYear() + ' Blade Forge')
    expect(wrapper.get('.site-compliance a').attributes('href')).toBe('https://beian.miit.gov.cn/')
  })
})
