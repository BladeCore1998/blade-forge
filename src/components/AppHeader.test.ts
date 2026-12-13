import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppHeader from './AppHeader.vue'

describe('AppHeader', () => {
  it('renders the Forge mark, section navigation, and GitHub navigation', async () => {
    const wrapper = mount(AppHeader, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.text()).toContain('Blade Forge')
    expect(wrapper.find('[data-forge-mark]').exists()).toBe(true)
    expect(wrapper.find('[data-forge-mark] [data-blade-symbol]').exists()).toBe(true)
    expect(wrapper.find('[data-forge-mark] [data-forge-bench]').exists()).toBe(true)
    expect(wrapper.get('a[href="/#experiments"]').text()).toBe('实验单元')
    const menu = wrapper.get('[aria-controls="sections"]')
    await menu.trigger('click')
    expect(menu.attributes('aria-expanded')).toBe('true')
    await menu.trigger('keydown', { key: 'Escape' })
    expect(menu.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('a[aria-label="关于 Blade Core"]').exists()).toBe(true)
    expect(wrapper.find('a[href="https://github.com/BladeCore1998"]').exists()).toBe(true)
  })
})
