import { Check, UsersRound } from 'lucide-react'
import type { Role, Target } from '../lib/workflow-api'

export function Avatar({ role }: { role: Role }) {
  return <span aria-hidden="true" className="wf-avatar" data-role={role.id}>{role.name.slice(0, 1)}</span>
}

export function Directory({ targets, current, todo, pick }: {
  targets: Target[]; current: string; todo: boolean; pick: (target: Target) => void
}) {
  const people = targets.filter(item => !item.group)
  const groups = todo ? [] : targets.filter(item => item.group)
  function option(item: Target) {
    const selected = current === item.name
    return <button key={item.id} data-target={item.id} aria-pressed={selected} onClick={() => pick(item)}>
      {item.group ? <span className="wf-team"><UsersRound size={17} /></span> : <Avatar role={item.members[0]} />}
      <span><strong>{item.id === 'actor' ? '发起人 · ' + item.members[0].name : item.name}</strong>
        <small>{item.title}</small></span>
      {selected ? <Check size={16} /> : item.group && <small>{item.members.length} 人</small>}
    </button>
  }
  return <div className="wf-directory">
    {groups.length > 0 && <><h3>群组</h3>{groups.map(option)}</>}
    <h3>{todo ? '选择一名执行人' : '个人'}</h3>
    {people.map(option)}
  </div>
}
