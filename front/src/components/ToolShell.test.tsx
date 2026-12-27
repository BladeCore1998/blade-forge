import { render, cleanup } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import { describe, expect, it } from 'vitest'
import { studios } from '../config/site'
import ToolShell from './ToolShell'

cleanAfter(cleanup)

describe('ToolShell', () => {
  it('伊蕾娜隐藏本地处理提示，其他视觉实验仍保留提示', () => {
    const { container, rerender } = render(<ToolShell unit="elaina" children={null} />)
    expect(container.querySelector('.tool-heading .local')).toBeNull()
    rerender(<ToolShell unit="skyline" children={null} />)
    expect(container.querySelector('.tool-heading .local')?.textContent).toBe('仅在浏览器本地处理')
  })

  it('renders the shared compliance footer below every tool page', () => {
    const { container } = render(<ToolShell unit="brief" children={null} />)

    expect(container.querySelector('h1')!.textContent).toBe('通用简报')
    expect(container.querySelector('.tool-heading .unit-mark svg')).not.toBeNull()
    expect(container.querySelector('.site-compliance a')!.textContent).toBe('ICP备案：晋ICP备2026012907号')
    expect(container.querySelector('.site-compliance .copyright')!.textContent).toBe(
      '© ' + new Date().getFullYear() + ' Blade Forge',
    )
    expect(container.querySelector('.site-compliance a')!.getAttribute('href')).toBe('https://beian.miit.gov.cn/')
  })

  const routes = studios.map(({ id }, index) => [id, studios[(index + 1) % studios.length].to] as const)
  it.each(routes)('视觉实验 %s 导航至 %s', (unit, next) => {
    const { getByRole } = render(<ToolShell unit={unit} children={null} />)
    const links = getByRole('navigation', { name: '实验单元导航' }).querySelectorAll('a')
    expect(links).toHaveLength(2)
    expect(links[0].getAttribute('href')).toBe('/#experiments')
    expect(links[1].getAttribute('href')).toBe(next)
  })
})
