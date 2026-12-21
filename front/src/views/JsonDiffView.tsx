'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Clipboard,
  Download,
  Trash2,
  Braces,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ListFilter,
} from 'lucide-react'
import JsonDiffTree from '../components/JsonDiffTree'
import ToolIconButton from '../components/ToolIconButton'
import ToolWorkbench from '../components/ToolWorkbench'
import ToolEditor from '../components/ToolEditor'
import ToolShell from '../components/ToolShell'
import { compareJsonDocuments, DiffOptionError, parseJsonDocument, summarize, type DiffKind } from '../lib/json-diff'
import { useToolActions } from '../lib/tool-actions'

const defaults = { arrayKey: '', ignoreKeys: '', tolerance: '', trimStrings: false, ignoreCase: false }
const initial = { left: '', right: '', ...defaults }
const kinds = [
  { value: 'added', label: '新增' },
  { value: 'removed', label: '删除' },
  { value: 'modified', label: '修改' },
] as const
const pageSize = 50
type Comparison = ReturnType<typeof compareJsonDocuments>

function evaluate(input: typeof initial, previous: Comparison | null) {
  const left = parseJsonDocument(input.left)
  const right = parseJsonDocument(input.right)
  const rules = {
    arrayKey: input.arrayKey.trim(),
    ignoreKeys: input.ignoreKeys
      .split(/[,，]/)
      .map((key) => key.trim())
      .filter(Boolean),
    tolerance: Number(input.tolerance),
    trimStrings: input.trimStrings,
    ignoreCase: input.ignoreCase,
  }
  let comparison = input.left.trim() || input.right.trim() ? previous : null
  let error = ''
  if (left.ok && right.ok) {
    if (!Number.isFinite(rules.tolerance) || rules.tolerance < 0) error = '数值容差必须是非负数'
    else {
      try {
        comparison = compareJsonDocuments(left.value, right.value, rules)
      } catch (e) {
        error = e instanceof DiffOptionError ? e.message : '对比失败：JSON 嵌套过深或数据过大，请精简后重试'
      }
    }
  }
  return { input, left, right, comparison, rules, error, valid: left.ok && right.ok && !error }
}

