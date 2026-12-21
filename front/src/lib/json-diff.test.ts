import { describe, expect, it } from 'vitest'
import { compareJsonDocuments, parseJsonDocument } from './json-diff'

describe('JSON diff', () => {
  it('matches records across reordering, retaining scalar array order and typed IDs', () => {
    const left = [{ id: 1, price: 3 }, { id: '1', tags: ['a'] }]
    const right = [{ id: '1', tags: ['b'] }, { id: 1, price: 3 }, { id: 2 }]
    const report = compareJsonDocuments(left, right, { arrayKey: 'id' })
    expect(report.differences.map(d => d.path)).toEqual(['[id="1"].tags[0]', '[id=2]'])
    expect(report.summary).toEqual({ added: 1, modified: 1, removed: 0 })
  })

  it('rejects ambiguous or missing matches', () => {
    expect(() => compareJsonDocuments([{ id: 1 }, { id: 1 }], [], { arrayKey: 'id' })).toThrow('重复')
    expect(() => compareJsonDocuments([], [{}], { arrayKey: 'id' })).toThrow('缺少')
  })

  it('applies exclusions, string rules and absolute numeric tolerance without changing type comparisons', () => {
    const a = { name: ' B ', value: 0.1, nested: { local: true }, type: '1' }
    const b = { name: 'b', value: 0.11, nested: {}, type: 1 }
    const rules = { trimStrings: true, ignoreCase: true, ignoreKeys: ['local'], tolerance: 0.02 }
    expect(compareJsonDocuments(a, b, rules).differences.map(d => d.path)).toEqual(['type'])
    expect(compareJsonDocuments(a, b).differences).toHaveLength(4)
  })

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
