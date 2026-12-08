import { useState } from 'react'
import { serviceInEvent } from '../../lib/eventLinks'
import { CalendarDays, Plus, RefreshCw } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useConfirm } from '../../hooks/uiContext'
import type { EventRecord } from '../../types'
import EventCard from './EventCard'
import EventDetails from './EventDetails'
import EventForm from './EventForm'
import { deleteEvent, saveEvent, type EventFormValues } from './eventService'
import './events.css'

export default function EventsPage() {
  const { canEdit } = useAuth()
  const { data, finance, loading, loaded, error, reload } = useWedding()
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<EventRecord | null | undefined>(undefined)

  const selected = data.events.find((e) => e.id === selectedId) ?? null

  const save = async (values: EventFormValues) => {
    const ok = await run(() => saveEvent(editing?.id ?? null, values), editing ? 'Event updated.' : 'Event created.')
    if (ok) setEditing(undefined)
  }

  const remove = async (event: EventRecord) => {
    const linked = data.vendors.filter((v) => serviceInEvent(v, event.id, data.events)).length + data.tasks.filter((t) => serviceInEvent(t, event.id, data.events)).length +
      data.expenses.filter((x) => x.event_id === event.id).length + data.invitations.filter((i) => i.event_id === event.id).length
    const ok = await confirm({
      title: `Delete "${event.name}"?`, danger: true, confirmLabel: 'Delete event',
      message: linked
        ? `This removes the event. ${linked} linked service, task, expense and invitation record(s) will be kept where possible (unlinked from this event) — guest invitations to this event are removed. This cannot be undone.`
        : 'This event has no linked records. This cannot be undone.',
    })
    if (ok && (await run(() => deleteEvent(event.id), 'Event deleted.'))) setSelectedId(null)
  }

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading your celebrations…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  return (
    <div className="page">
      <PageHeader eyebrow="THE DAYS WE'LL REMEMBER" title="Event management"
        lede="Keep each celebration's schedule, venue, budget and planning information organised."
        actions={<>
          <button className="icon-btn" type="button" onClick={() => void reload()} disabled={loading} aria-label="Refresh events"><RefreshCw size={17} /></button>
          {canEdit && <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add event</button>}
        </>} />

      {data.events.length === 0 ? (
        <EmptyState icon={<CalendarDays size={26} />} title="No events yet" action={canEdit ? <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add your first event</button> : undefined}>
          Add the Engagement, Marriage and Reception events to start planning.
        </EmptyState>
      ) : (
        <div className="events-grid">
          {data.events.map((event) => {
            const tasks = data.tasks.filter((t) => serviceInEvent(t, event.id, data.events))
            return (
              <EventCard key={event.id} event={event} canEdit={canEdit} busy={busy}
                finance={finance.byEvent.find((f) => f.eventId === event.id)}
                tasks={{ total: tasks.length, done: tasks.filter((t) => t.status === 'completed').length }}
                guests={data.invitations.filter((i) => i.event_id === event.id && i.rsvp_status === 'confirmed').length}
                onView={() => setSelectedId(event.id)} onEdit={() => setEditing(event)} onDelete={() => void remove(event)} />
            )
          })}
        </div>
      )}

      {selected && editing === undefined && (
        <EventDetails event={selected} canEdit={canEdit} onClose={() => setSelectedId(null)} onEdit={() => setEditing(selected)} />
      )}
      {editing !== undefined && <EventForm event={editing} saving={busy} onClose={() => setEditing(undefined)} onSave={save} />}
    </div>
  )
}
