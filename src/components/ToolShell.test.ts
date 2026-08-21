import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ToolShell from './ToolShell.vue'

describe('ToolShell', () => {
  it('renders the shared compliance footer below every tool page', () => {
    const wrapper = mount(ToolShell, {
      props: { title: '测试工具', description: '测试描述' },
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.get('.site-compliance').text()).toBe('鲁ICP备XXXXXXXX号-X（备案办理中）')
    expect(wrapper.get('.site-compliance a').attributes('href')).toBe('https://beian.miit.gov.cn/')
  })
})
