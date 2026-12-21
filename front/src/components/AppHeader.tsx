'use client'

import { useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import ForgeMark from './ForgeMark'
import { siteConfig } from '../config/site'

export default function AppHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header
      className="app-header"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <div className="frame bar">
        <a className="brand" href="/" onClick={() => setOpen(false)}>
          <ForgeMark />
          {siteConfig.name}
        </a>
        <button aria-label="导航菜单" aria-controls="sections" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav id="sections" className={open ? 'open' : ''} aria-label="全局导航" onClick={() => setOpen(false)}>
          <a href="/#experiments">实验单元</a>
          <a href="/#about" aria-label="关于 Blade Core">
            关于作者
          </a>
        </nav>
        <a className="github" href={siteConfig.githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2" />
          </svg>
          <span>GitHub</span>
          <ArrowUpRight size={14} />
        </a>
      </div>
    </header>
  )
}
