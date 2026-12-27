import { ArrowUpRight, CheckCircle2, Download, ListTree } from 'lucide-react'
import { delta, format, type Catalog, type Exploration, type Report, type Result } from '../lib/ask-data'
import { useToolActions } from '../lib/tool-actions'
import './AskReport.css'

type Props = {
  catalog: Catalog; result: Result; report: Report
  busy: boolean; analyze: (plan: Exploration) => void
}

export default function AskReport({ catalog, result, report, analyze, busy }: Props) {
  const { download, failed, message } = useToolActions()
  const { plan } = result
  const [name, unit, definition] = catalog.metrics[plan.metric]
  const status = report.checked ? report.checks + ' 项核对通过' : '未完成核对'
  const factors = report.factors.map(item => item.label + ' ' + format(item.value, '元'))
  const absMax = Math.max(1, ...report.factors.map(item => Math.abs(item.value)))
  function exportReport() {
    const lines = [
      '# ' + catalog.name + ' · ' + name + '分析', '',
      [plan.start + ' 至 ' + plan.end, ...Object.values(plan.filters).flat()].join(' · '),
      '对比期 ' + (result.period?.join(' 至 ') ?? '无'), '口径 ' + definition,
      '数据来源 ' + result.source + (catalog.simulated ? ' 模拟数据' : '') + ' · ' + status, '',
      report.headline, '',
      ...report.steps.flatMap((step, i) => [
        '## ' + (i + 1) + '. ' + step.title, step.text,
        ...(step.rows ?? []).map(row => '- ' + row.label + '　' + format(row.value, unit) +
          '　对比期 ' + format(row.before, unit) + '　变化 ' + delta(row.change, plan.metric, unit)), '',
      ]),
      ...factors, ...report.notes, '', '## 后续建议', ...report.next, '分组差异仅供排查，不能据此认定因果。', '',
    ]
    download(lines.join('\n'), catalog.name + '-' + name + '-' + plan.end + '.md', 'text/markdown;charset=utf-8')
  }
  return <section className="a-report" aria-label="深度分析报告">
    <header><ListTree size={18} /><h3>深度分析</h3>
      <span>{report.steps.length} 步 · {result.trace.length} 次查询</span>
      <button onClick={exportReport}><Download size={14} />导出报告</button>
    </header>
    {message && <p role="status" className={failed ? 'error' : 'tool-feedback'}>{message}</p>}
    <p className="a-headline">{report.headline}</p>
    {!!factors.length && <div className="a-factors">
      {report.factors.map(item => <div key={item.label}>
        <span>{item.label}</span><strong data-sign={Math.sign(item.value)}>{item.value > 0 && '+'}{format(item.value, '元')}</strong>
        <i><b style={{width: Math.abs(item.value) / absMax * 100 + '%', background: item.value < 0 ? 'var(--danger)' : 'var(--accent)' }} /></i>
      </div>)}
    </div>}
    {!!report.steps.length && <details open>
      <summary>分析过程 <span>{report.checked && <CheckCircle2 size={14} />}{status}</span></summary>
      <ol>{report.steps.map((step, index) => <li key={step.title}>
        <span>{index + 1}</span><div>
          <header><strong>{step.title}</strong>
            {step.plan && <button disabled={busy} aria-label={'展开查询 · ' + step.title}
              onClick={() => analyze(step.plan!)}>看图表<ArrowUpRight size={14} /></button>}
          </header>
          <p>{step.text}</p>
          {!!step.rows?.length && <details className="a-evidence">
            <summary>查看依据 · {step.rows.length} 组</summary>
            <div>{step.rows.map(row => <div key={row.label}>
              <span>{row.label}</span><strong>{format(row.value, unit)}</strong>
              <span>对比期 {format(row.before, unit)}</span>
              <span data-sign={Math.sign(row.change ?? 0)}>{delta(row.change, plan.metric, unit)}</span>
            </div>)}</div>
          </details>}
        </div>
      </li>)}</ol>
    </details>}
    {!!report.next.length && <h4>建议核查</h4>}
    {report.next.map(text => <p key={text}>{text}</p>)}
    <footer>{report.notes.join(' ')} 分组差异仅供排查，不能据此认定因果。</footer>
  </section>
}
