import { ArrowRight, ChevronDown } from 'lucide-react'
import { report, skillNames, type Memory, type Mode } from '../lib/vocabulary'
import type { Word } from '../lib/word-bank'

type Props = {
  memory: Memory
  practice: (words: Word[], mode: Mode) => void
  expanded?: boolean
}

const suggestions = {
  choice: '先回忆词义，再看选项。',
  cloze: '读完整句，留意空格前后的搭配。',
  spelling: '根据中文释义完整拼写一次。',
  listening: '先听常速，没听清再试慢读。',
}

export default function WordReport({ memory, practice, expanded = false }: Props) {
  const { rows, focus } = report(memory)
  const total = rows.reduce((sum, row) => sum + row.total, 0)
  if (!total) return null
  const hits = rows.reduce((sum, row) => sum + row.hits, 0)
  const passed = [...memory].filter(([, item]) => item.mark === 'passed').map(([word]) => word)
  const waiting = [...memory.values()].filter(item => item.mark === 'corrected').length
  const words = focus ? focus.weak.slice(0, 10) : passed.slice(-5)
  return <details className="word-report" open={expanded}>
    <summary>本次学习报告 <span>独立答对 {hits} / {total} 题</span><ChevronDown size={16} /></summary>
    <div>
      <div className="word-skills">
        {rows.map(({ skill, total, hits }) => <div key={skill} data-focus={focus?.skill === skill}>
          <span>{skillNames[skill]}</span>
          <i aria-hidden="true"><i style={{ width: (total ? 100 * hits / total : 0) + '%' }} /></i>
          <b>{total ? hits + ' / ' + total : '未练'}</b>
        </div>)}
      </div>
      <small>统计本页全部作答，含重测。看提示后答对不计入独立答对。</small>
      <div className="word-practice">
        <p>{focus ? <><b>{skillNames[focus.skill]}还有 {focus.weak.length} 词可练。</b>{suggestions[focus.skill]}</> :
          waiting ? <>{waiting} 词已订正，练过其他三个不同的词后再复测。</> :
            '已练题型全部通过，试试换个题型回忆这些词。'}</p>
        {!!words.length && <button onClick={() => practice(words, focus?.skill ?? 'mixed')}>
          {focus ? '练' + skillNames[focus.skill] : '智能混练'} {words.length} 词<ArrowRight size={15} />
        </button>}
      </div>
    </div>
  </details>
}
