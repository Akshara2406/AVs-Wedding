import { useState } from 'react'
import { serviceEventLabel, serviceInEvent } from '../../lib/eventLinks'
import { CalendarDays, MapPin, Pencil } from 'lucide-react'
import Modal from '../../components/modals/Modal'
import { StatusBadge, Tabs } from '../../components/common/ui'
import { useWedding } from '../../hooks/dataContext'
import { label } from '../../lib/constants'
import { effectiveEventStatus } from '../../lib/stats'
import { formatDate, formatDateLong, formatTime, money } from '../../lib/utils/format'
import type { EventRecord } from '../../types'

type Tab = 'overview' | 'vendors' | 'guests' | 'tasks' | 'expenses'

export default function EventDetails({ event, canEdit, onEdit, onClose }: { event: EventRecord; canEdit: boolean; onEdit: () => void; onClose: () => void }) {
  const { data, finance } = useWedding()
  const [tab, setTab] = useState<Tab>('overview')
  const f = finance.byEvent.find((e) => e.eventId === event.id)
  const vendors = data.vendors.filter((v) => serviceInEvent(v, event.id, data.events))
  const tasks = data.tasks.filter((t) => serviceInEvent(t, event.id, data.events))
  const expenses = data.expenses.filter((e) => serviceInEvent(e, event.id, data.events))
  const invites = data.invitations.filter((i) => i.event_id === event.id)
  const guestName = new Map(data.guests.map((g) => [g.id, g.name]))

  return (
    <Modal size="lg" eyebrow="CELEBRATION DETAILS" title={event.name} onClose={onClose}
      subtitle={`${formatDateLong(event.event_date)}${event.start_time ? ` · ${formatTime(event.start_time)}` : ''}`}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose}>Close</button>
        {canEdit && <button className="btn btn-primary" type="button" onClick={onEdit}><Pencil size={15} /> Edit event</button>}
      </>}>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'overview', label: 'Overview' }, { id: 'vendors', label: 'Services', count: vendors.length },
        { id: 'guests', label: 'Guests', count: invites.length }, { id: 'tasks', label: 'Tasks', count: tasks.length },
        { id: 'expenses', label: 'Expenses', count: expenses.length },
      ]} />

      {tab === 'overview' && (
        <div className="card-grid grid-2">
          <div>
            <p className="eyebrow row" style={{ gap: 6, marginBottom: 6 }}><CalendarDays size={13} /> Date & status</p>
            <div className="kv"><span>Status</span><StatusBadge status={effectiveEventStatus(event)} /></div>
            <div className="kv"><span>Start</span><strong>{formatTime(event.start_time, 'Not set')}</strong></div>
            <div className="kv"><span>End</span><strong>{formatTime(event.end_time, 'Not set')}</strong></div>
            <p className="eyebrow row" style={{ gap: 6, margin: '16px 0 6px' }}><MapPin size={13} /> Venue</p>
            <div className="kv"><span>Venue</span><strong>{event.venue || 'To be decided'}</strong></div>
            <p className="muted pre-wrap" style={{ fontSize: 13 }}>{event.venue_address || 'No address added yet.'}</p>
            {event.description && <><p className="eyebrow" style={{ margin: '16px 0 6px' }}>Description</p><p className="pre-wrap">{event.description}</p></>}
            {event.notes && <><p className="eyebrow" style={{ margin: '16px 0 6px' }}>Notes</p><p className="pre-wrap">{event.notes}</p></>}
          </div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>Budget & finances</p>
            <div className="kv"><span>Event budget</span><strong>{money(event.budget)}</strong></div>
            <div className="kv"><span>Services (agreed)</span><strong>{money(f?.vendorContracts)}</strong></div>
            <div className="kv"><span>Other expenses</span><strong>{money(f?.otherExpenses)}</strong></div>
            <div className="kv"><span>Total expenses</span><strong>{money(f?.committed)}</strong></div>
            <div className="kv"><span>Paid so far</span><strong>{money(f?.paid)}</strong></div>
            <div className="kv"><span>Outstanding</span><strong>{money(f?.outstanding)}</strong></div>
            <div className="kv"><span>Budget remaining</span><strong className={f?.overBudget ? 'over' : 'good'}>{money(f?.remaining)}</strong></div>
          </div>
        </div>
      )}

      {tab === 'vendors' && (vendors.length === 0 ? <p className="muted">No services are assigned to this event.</p> : (
        <div className="list">{vendors.map((v) => { const vf = finance.vendors.get(v.id); return (
          <div className="list-row" key={v.id}><span className="list-row-main"><strong>{v.category ?? v.name}</strong><span>{v.category ? `${v.name} · ` : ''}{serviceEventLabel(v, data.events, true)}</span></span>
            <span className="list-row-side"><strong>{money(v.agreed_amount)}</strong><span className="muted" style={{ fontSize: 12 }}>{money(vf?.outstanding)} pending</span></span></div>) })}</div>
      ))}

      {tab === 'guests' && (invites.length === 0 ? <p className="muted">No guests have been invited to this event.</p> : (
        <div className="list">{invites.map((i) => (
          <div className="list-row" key={i.id}><span className="list-row-main"><strong>{guestName.get(i.guest_id) ?? 'Guest'}</strong><span>{i.attendee_count} attending · invitation {label(i.invitation_status).toLowerCase()}</span></span><StatusBadge status={i.rsvp_status} /></div>
        ))}</div>
      ))}

      {tab === 'tasks' && (tasks.length === 0 ? <p className="muted">No tasks are linked to this event.</p> : (
        <div className="list">{tasks.map((t) => (
          <div className="list-row" key={t.id}><span className={`dot ${t.priority}`} /><span className="list-row-main"><strong>{t.title}</strong><span>{t.due_date ? `Due ${formatDate(t.due_date)}` : 'No due date'}</span></span><StatusBadge status={t.status} /></div>
        ))}</div>
      ))}

      {tab === 'expenses' && (expenses.length === 0 ? <p className="muted">No expenses are linked to this event.</p> : (
        <div className="list">{expenses.map((x) => { const xf = finance.expenses.get(x.id); return (
          <div className="list-row" key={x.id}><span className="list-row-main"><strong>{x.title}</strong><span>{x.category ?? 'Uncategorised'}{x.vendor_id ? ' · included in vendor contract' : ''}</span></span>
            <span className="list-row-side"><strong>{money(x.actual_amount ?? x.estimated_amount)}</strong>{xf?.countsInTotals && <StatusBadge status={xf.status} />}</span></div>) })}</div>
      ))}
    </Modal>
  )
}
