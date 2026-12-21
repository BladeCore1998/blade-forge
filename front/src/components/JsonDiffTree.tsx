import { useState } from 'react'
import { Clipboard, ChevronDown, ChevronUp } from 'lucide-react'
import ToolIconButton from './ToolIconButton'
import type { JsonDiff } from '../lib/json-diff'
function display(value: unknown): string {
  return value === undefined ? '不存在' : JSON.stringify(value, null, 2)
}

function changes(difference: JsonDiff, a: string, b: string, long: boolean) {
  if (
    long ||
    difference.kind !== 'modified' ||
    typeof difference.left !== 'string' ||
    typeof difference.right !== 'string'
  )
    return null
  const before = Array.from(a)
  const after = Array.from(b)
  const end = Math.min(before.length, after.length)
  let start = 0
  let tail = 0
  while (start < end && before[start] === after[start]) start++
  while (tail < end - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++
  return [before, after].map((chars) => ({
    prefix: chars.slice(0, start).join(''),
    edit: chars.slice(start, chars.length - tail).join(''),
    suffix: chars.slice(chars.length - tail).join(''),
  }))
}
const labels = { added: '新增', removed: '删除', modified: '修改' } as const

type Props = { difference: JsonDiff; onCopy: (path: string) => void; index: number; active: boolean }

export default function JsonDiffTree({ difference, onCopy, index, active }: Props) {
  const [expandedItem, setExpandedItem] = useState<JsonDiff | null>(null)
  const expanded = expandedItem === difference
  const left = display(difference.left)
  const right = display(difference.right)
  const long = left.length > 1600 || right.length > 1600
  const change = changes(difference, left, right, long)
  const path = difference.path || '$'
  return (
    <article
      className={'diff-node ' + difference.kind + (active ? ' active' : '')}
      tabIndex={-1}
      id={'diff-item-' + index}
    >
      <header>
        <span className="kind">{labels[difference.kind]}</span>
        <code>{path}</code>
        <div className="tool-actions">
          <ToolIconButton label="复制路径" onClick={() => onCopy(path)}>
            <Clipboard size={15} />
          </ToolIconButton>
          {long && (
            <ToolIconButton
              label={expanded ? '收起值' : '展开完整值'}
              aria-expanded={expanded}
              onClick={() => setExpandedItem(expanded ? null : difference)}
            >
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </ToolIconButton>
          )}
        </div>
      </header>
      {[left, right].map((value, i) => {
        const part = change?.[i]
        const missing = (i ? difference.right : difference.left) === undefined
        return (
          <div key={i} className={missing ? 'value missing' : 'value'}>
            <span>{i ? '对比' : '基准'}</span>
            <pre>
              {part ? (
                <>
                  {part.prefix}
                  <mark>{part.edit}</mark>
                  {part.suffix}
                </>
              ) : !expanded && value.length > 1600 ? (
                value.slice(0, 1600) + '\n…'
              ) : (
                value
              )}
            </pre>
          </div>
        )
      })}
    </article>
  )
}
