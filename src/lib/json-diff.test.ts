import { describe, expect, it } from 'vitest'
import { compareJsonDocuments, parseJsonDocument } from './json-diff'

describe('JSON diff', () => {
  it('reports parse errors independently', () => {
    expect(parseJsonDocument('{').ok).toBe(false)
    expect(parseJsonDocument('{"ok":true}')).toEqual({ ok: true, value: { ok: true } })
  })

  it('classifies added, removed, and changed object fields', () => {
    const result = compareJsonDocuments({ a: 1, old: true }, { a: 2, next: true })
    expect(result.summary).toEqual({ added: 1, removed: 1, modified: 1 })
  })

  it('compares arrays by index', () => {
    const result = compareJsonDocuments(['a', 'b'], ['a', 'c', 'd'])
    expect(result.differences.map((item) => item.path)).toEqual(['[1]', '[2]'])
  })

  it('distinguishes literal dotted keys from nested paths', () => {
    const result = compareJsonDocuments({ 'a.b': 1, a: { b: 1 } }, { 'a.b': 2, a: { b: 2 } })
    expect(result.differences.map(item => item.path)).toEqual(['["a.b"]', 'a.b'])
  })
})
