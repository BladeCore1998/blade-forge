import { describe, expect, it } from 'vitest'
import { kana, maskedWord } from './kana'
import { lessons } from './kana-lessons'
import { pairHint, parseSupplement, soundHint, soundPartner, supplementKey } from './kana-teacher'
import { contrast } from './kana-contrast'

describe('五十音预生成讲解', () => {
  it('46 份完整教材各自配有发音练习、两种字形记忆和理解题', () => {
    expect(Object.keys(lessons).sort()).toEqual(kana.map(k => k.hira).sort())
    expect(new Set(Object.values(lessons).map(l => l.question)).size).toBe(46)
    for (const k of kana) {
      const lesson = lessons[k.hira]
      for (const value of Object.values(lesson)) expect(value.trim()).toBeTruthy()
      expect(lesson.right).not.toBe(lesson.wrong)
      expect(lesson.reason).not.toBe(lesson.drill)
      expect(lesson.reason.length).toBeGreaterThan(20)
      expect(lesson.reason).toContain(k.hira)
      expect(lesson.drill.length).toBeGreaterThan(20)
      expect(lesson.hira.length).toBeGreaterThan(8)
      expect(lesson.kata.length).toBeGreaterThan(8)
      const other = soundPartner(k)
      expect(other).toBeDefined()
      expect(other).not.toBe(k)
      for (const script of ['hira', 'kata'] as const) {
        const pair = contrast(k, script)!.partner
        expect(maskedWord(k) + k.meaning).not.toBe(maskedWord(pair) + pair.meaning)
        expect(pairHint(k, pair, script).length).toBeGreaterThan(12)
      }
    }
  })

  it('按实际混淆项讲解，包含同音异写、形近和非预设组合', () => {
    const find = (c: string) => kana.find(k => k.hira === c)!
    expect(pairHint(find('し'), find('つ'), 'kata')).toContain('左下')
    expect(pairHint(find('お'), find('を'), 'hira')).toContain('同音')
    expect(pairHint(find('め'), find('ぬ'), 'hira')).toContain('小圈')
    expect(pairHint(find('ち'), find('し'), 'hira')).toContain('摩擦')
    expect(pairHint(find('ろ'), find('ま'), 'kata')).toContain(lessons['ろ'].kata)
    expect(pairHint(find('ろ'), find('ま'), 'kata')).toContain(lessons['ま'].kata)
    expect(soundHint(find('し'), find('つ'))).toContain('挡')
    expect(soundHint(find('そ'), find('ん'))).toContain('鼻音')
    expect(soundHint(find('ろ'), find('ま'))).toContain('舌尖')
    expect(soundHint(find('ろ'), find('ま'))).toContain('闭双唇')
    expect(soundHint(find('ろ'), find('ま'))).not.toContain('の')
  })
})

describe('讲解质量与缓存边界', () => {
  const shi = kana.find(k => k.romaji === 'shi')!
  const example = {
    romaji: 'shi', word: 'しま', meaning: '岛', partner: 'ツ',
    sound: '慢读「し・ま」，听「し」开头的摩擦声是否清楚。',
    memory: 'シ 从左下向右上挑，ツ 从右上向左下撇。遮住两字，回想最后一笔。',
  }

  it('区分词内用字和助词读法，填空题没有直接写出答案', () => {
    expect(new Set(Object.values(lessons).map(l => l.reason)).size).toBe(46)
    expect(lessons['お'].question).not.toContain('お')
    expect(lessons['を'].question).not.toContain('を')
    expect(lessons['を'].reason).toContain('同音')
    expect(lessons['は'].reason).toContain('读 wa')
    expect(lessons['へ'].reason).toContain('读 e')
    expect(lessons['ん'].reason).toContain('只保留鼻音')
  })

  it('每音的持久缓存键独立，只保留已知公共字段', () => {
    expect(new Set(kana.map(supplementKey)).size).toBe(46)
    expect(parseSupplement(shi, { ...example, extra: '忽略额外字段' })).toEqual(example)
  })

  it.each([
    { romaji: 'tsu' }, { partner: 'シ' }, { partner: 'つ' }, { word: 'ちず' },
    { sound: '慢读「ま・し」，听「し」开头的摩擦声是否清楚。' },
    { sound: '读「ち」时抬起舌面，听开头的摩擦声是否清楚。' },
    { sound: '「し」是今天的学习目标，请继续保持努力。' },
    { memory: 'シ 的末笔从左下向右上挑。遮住这个字再默写一次。' },
    { memory: 'シ 和 ツ 都是常见的片假名，它们各有三笔。' },
    { memory: example.memory + 'https://example.org' },
    { memory: example.memory + '<b>注</b>' },
  ])('拒绝错音、错词、缺少练习或带有无关内容的回复 %#', invalid => {
    expect(() => parseSupplement(shi, { ...example, ...invalid })).toThrow('invalid')
  })
})
