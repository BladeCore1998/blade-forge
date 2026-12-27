import { useState } from 'react'
import { X, ZoomIn } from 'lucide-react'
import type { Word } from '../lib/word-bank'
import { pictureFor } from '../lib/word-pictures'
import { diagramFor, WordDiagram } from './WordDiagram'
import ToolIconButton from './ToolIconButton'
import './WordPicture.css'

export default function WordPicture({ word, thumbnail = false }: { word: Word; thumbnail?: boolean }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState('')
  const { term, meaning } = word
  if (failed === term) return thumbnail ? <span className="word-picture-missing" aria-hidden="true" /> : null

  function picture(full = false) {
    const diagram = diagramFor(term)
    const art = diagram ? undefined : pictureFor(term, full ? 'full' : thumbnail ? 'thumb' : 'card')
    const image = (src: string, className: string) =>
      <img src={thumbnail ? undefined : src} data-src={thumbnail ? src : undefined} className={className}
        alt="" draggable={false} decoding="async" onError={event => {
          const img = event.currentTarget
          if (full && img.src.includes('/pictures/objects/')) {
            img.src = img.src.replace('/pictures/objects/', '/pictures/card/objects/')
          } else setFailed(term)
        }} />
    return <span className="word-picture" key={term} aria-hidden="true"
      data-tone={(term.charCodeAt(0) + term.length) % 4} data-pair={!!art?.detail} data-number={art?.number}>
      {diagram && <WordDiagram diagram={diagram} />}
      {art && image(art.main, art.scene ? 'word-scene' : 'word-object')}
      {art?.detail && image(art.detail, 'word-detail')}
    </span>
  }

  if (thumbnail) return picture()
  return <>
    <button className="word-zoom" aria-label={'放大 ' + term + ' 的配图'} aria-haspopup="dialog"
      onClick={() => setOpen(true)}>
      {picture()}<ZoomIn size={16} />
    </button>
    {open && <dialog className="word-lightbox" aria-label="单词配图"
      ref={node => { if (node && !node.open) node.showModal() }}
      onKeyDown={event => event.stopPropagation()} onClose={() => setOpen(false)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      {picture(true)}
      <footer><b lang="en">{term}</b>{meaning}
        <ToolIconButton label="关闭配图" onClick={event => event.currentTarget.closest('dialog')?.close()}><X size={18} /></ToolIconButton>
      </footer>
    </dialog>}
  </>
}
