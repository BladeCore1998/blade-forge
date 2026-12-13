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
    expect(wrapper.find('.section-kicker').exists()).toBe(false)
    expect(wrapper.find('.card-index').exists()).toBe(false)
    expect(wrapper.get('.tagline').text()).toContain('构建连接新兴技术与真实业务')
    expect(wrapper.find('.blade-forge-scene').exists()).toBe(true)
    expect(wrapper.find('.hero-kicker').exists()).toBe(false)
    expect(wrapper.find('.hero-note').exists()).toBe(false)
    expect(wrapper.find('.hero-metrics').exists()).toBe(false)
    expect(wrapper.find('.hero-index').exists()).toBe(false)
    expect(wrapper.get('.hero h1').text()).toBe('Blade Forge.')
    expect(wrapper.get('.forge-fallback').attributes('src')).toBe('/forge.png')
    expect(wrapper.get('.primary').attributes('href')).toBe('#experiments')
    expect(wrapper.findAll('.unit-grid .visual h3').map(title => title.text())).toEqual(['粒子星系', '极光织机', '万花光绘'])
    expect(wrapper.get('#experiments small').text()).toBe('[ 05 ]')
    expect(wrapper.findAll('.unit-grid .unit-mark')).toHaveLength(2)
    expect(wrapper.get('[data-unit="codec"] path').attributes('d')).not.toBe(
      wrapper.get('[data-unit="json-diff"] path').attributes('d'),
    )
  })
})
