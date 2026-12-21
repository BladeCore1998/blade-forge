import { render, cleanup, fireEvent } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import { describe, expect, it } from 'vitest'
import CodecView from './CodecView'

cleanAfter(cleanup)

describe('CodecView', () => {
  it('keeps multiline batch outputs downloadable without swapping away record boundaries', async () => {
    const { container } = render(<CodecView />)
    fireEvent.change(container.querySelector('[aria-label="转换类型"]')!, { target: { value: 'json' } })
    fireEvent.change(container.querySelector('[aria-label="JSON 缩进"]')!, { target: { value: '4' } })
    fireEvent.click(Array.from(container.querySelectorAll('input[type="checkbox"]'))[1]!)
    fireEvent.change(container.querySelector('[aria-label="输入内容"]')!, { target: { value: '{"a":1}\n{"b":2}' } })
    expect((container.querySelector('#codec-output') as HTMLTextAreaElement).value).toContain('\n    "b"')
    expect(container.querySelector('[aria-label="交换输入与结果"]')!.getAttribute('disabled')).not.toBeNull()
    expect(container.querySelector('[aria-label="下载结果"]')!.getAttribute('disabled')).toBeNull()
  })

  it('keeps the last valid result when the next input is invalid', async () => {
    const { container } = render(<CodecView />)

    fireEvent.change(container.querySelector('textarea[aria-label="输入内容"]')!, { target: { value: '你好' } })
    expect((container.querySelector('textarea[aria-label="转换结果"]') as HTMLTextAreaElement).value).toBe('5L2g5aW9')

    fireEvent.change(container.querySelector('select[aria-label="转换方向"]')!, { target: { value: 'decode' } })
    fireEvent.change(container.querySelector('textarea[aria-label="输入内容"]')!, { target: { value: '%%%' } })

    expect((container.querySelector('textarea[aria-label="转换结果"]') as HTMLTextAreaElement).value).toBe('5L2g5aW9')
    expect(container.textContent).toContain('错误')
  })
})
