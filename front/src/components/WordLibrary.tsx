import { useEffect, useRef, useState } from 'react'
import { BookOpen, Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { bank, goals, levels, type Goal, type Word } from '../lib/word-bank'
import { skillNames, weakSkill, type Memory } from '../lib/vocabulary'
import ToolIconButton from './ToolIconButton'
import WordPicture from './WordPicture'

const entries = Object.entries(bank).flatMap(([key, words]) => {
  const [goal, level] = key.split('-') as [Goal, '1' | '2' | '3']
  return words.map(word => ({ goal, level, word }))
})
const labels = { review: '待复习', known: '已看', passed: '已通过', corrected: '已订正' }
const pageSize = 50

type LibraryProps = {
  memory: Memory
  review: boolean
  close: () => void
  study: (words: Word[]) => void
}

export default function WordLibrary({ memory, review, close, study }: LibraryProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState<Word[]>([])
  const [status, setStatus] = useState(review ? 'review' : '')
  const [goal, setGoal] = useState('')
  const [level, setLevel] = useState('')
  const [page, setPage] = useState(0)
  const [text, setText] = useState('')
  const query = text.trim().toLowerCase()
  const visible = entries.filter(item => (!goal || item.goal === goal) &&
    (!level || item.level === level) &&
    (!status || (memory.get(item.word)?.mark ?? 'new') === status) &&
    (item.word.term.includes(query) || item.word.meaning.includes(query)))
  function priority({ word }: typeof entries[number]) {
    if (word.term === query || word.meaning === query) return 0
    return word.term.startsWith(query) || word.meaning.startsWith(query) ? 1 : 2
  }
  if (query) visible.sort((a, b) => priority(a) - priority(b))
  const pages = Math.ceil(visible.length / pageSize)
  const rows = visible.slice(page * pageSize, (page + 1) * pageSize)
  const candidates = selected.length ? selected : rows.slice(0, 10).map(item => item.word)

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  // 浏览器原生懒加载会越过弹窗的滚动区域，提前下载整页 50 行的图片。
  useEffect(() => {
    const root = dialog.current!.querySelector('.word-rows')
    if (!root) return
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const image = entry.target as HTMLImageElement
        image.src = image.dataset.src!
        observer?.unobserve(image)
      }
    }, { root, rootMargin: '64px 0px' })
    root.querySelectorAll<HTMLImageElement>('img[data-src]').forEach(image => {
      if (observer) observer.observe(image)
      else image.src = image.dataset.src!
    })
    return () => observer?.disconnect()
  }, [goal, level, status, query, page])

  return <dialog ref={dialog} aria-labelledby="word-library-title" className="word-library" onCancel={close}>
    <header><h2 id="word-library-title"><BookOpen size={18} />英语词库 · {entries.length} 词</h2>
      <ToolIconButton label="关闭词库" onClick={close}><X size={18} /></ToolIconButton>
    </header>
    <div className="word-filter" onChange={() => setPage(0)}>
      <label><Search size={16} /><input autoFocus type="search" placeholder="搜索单词或中文释义" aria-label="搜索单词或中文释义"
        value={text} autoComplete="off" onChange={e => setText(e.target.value)} /></label>
      <select aria-label="筛选目标" value={goal} onChange={e => setGoal(e.target.value)}>
        <option value="">全部目标</option>
        {Object.entries(goals).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select>
      <select aria-label="筛选难度" value={level} onChange={e => setLevel(e.target.value)}>
        <option value="">全部难度</option>
        {Object.entries(levels).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select>
      <select aria-label="筛选状态" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">全部状态</option>
        <option value="new">未学</option>
        {Object.entries(labels).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select>
    </div>
    <div className="word-found" role="status">找到 {visible.length} 词，最多选 10 词
      {selected.length > 0 && <button className="word-text" onClick={() => setSelected([])}>清空已选 ({selected.length})</button>}
    </div>
    <div className="word-rows" key={[goal, level, status, query, page].join(':')} role="group" aria-label="可选单词">
      {rows.map(({ word, goal, level }) => {
        const checked = selected.includes(word)
        const state = memory.get(word)?.mark
        const skill = weakSkill(memory, word)
        return <button key={word.term} aria-pressed={checked} disabled={!checked && selected.length >= 10}
          onClick={() => setSelected(checked ? selected.filter(item => item !== word) : [...selected, word])}>
          <i>{checked && <Check size={14} />}</i>
          <WordPicture word={word} thumbnail />
          <strong>{word.term}</strong><span>{word.meaning}</span>
          <small>{goals[goal]} · {levels[level]}</small>
          <small data-mark={state}>{state ? labels[state] : '未学'}{skill && <span> · {skillNames[skill]}</span>}</small>
        </button>
      })}
      {!visible.length && <div className="word-empty">
        {status === 'review' && !query && !goal && !level ? '暂无待复习词。标记「需复习」或答错后，单词会出现在这里。' : '没有符合条件的单词。'}
        <button className="word-text" onClick={() => { setGoal(''); setLevel(''); setStatus(''); setText(''); setPage(0) }}>查看全部单词</button>
      </div>}
    </div>
    <div className="word-paging">
      <a href="/vocabulary/sources.txt" target="_blank" rel="noreferrer">词库来源</a>
      {pages > 1 && <>
        <ToolIconButton label="上一页" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></ToolIconButton>
        <select aria-label="词库页码" value={page} onChange={e => setPage(Number(e.target.value))}>
          {Array.from({ length: pages }, (_, i) => <option key={i} value={i}>{i + 1} / {pages} 页</option>)}
        </select>
        <ToolIconButton label="下一页" disabled={page === pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></ToolIconButton>
      </>}
    </div>
    <footer>
      <button onClick={close}>取消</button>
      <button className="word-primary" disabled={!candidates.length} onClick={() => study(candidates)}>
        {selected.length ? `学习已选 ${selected.length} 词` : rows.length > 10 ? '学习本页前 10 词' : `学习这 ${rows.length} 词`}
      </button>
    </footer>
  </dialog>
}
