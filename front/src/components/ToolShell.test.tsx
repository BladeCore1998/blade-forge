import { render, cleanup } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import { describe, expect, it } from 'vitest'
import ToolShell from './ToolShell'

cleanAfter(cleanup)

describe('ToolShell', () => {
  it('renders the shared compliance footer below every tool page', () => {
    const { container } = render(<ToolShell unit="codec" children={null} />)

    expect(container.querySelector('h1')!.textContent).toBe('编解码工作台')
    expect(container.querySelector('.tool-heading .unit-mark svg')).not.toBeNull()
    expect(container.querySelector('.site-compliance a')!.textContent).toBe('ICP备案：晋ICP备2026012907号')
    expect(container.querySelector('.site-compliance .copyright')!.textContent).toBe(
      '© ' + new Date().getFullYear() + ' Blade Forge',
    )
    expect(container.querySelector('.site-compliance a')!.getAttribute('href')).toBe('https://beian.miit.gov.cn/')
  })
})
