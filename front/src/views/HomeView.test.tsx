import { render, cleanup } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import { fallbackSite } from '../lib/site'
import { siteConfig, studios, utilities } from '../config/site'
import { describe, expect, it } from 'vitest'
import HomeView from './HomeView'

cleanAfter(cleanup)

describe('HomeView', () => {
  it('shows only the available launch units and streamlined contact channels', () => {
    const { container } = render(<HomeView site={fallbackSite} />)

    expect(container.textContent).not.toContain('md2docx')
    expect(container.textContent).not.toContain('认识 Blade Core')
    expect(container.textContent).not.toContain('DEVELOPER LABORATORY')
    expect(container.textContent).not.toContain('EXPERIMENT UNITS')
    expect(container.textContent).not.toContain('BLADE CORE / 03')
    expect(container.textContent).not.toContain('发起协作')
    expect(container.textContent).not.toContain('在线可用')
    expect(!!container.querySelector('.tags')).toBe(false)
    expect(container.querySelector('.author-label')!.textContent).toBe('关于作者')
    expect(container.textContent).toContain('bladecore@foxmail.com')
    expect(container.querySelector('a[aria-label="GitHub"]')!.getAttribute('href')).toBe(
      'https://github.com/BladeCore1998',
    )
    expect(container.querySelector('.site-compliance a')!.textContent).toBe('ICP备案：晋ICP备2026012907号')
    expect(container.querySelector('.site-compliance .copyright')!.textContent).toBe(
      '© ' + new Date().getFullYear() + ' Blade Forge',
    )
    expect(container.querySelector('.site-compliance a')!.getAttribute('href')).toBe('https://beian.miit.gov.cn/')
    expect(container.querySelector('.footer-tail .copyright')!.textContent).toBe(
      '© ' + new Date().getFullYear() + ' Blade Forge',
    )
    expect(container.querySelector('.footer-tail')!.textContent).not.toContain('Blade Core')
    expect(container.querySelector('.footer-tail')!.textContent).not.toContain('Blade Forge / Blade Core')
    expect(container.querySelector('#experiments h2')!.textContent).toBe('实验单元')
    expect(!!container.querySelector('.section-kicker')).toBe(false)
    expect(!!container.querySelector('.card-index')).toBe(false)
    expect(container.querySelector('.tagline')!.textContent).toContain('构建连接新兴技术与真实业务')
    expect(!!container.querySelector('.blade-forge-scene')).toBe(true)
    expect(!!container.querySelector('.hero-kicker')).toBe(false)
    expect(!!container.querySelector('.hero-note')).toBe(false)
    expect(!!container.querySelector('.hero-metrics')).toBe(false)
    expect(!!container.querySelector('.hero-index')).toBe(false)
    expect(container.querySelector('.hero h1')!.textContent).toBe('Blade Forge')
    expect(container.querySelector('.forge-fallback')!.getAttribute('src')).toBe('/forge.png')
    expect(container.querySelector('.primary')!.getAttribute('href')).toBe('#experiments')
    const visualTitles = Array.from(container.querySelectorAll('.unit-grid .visual h3'), title => title.textContent)
    expect(visualTitles).toEqual(studios.map(unit => unit.title))
    expect(visualTitles).toContain('魔女之旅 · 伊蕾娜')
    expect(container.querySelector('a[href="/tools/elaina"] img')?.getAttribute('src')).toBe('/studios/elaina.webp')
    expect(Array.from(container.querySelectorAll('.unit-grid h3'), title => title.textContent)).toEqual(
      siteConfig.units.map(unit => unit.title),
    )
    expect(container.querySelector('#experiments')!.textContent).not.toMatch(/EXPERIMENTS|\[\s*\d+\s*\]|\d+\s*\//)
    expect(container.querySelectorAll('.unit-grid .unit-mark')).toHaveLength(utilities.length)
    expect(container.querySelector('a[href="/tools/workflow"] h3')?.textContent).toBe('工作流配置')
    expect(container.querySelector('a[href="/tools/ask-data"] h3')?.textContent).toBe('智能问数')
    expect(container.querySelector('a[href="/tools/brief"] h3')?.textContent).toBe('通用简报')
    expect(container.querySelector('[data-unit="brief"] path')!.getAttribute('d')).not.toBe(
      container.querySelector('[data-unit="ask-data"] path')!.getAttribute('d'),
    )
  })
})
