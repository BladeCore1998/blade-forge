import { render, cleanup, fireEvent } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import { describe, expect, it } from 'vitest'
import AppHeader from './AppHeader'

cleanAfter(cleanup)

describe('AppHeader', () => {
  it('renders the Forge mark, section navigation, and GitHub navigation', async () => {
    const { container } = render(<AppHeader />)

    expect(container.textContent).toContain('Blade Forge')
    expect(!!container.querySelector('[data-forge-mark]')).toBe(true)
    expect(!!container.querySelector('[data-forge-mark] [data-blade-symbol]')).toBe(true)
    expect(!!container.querySelector('[data-forge-mark] [data-forge-bench]')).toBe(true)
    expect(container.querySelector('a[href="/#experiments"]')!.textContent).toBe('实验单元')
    const menu = container.querySelector('[aria-controls="sections"]')
    fireEvent.click(menu!)
    expect(menu!.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(menu!, { key: 'Escape' })
    expect(menu!.getAttribute('aria-expanded')).toBe('false')
    expect(!!container.querySelector('a[aria-label="关于 Blade Core"]')).toBe(true)
    expect(!!container.querySelector('a[href="https://github.com/BladeCore1998"]')).toBe(true)
  })
})
