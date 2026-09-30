import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HomeView from './HomeView.vue'

describe('HomeView', () => {
  it('shows only the available launch units and streamlined contact channels', () => {
    const wrapper = mount(HomeView, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.text()).toContain('编解码工作台')
    expect(wrapper.text()).toContain('JSON 对比检查器')
    expect(wrapper.text()).not.toContain('md2docx')
    expect(wrapper.text()).not.toContain('认识 Blade Core')
    expect(wrapper.text()).not.toContain('DEVELOPER LABORATORY')
    expect(wrapper.text()).not.toContain('EXPERIMENT UNITS')
    expect(wrapper.text()).not.toContain('BLADE CORE / 03')
    expect(wrapper.text()).not.toContain('发起协作')
    expect(wrapper.text()).not.toContain('在线可用')
    expect(wrapper.find('.tags').exists()).toBe(false)
    expect(wrapper.get('.author-label').text()).toBe('关于作者')
    expect(wrapper.text()).toContain('bladecore@foxmail.com')
    expect(wrapper.get('a[aria-label="GitHub"]').attributes('href')).toBe('https://github.com/BladeCore1998')
    expect(wrapper.get('.site-compliance a').text()).toBe('ICP备案：晋ICP备2026012907号')
    expect(wrapper.get('.site-compliance .copyright').text()).toBe('© ' + new Date().getFullYear() + ' Blade Forge')
    expect(wrapper.get('.site-compliance a').attributes('href')).toBe('https://beian.miit.gov.cn/')
    expect(wrapper.get('.footer-tail .copyright').text()).toBe('© ' + new Date().getFullYear() + ' Blade Forge')
    expect(wrapper.get('.footer-tail').text()).not.toContain('Blade Core')
    expect(wrapper.get('.footer-tail').text()).not.toContain('Blade Forge / Blade Core')
    expect(wrapper.get('#experiments h2').text()).toBe('实验单元')
    expect(wrapper.get('.section-intro').text()).toContain('为日常开发准备')
    expect(wrapper.find('.section-kicker').exists()).toBe(false)
    expect(wrapper.find('.card-index').exists()).toBe(false)
    expect(wrapper.get('.tagline').attributes('data-single-line')).toBe('desktop')
    expect(wrapper.find('.blade-forge-scene').exists()).toBe(true)
    expect(wrapper.find('.hero-kicker').exists()).toBe(false)
    expect(wrapper.find('.hero-note').exists()).toBe(false)
    expect(wrapper.find('.hero-metrics').exists()).toBe(false)
    expect(wrapper.find('.hero-index').exists()).toBe(false)
    expect(wrapper.get('.hero').attributes('data-hero-layout')).toBe('editorial-focus')
    expect(wrapper.get('.experiments').attributes('data-experiments-layout')).toBe('showcase')
    expect(wrapper.get('.unit-grid').classes()).toContain('showcase-grid')
    expect(wrapper.get('.blade-forge-scene').attributes('data-platform-position')).toBe('elevated')
    expect(wrapper.get('.blade-forge-scene').attributes('data-bench-scale')).toBe('compact')
  })
})
