import { useMemo } from 'react'
import { Plus, X } from 'lucide-react'
import { dimensions, measures, operations, type Binding, type Metric, type Source } from '../lib/brief-data'
import { changeDimension, changeMeasure, defaultPlans, sameBinding } from '../lib/brief-metrics'
import ToolIconButton from './ToolIconButton'

type BindingProps = {
  source: Source
  binding: Binding
  change: (next: Binding) => void
}

export function MetricPlanSelect({ source, binding, change, label = '维度指标方案', explicit = false }:
  BindingProps & { label?: string; explicit?: boolean }) {
  const defaults = useMemo(() => defaultPlans(source.data), [source.data])
  const options = [...source.plans, ...defaults]
  const index = options.findIndex(p => sameBinding(p.binding, binding))
  return <label className="field bf-plan-select">{label}
    <select aria-label={label} value={binding.comparisons ? index : 'auto'} onChange={e =>
      change(e.target.value === 'auto' ? { ...binding, comparisons: undefined } : options[Number(e.target.value)].binding)}>
      {index < 0 && binding.comparisons && <option value={-1} disabled>自定义配置</option>}
      {!explicit && <option value="auto">自动匹配指标</option>}
      {!!source.plans.length && <optgroup label="我的方案">
        {source.plans.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
      </optgroup>}
      <optgroup label="内置方案">
        {defaults.map((p, i) => <option key={p.name} value={source.plans.length + i}>{p.name}</option>)}
      </optgroup>
    </select>
  </label>
}

export function BreakdownSelect({ source, binding, change, label = '细分维度' }: BindingProps & { label?: string }) {
  const choices = dimensions(source.data).filter(f => f.key !== binding.dimension)
  return <label className="field">{label}
    <select disabled={!binding.dimension || !choices.length} value={binding.breakdown ?? ''}
      onChange={e => change({ ...binding, breakdown: e.target.value || undefined })}>
      <option value="">不细分</option>
      {choices.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
    </select>
  </label>
}

export function DimensionFields({ source, binding, change }: BindingProps) {
  const groups = dimensions(source.data)
  return <div className="brief-pair">
    <label className="field">分组维度
      <select value={binding.dimension} onChange={e => change(changeDimension(binding, e.target.value))}>
        <option value="">不分组</option>
        {groups.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
      </select>
    </label>
    <BreakdownSelect source={source} binding={binding} change={change}/>
  </div>
}

export function MetricFields({ source, binding, change }: BindingProps) {
  const metrics = measures(source.data)
  const comparisons = binding.comparisons ?? []
  const available = metrics.filter(f => f.key !== binding.measure && !comparisons.some(m => m.measure === f.key))
  function update(index: number, next?: Metric) {
    change({ ...binding, comparisons: comparisons.flatMap((item, i) => i !== index ? [item] : next ? [next] : []) })
  }
  return <div className="bf-metric-fields">
    <div className="bf-metric-row">
      <select aria-label="主指标" value={binding.operation === '计数' ? '' : binding.measure}
        onChange={e => change(changeMeasure(binding, e.target.value))}>
        <option value="">记录数</option>
        {metrics.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
      </select>
      <select aria-label="主指标统计方式" value={binding.operation} disabled={binding.operation === '计数'}
        onChange={e => change({ ...binding, operation: e.target.value as Metric['operation'] })}>
        {operations.filter(op => op !== '计数' || binding.operation === '计数').map(op => <option key={op}>{op}</option>)}
      </select>
      <span>主</span>
    </div>
    {comparisons.map((item, i) => <div key={i} className="bf-metric-row">
      <select aria-label={'对比指标 ' + (i + 1)} value={item.measure}
        onChange={e => update(i, { ...item, measure: e.target.value })}>
        {metrics.filter(f => f.key === item.measure || available.includes(f)).map(f =>
          <option key={f.key} value={f.key}>{f.label}</option>)}
      </select>
      <select aria-label={'对比指标统计方式 ' + (i + 1)} value={item.operation}
        onChange={e => update(i, { ...item, operation: e.target.value as Metric['operation'] })}>
        {operations.filter(op => op !== '计数').map(op => <option key={op}>{op}</option>)}
      </select>
      <ToolIconButton label={'移除对比指标 ' + (i + 1)} onClick={() => update(i)}><X size={15}/></ToolIconButton>
    </div>)}
    {binding.operation !== '计数' && comparisons.length < 2 && !!available.length &&
      <button className="bf-add-metric" onClick={() => change({
        ...binding, comparisons: [...comparisons, { measure: available[0].key, operation: '合计' }],
      })}><Plus size={14}/>添加对比指标</button>}
  </div>
}
