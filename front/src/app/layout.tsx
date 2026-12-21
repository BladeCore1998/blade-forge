import type { ReactNode } from 'react'
import '../styles/base.css'
import '../styles/theme.css'
import '../styles/tools.css'
import '../styles/components.css'

export const metadata = { title: 'Blade Forge', icons: { icon: '/favicon.svg?v=6' } }
export const viewport = { themeColor: '#0b0d0f' }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  )
}
