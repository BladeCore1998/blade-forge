import { render, cleanup, fireEvent } from '@testing-library/react'
import { afterEach as cleanAfter } from 'vitest'
import { describe, expect, it } from 'vitest'
import JsonDiffView from './JsonDiffView'

cleanAfter(cleanup)

describe('JsonDiffView', () => {
  it('shows an invalid side error while preserving the last valid summary', async () => {
    const { container } = render(<JsonDiffView />)
    const inputs = Array.from(container.querySelectorAll('textarea'))

    fireEvent.change(inputs[0]!, { target: { value: '{"a":1}' } })
    fireEvent.change(inputs[1]!, { target: { value: '{"a":2,"b":true}' } })
    expect(container.textContent).toContain('新增 1')
    expect(container.textContent).toContain('修改 1')

    fireEvent.change(inputs[0]!, { target: { value: '{' } })
    expect(container.textContent).toContain('左侧 JSON')
    expect(container.textContent).toContain('新增 1')
  })
})
