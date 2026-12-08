import { CalendarDays, CheckSquare, Pencil, Trash2 } from 'lucide-react'
import { Badge, StatusBadge } from '../../components/common/ui'
import { daysUntil, formatDate } from '../../lib/utils/format'
import type { ChecklistItem, Task } from '../../types'

type Props = {
  task: Task
  eventName?: string
  checklist: ChecklistItem[]
  canEdit: boolean
  busy: boolean
  onToggle: () => void
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
}

export default function TaskCard({ task, eventName, checklist, canEdit, busy, onToggle, onOpen, onEdit, onDelete }: Props) {
  const done = task.status === 'completed'
  const days = daysUntil(task.due_date)
  const overdue = !done && days !== null && days < 0
  const doneItems = checklist.filter((c) => c.is_completed).length
  return (
    <article className={`task-card${done ? ' is-done' : ''}`}>
      <input type="checkbox" className="task-check" checked={done} disabled={!canEdit || busy} onChange={onToggle} aria-label={done ? `Mark "${task.title}" not completed` : `Mark "${task.title}" completed`} />
      <button type="button" className="task-main" onClick={onOpen}>
        <strong>{task.title}</strong>
        <span className="task-meta">
          {eventName && <Badge tone="berry">{eventName}</Badge>}
          <StatusBadge status={task.priority} />
          {task.status === 'in_progress' && <StatusBadge status="in_progress" />}
          {task.due_date && <span className={`task-due${overdue ? ' over' : ''}`}><CalendarDays size={13} /> {formatDate(task.due_date)}{overdue ? ` · ${Math.abs(days!)}d overdue` : days === 0 ? ' · today' : ''}</span>}
          {checklist.length > 0 && <span className="task-due"><CheckSquare size={13} /> {doneItems}/{checklist.length}</span>}
        </span>
      </button>
      {canEdit && (
        <span className="row" style={{ gap: 6, flex: 'none' }}>
          <button className="icon-btn" type="button" onClick={onEdit} aria-label={`Edit ${task.title}`}><Pencil size={15} /></button>
          <button className="icon-btn" type="button" onClick={onDelete} disabled={busy} aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>
        </span>
      )}
    </article>
  )
}
