import { CalendarDays, CheckCircle2, Clock3, MapPin, Pencil, Trash2, Users } from 'lucide-react'
import { Progress, StatusBadge } from '../../components/common/ui'
import type { EventFinance } from '../../lib/finance'
import { effectiveEventStatus } from '../../lib/stats'
import { formatDateLong, formatTime, money, pct } from '../../lib/utils/format'
import type { EventRecord } from '../../types'

type Props = {
  event: EventRecord
  finance?: EventFinance
  tasks: { total: number; done: number }
  guests: number
  canEdit: boolean
  busy?: boolean
  onView: () => void
  onEdit: () => void
  onDelete: () => void
}

export default function EventCard({ event, finance, tasks, guests, canEdit, busy, onView, onEdit, onDelete }: Props) {
  const progress = pct(tasks.done, tasks.total)
  return (
    <article className="card event-card">
      <div className="row-between">
        <span className="stat-icon"><CalendarDays size={17} /></span>
        <StatusBadge status={effectiveEventStatus(event)} />
      </div>
      <div>
        <h3>{event.name}</h3>
        <p className="muted" style={{ marginTop: 4, fontSize: 13 }}>{formatDateLong(event.event_date)}</p>
      </div>
      <div className="stack-sm" style={{ gap: 4, fontSize: 13 }}>
        <p className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><MapPin size={14} style={{ flex: 'none', color: 'var(--berry)' }} /><span>{event.venue || 'Venue to be decided'}</span></p>
        {(event.start_time || event.end_time) && <p className="row muted" style={{ gap: 6 }}><Clock3 size={14} />{formatTime(event.start_time)}{event.end_time ? ` – ${formatTime(event.end_time)}` : ''}</p>}
      </div>
      <div className="divider" style={{ margin: 0 }} />
      <div className="event-finance">
        <div><span>Budget</span><strong>{money(event.budget)}</strong></div>
        <div><span>Expenses</span><strong className={finance?.overBudget ? 'over' : ''}>{money(finance?.committed)}</strong></div>
        <div><span>Paid</span><strong>{money(finance?.paid)}</strong></div>
        <div><span>Balance</span><strong>{money(finance?.outstanding)}</strong></div>
      </div>
      <Progress value={progress} label="Planning progress" />
      <div className="row muted" style={{ fontSize: 12, gap: 16 }}>
        <span className="row" style={{ gap: 5 }}><CheckCircle2 size={14} /> {tasks.done}/{tasks.total} tasks</span>
        <span className="row" style={{ gap: 5 }}><Users size={14} /> {guests} confirmed</span>
      </div>
      <div className="row" style={{ marginTop: 'auto' }}>
        <button className="btn btn-secondary btn-sm" type="button" onClick={onView} style={{ flex: 1 }}>View details</button>
        {canEdit && <button className="icon-btn" type="button" onClick={onEdit} aria-label={`Edit ${event.name}`}><Pencil size={15} /></button>}
        {canEdit && <button className="icon-btn" type="button" onClick={onDelete} disabled={busy} aria-label={`Delete ${event.name}`}><Trash2 size={15} /></button>}
      </div>
    </article>
  )
}
