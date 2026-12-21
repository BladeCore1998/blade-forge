'use client'

import { useState } from 'react'
import { ArrowRight, Clipboard, Download } from 'lucide-react'
import ToolShell from '../components/ToolShell'
import ToolIconButton from '../components/ToolIconButton'
import ToolWorkbench from '../components/ToolWorkbench'
import ToolEditor from '../components/ToolEditor'
import { codecModes, reverseSteps, runCodec, type CodecIndent, type CodecMode, type CodecStep } from '../lib/codec'
import { useToolActions } from '../lib/tool-actions'

const defaults = {
  steps: [{ mode: 'base64', direction: 'encode' }] as CodecStep[],
  indent: 2 as CodecIndent,
  byLine: false,
}
const directions = { encode: '编码', decode: '解码', format: '格式化', minify: '压缩' }
const initial = { ...defaults, input: '', result: null as string | null, error: '', ambiguousLines: false }
type Input = Pick<typeof initial, 'steps' | 'indent' | 'byLine' | 'input'>

function convert(previous: typeof initial, change: Partial<Input>, clearResult: boolean) {
  const next = { ...previous, ...change, ambiguousLines: false, error: '' }
  if (!next.input) return { ...next, result: null }
  const result = runCodec(next.input, next.steps, next.byLine, next.indent)
  if (result.ok) return { ...next, result: result.value, ambiguousLines: !!result.ambiguousLines }
  return { ...next, result: clearResult ? null : previous.result, error: result.error }
}

