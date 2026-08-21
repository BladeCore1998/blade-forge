import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppHeader from './AppHeader.vue'

describe('AppHeader', () => {
  it('renders home, experiment, about, and GitHub navigation', () => {
    const wrapper = mount(AppHeader, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.text()).toContain('Blade Forge')
    expect(wrapper.text()).toContain('实验单元')
    expect(wrapper.text()).toContain('关于 Blade Core')
    expect(wrapper.find('a[href="https://github.com/BladeCore1998"]').exists()).toBe(true)
  })
})