export default function JsonDiffView() {
  const [state, setState] = useState(() => evaluate(initial, null))
  const { input, comparison, rules, error, valid } = state
  const empty = !input.left && !input.right
  const customRules = !!(
    rules.arrayKey ||
    rules.ignoreKeys.length ||
    rules.tolerance ||
    rules.trimStrings ||
    rules.ignoreCase
  )
  const stale = !!comparison && !valid
  const [category, setCategory] = useState<DiffKind | 'all'>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [active, setActive] = useState(-1)
  const { message, failed, busy, reset, copy, download } = useToolActions()
  const filtered = useMemo(() => {
    const term = query.toLowerCase().trim()
    return (comparison?.differences ?? []).filter((item) => {
      if (category !== 'all' && category !== item.kind) return false
      if (!term || (item.path || '$').toLowerCase().includes(term)) return true
      return [item.left, item.right].some(
        (value) => value !== undefined && JSON.stringify(value).toLowerCase().includes(term),
      )
    })
  }, [query, category, comparison])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const visible = filtered.slice(start, start + pageSize)

  function goTo(nextPage = 1) {
    setPage(nextPage)
    setActive(-1)
  }
  function update(change: Partial<typeof initial>) {
    reset()
    goTo()
    setState((prev) => evaluate({ ...prev.input, ...change }, prev.comparison))
  }
  function clearAll() {
    setCategory('all')
    setQuery('')
    update({ left: '', right: '' })
  }
  function example() {
    update({
      left: JSON.stringify(
        {
          name: 'Blade Forge',
          version: 1,
          legacy: true,
          tools: [
            { id: 'codec', modes: 4 },
            { id: 'diff', modes: 1 },
          ],
        },
        null,
        2,
      ),
      right: JSON.stringify(
        {
          name: 'Blade Forge',
          version: 2,
          local: true,
          tools: [
            { id: 'diff', modes: 2 },
            { id: 'codec', modes: 10 },
          ],
        },
        null,
        2,
      ),
    })
  }
  function navigate(offset: number) {
    const length = filtered.length
    if (!length) return
    const next = active < 0 ? (offset > 0 ? 0 : length - 1) : (active + offset + length) % length
    setActive(next)
    setPage(Math.floor(next / pageSize) + 1)
  }
  useEffect(() => {
    if (active < 0) return
    const element = document.getElementById('diff-item-' + active)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ behavior: 'auto', block: 'center' })
  }, [active])
  function exportReport(selection = false, clipboard = false) {
    if (!valid || !comparison) return
    const report = selection ? { differences: filtered, summary: summarize(filtered) } : comparison
    const text = JSON.stringify({ ...report, rules: customRules ? rules : undefined }, null, 2)
    if (clipboard) void copy(text)
    else download(text, selection ? 'json-diff-filtered.json' : 'json-diff.json', 'application/json;charset=utf-8')
  }

  function editor(side: 'left' | 'right', wrap: boolean) {
    const label = side === 'left' ? '左侧' : '右侧'
    const title = side === 'left' ? '基准' : '对比'
    const parsed = state[side]
    const value = input[side]
    const change = (text: string) => update({ [side]: text })
    return (
      <ToolEditor
        id={side + '-json'}
        value={value}
        onChange={change}
        label={label + ' JSON'}
        title={title + '版本'}
        wrap={wrap}
        error={value.trim() && !parsed.ok ? label + ' JSON：' + parsed.error : ''}
        placeholder={title + ' JSON 或本地文件…'}
      >
        <ToolIconButton
          label={'格式化' + label}
          disabled={!parsed.ok}
          onClick={() => parsed.ok && change(JSON.stringify(parsed.value, null, 2))}
        >
          <Braces size={16} />
        </ToolIconButton>
        <ToolIconButton label={'复制' + label} disabled={!value || busy} onClick={() => copy(value)}>
          <Clipboard size={16} />
        </ToolIconButton>
        <ToolIconButton label={'清空' + label} disabled={!value} onClick={() => change('')}>
          <Trash2 size={16} />
        </ToolIconButton>
      </ToolEditor>
    )
  }
  return (
    <ToolShell unit="json-diff">
      <ToolWorkbench
        settings="对比规则"
        summary={customRules ? '自定义' : '严格对比'}
        swapLabel="交换左右"
        clearLabel="清空全部"
        empty={empty}
        canSwap={!empty}
        message={message}
        failed={failed}
        onClear={clearAll}
        onSwap={() => update({ left: input.right, right: input.left })}
        onExample={example}
        onReset={() => update(defaults)}
        editors={(wrap) => (
          <>
            {editor('left', wrap)}
            {editor('right', wrap)}
          </>
        )}
        exports={
          <ToolIconButton label="下载差异报告" disabled={!valid || !comparison} onClick={() => exportReport()}>
            <Download size={18} />
          </ToolIconButton>
        }
      >
        <label className="field">
          数组匹配字段
          <input
            value={input.arrayKey}
            onChange={(e) => update({ arrayKey: e.target.value })}
            type="text"
            placeholder="默认按位置 · 例 id"
          />
        </label>
        <label className="field">
          忽略字段
          <input
            value={input.ignoreKeys}
            onChange={(e) => update({ ignoreKeys: e.target.value })}
            type="text"
            placeholder="timestamp, traceId"
          />
        </label>
        <label className="field">
          数值容差
          <input
            value={input.tolerance}
            onChange={(e) => update({ tolerance: e.target.value })}
            type="number"
            min="0"
            step="any"
            placeholder="0"
          />
        </label>
        <label className="switch-row">
          忽略首尾空白
          <input
            checked={input.trimStrings}
            onChange={(e) => update({ trimStrings: e.target.checked })}
            type="checkbox"
          />
        </label>
        <label className="switch-row">
          忽略大小写
          <input
            checked={input.ignoreCase}
            onChange={(e) => update({ ignoreCase: e.target.checked })}
            type="checkbox"
          />
        </label>
      </ToolWorkbench>
      <section className="diff-area" aria-label="对比结果">
        <div className="tool-toolbar">
          <h2>
            <ListFilter size={18} />
            差异明细{' '}
            <span className="editor-meta">
              {filtered.length} / {comparison?.differences.length ?? 0}
            </span>
          </h2>
          <div className="tool-actions">
            <ToolIconButton
              label="复制筛选报告"
              disabled={!valid || !filtered.length || busy}
              onClick={() => exportReport(true, true)}
            >
              <Clipboard size={16} />
            </ToolIconButton>
            <ToolIconButton
              label="下载筛选报告"
              disabled={!valid || !filtered.length}
              onClick={() => exportReport(true)}
            >
              <Download size={16} />
            </ToolIconButton>
          </div>
        </div>
        {!!comparison?.differences.length && (
          <div className="distribution" aria-hidden="true">
            {kinds.map(({ value }) => (
              <i key={value} className={value} style={{ flex: comparison.summary[value] }} />
            ))}
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {stale && (
          <p className="tool-state is-stale" role="status">
            当前对比无效，以下为上次有效对比。
          </p>
        )}
        <div className="tool-filters">
          <div className="summary-actions" aria-label="差异分类">
            <button
              type="button"
              aria-pressed={category === 'all'}
              onClick={() => {
                setCategory('all')
                goTo()
              }}
            >
              全部 {comparison?.differences.length ?? 0}
            </button>
            {kinds.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                data-kind={value}
                aria-pressed={category === value}
                onClick={() => {
                  setCategory(value)
                  goTo()
                }}
              >
                {label} {comparison?.summary[value] ?? 0}
              </button>
            ))}
          </div>
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              goTo()
            }}
            type="search"
            aria-label="搜索差异路径"
            placeholder="搜索路径或值"
          />
          <div className="tool-actions">
            <ToolIconButton label="上一处差异" disabled={!filtered.length} onClick={() => navigate(-1)}>
              <ArrowUp size={16} />
            </ToolIconButton>
            <span className="editor-meta">
              {active < 0 ? 0 : active + 1} / {filtered.length}
            </span>
            <ToolIconButton label="下一处差异" disabled={!filtered.length} onClick={() => navigate(1)}>
              <ArrowDown size={16} />
            </ToolIconButton>
          </div>
        </div>
        {!comparison && !error && (
          <p className="tool-state">
            {(input.left.trim() && !state.left.ok) || (input.right.trim() && !state.right.ok)
              ? 'JSON 格式无效，暂无可用对比。'
              : '等待两份有效 JSON。'}
          </p>
        )}
        {comparison && !comparison.differences.length && (
          <p className={stale ? 'tool-state' : 'tool-state is-equal'}>
            {stale ? '上次对比无差异。' : customRules ? '按当前规则无差异。' : '两份 JSON 完全一致。'}
          </p>
        )}
        {!!comparison?.differences.length && !filtered.length && <p className="tool-state">没有匹配的差异。</p>}
        <div className="tree">
          {visible.map((difference, index) => (
            <JsonDiffTree
              key={difference.path}
              index={start + index}
              difference={difference}
              active={active === start + index}
              onCopy={copy}
            />
          ))}
        </div>
        {pageCount > 1 && (
          <nav className="tool-pagination" aria-label="差异分页">
            <ToolIconButton label="上一页" disabled={page <= 1} onClick={() => goTo(page - 1)}>
              <ChevronLeft size={17} />
            </ToolIconButton>
            <span>
              第 {page} / {pageCount} 页 · 每页 {pageSize} 项
            </span>
            <ToolIconButton label="下一页" disabled={page >= pageCount} onClick={() => goTo(page + 1)}>
              <ChevronRight size={17} />
            </ToolIconButton>
          </nav>
        )}
      </section>
    </ToolShell>
  )
}