export default function CodecView() {
  const [state, setState] = useState(initial)
  const { input, steps, indent, byLine, result, error, ambiguousLines } = state
  const { message, failed, busy, reset, copy, download } = useToolActions()
  const canUseResult = result !== null && !error
  const canSwap = canUseResult && !!result && !ambiguousLines
  const chained = steps.length === 2
  const summary = steps.map((s) => codecModes[s.mode] + ' ' + directions[s.direction]).join(' → ')
  const inputBytes = new TextEncoder().encode(input).length
  const outputBytes = canUseResult ? new TextEncoder().encode(result).length : 0
  const maxBytes = Math.max(1, inputBytes, outputBytes)

  function update(change: Partial<Input>, clearResult = false) {
    reset()
    setState((prev) => convert(prev, change, clearResult))
  }
  function changeStep(index: number, next: CodecStep) {
    update({ steps: steps.map((step, i) => (index === i ? next : step)) }, next.mode !== steps[index]!.mode)
  }
  function swapValues() {
    if (canSwap) update({ input: result, steps: reverseSteps(steps) })
  }
  function loadExample() {
    const first = steps[0]!
    const examples = {
      base64: '你好，Blade Forge!',
      base64url: 'Blade Forge / 工具箱 🚀',
      url: 'https://example.com/search?q=你好 world',
      component: '实验 & 设计 / 2026',
      unicode: '你好 👋',
      html: '<span title="Blade Forge">A & B</span>',
      string: 'Blade Forge\n"Hello, world!"',
      json: '{"name":"Blade Forge","tools":["codec","json-diff"],"local":true}',
      hex: 'Blade Forge · 十六进制',
      binary: 'Blade',
    }
    let text = examples[first.mode]
    if (byLine) text = text.replace(/\n/g, ' ')
    const source = byLine ? text + '\n' + (first.mode === 'json' ? '{"local":true}' : 'Blade Core') : text
    const prepare = first.direction === 'decode' ? runCodec(source, reverseSteps([first]), byLine, indent) : null
    update({ input: prepare?.ok ? prepare.value : source })
  }

  function downloadResult() {
    const json = steps.at(-1)?.mode === 'json' && !byLine
    if (canUseResult) download(result, json ? 'converted.json' : 'converted.txt')
  }
  return (
    <ToolShell unit="codec">
      <ToolWorkbench
        settings="转换参数"
        summary={summary}
        swapLabel="交换输入与结果"
        clearLabel="清空"
        empty={!input}
        canSwap={canSwap}
        message={message || (ambiguousLines ? '有记录转为空值或多行，无法逐行反向转换。' : '')}
        failed={failed}
        onClear={() => update({ input: '' })}
        onSwap={swapValues}
        onExample={loadExample}
        onReset={() => update(defaults)}
        editors={(wrap) => (
          <>
            <ToolEditor
              id="codec-input"
              value={input}
              onChange={(input) => update({ input })}
              label="输入内容"
              title="输入"
              wrap={wrap}
              error={error && '错误：' + error}
              placeholder="输入文本或拖入文件…"
            >
              <ToolIconButton label="复制输入" disabled={!input || busy} onClick={() => copy(input)}>
                <Clipboard size={16} />
              </ToolIconButton>
            </ToolEditor>
            <ToolEditor
              id="codec-output"
              value={result ?? ''}
              label="转换结果"
              wrap={wrap}
              title={error && result !== null ? '上次有效结果' : '转换结果'}
              placeholder={summary}
            >
              <ToolIconButton
                label="复制结果"
                disabled={!canUseResult || busy}
                onClick={() => canUseResult && copy(result)}
              >
                <Clipboard size={16} />
              </ToolIconButton>
            </ToolEditor>
          </>
        )}
        exports={
          <ToolIconButton label="下载结果" disabled={!canUseResult} onClick={downloadResult}>
            <Download size={18} />
          </ToolIconButton>
        }
      >
        {steps.map((step, i) => (
          <div key={i} className="codec-step">
            <label className="field">
              {i ? '第二步' : chained ? '第一步' : '转换类型'}
              <select
                value={step.mode}
                aria-label={i ? '第二步类型' : '转换类型'}
                onChange={(e) => {
                  const mode = e.target.value as CodecMode
                  changeStep(i, { mode, direction: mode === 'json' ? 'format' : 'encode' })
                }}
              >
                {Object.entries(codecModes).map(([mode, name]) => (
                  <option key={mode} value={mode}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              方向
              <select
                value={step.direction}
                onChange={(e) => changeStep(i, { ...step, direction: e.target.value as CodecStep['direction'] })}
                aria-label={i ? '第二步方向' : '转换方向'}
              >
                {step.mode === 'json' ? (
                  <>
                    <option value="format">格式化</option>
                    <option value="minify">压缩</option>
                  </>
                ) : (
                  <>
                    <option value="encode">编码</option>
                    <option value="decode">解码</option>
                  </>
                )}
              </select>
            </label>
          </div>
        ))}
        {steps.some((s) => s.direction === 'format') && (
          <label className="field">
            JSON 缩进
            <select
              value={indent}
              onChange={(e) =>
                update({ indent: e.target.value === '\t' ? '\t' : (Number(e.target.value) as CodecIndent) })
              }
              aria-label="JSON 缩进"
            >
              <option value={2}>2 空格</option>
              <option value={4}>4 空格</option>
              <option value={'\t'}>Tab</option>
            </select>
          </label>
        )}
        <label className="switch-row">
          串联转换
          <input
            checked={chained}
            onChange={(e) =>
              update({
                steps: e.target.checked ? [...steps, { mode: 'component', direction: 'encode' }] : steps.slice(0, 1),
              })
            }
            type="checkbox"
          />
        </label>
        <label className="switch-row">
          逐行处理
          <input checked={byLine} onChange={(e) => update({ byLine: e.target.checked })} type="checkbox" />
        </label>
        <div className="byte-meter">
          <div>
            UTF-8{' '}
            <span>
              {canUseResult ? (
                <>
                  {inputBytes.toLocaleString()} B <ArrowRight size={14} /> {outputBytes.toLocaleString()} B
                </>
              ) : (
                '—'
              )}
            </span>
          </div>
          {[inputBytes, outputBytes].map((bytes, i) => (
            <div className="track" key={i}>
              <i style={{ width: (bytes / maxBytes) * 100 + '%' }} />
            </div>
          ))}
        </div>
      </ToolWorkbench>
    </ToolShell>
  )
}
