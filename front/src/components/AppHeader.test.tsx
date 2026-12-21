import { render, cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AppHeader from './AppHeader'
import { themeStorageKey } from '../lib/theme'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.removeItem(themeStorageKey)
  delete document.documentElement.dataset.theme
})

describe('AppHeader', () => {
  it('默认使用暗黑主题，切换时更新按钮和浏览器偏好', () => {
    const { getByRole } = render(<AppHeader />)
    const root = document.documentElement
    expect(root.dataset.theme).toBe('dark')
    const toggle = getByRole('button', { name: '切换到明亮主题' })
    expect(toggle.title).toBe('切换到明亮主题')
    fireEvent.click(toggle)
    expect(root.dataset.theme).toBe('light')
    expect(localStorage.getItem(themeStorageKey)).toBe('light')
    fireEvent.click(getByRole('button', { name: '切换到暗黑主题' }))
    expect(root.dataset.theme).toBe('dark')
    expect(localStorage.getItem(themeStorageKey)).toBe('dark')
  })

  it('沿用首屏恢复的明亮主题，写入偏好失败时仍能切换', () => {
    document.documentElement.dataset.theme = 'light'
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('禁止存储', 'SecurityError')
    })
    const { getByRole } = render(<AppHeader />)
    fireEvent.click(getByRole('button', { name: '切换到暗黑主题' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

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
