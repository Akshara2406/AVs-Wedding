import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { label } from '../../lib/constants'
import { EVENT_STATUSES, type EventRecord } from '../../types'
import { emptyEventForm, type EventFormValues } from './eventService'

type Props = { event: EventRecord | null; saving: boolean; onClose: () => void; onSave: (v: EventFormValues) => Promise<void> }

export default function EventForm({ event, saving, onClose, onSave }: Props) {
  const [v, setV] = useState<EventFormValues>(() => event ? {
    name: event.name, description: event.description ?? '', event_date: event.event_date ?? '',
    start_time: event.start_time?.slice(0, 5) ?? '', end_time: event.end_time?.slice(0, 5) ?? '',
    venue: event.venue ?? '', venue_address: event.venue_address ?? '',
    budget: event.budget ? String(event.budget) : '', status: event.status, notes: event.notes ?? '',
  } : emptyEventForm)
  const set = <K extends keyof EventFormValues>(k: K, val: EventFormValues[K]) => setV((c) => ({ ...c, [k]: val }))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v) }

  return (
    <Modal eyebrow="EVENT MANAGEMENT" title={event ? 'Edit celebration' : 'Add a celebration'}
      subtitle={event ? `Update the details for ${event.name}.` : 'Create a new event for your wedding celebrations.'}
      onClose={onClose} locked={saving}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="event-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : event ? 'Save changes' : 'Create event'}</button>
      </>}>
      <form id="event-form" className="form form-grid" onSubmit={submit}>
        <Field label="Event name" required full><input value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Engagement" required maxLength={120} /></Field>
        <Field label="Event date"><input type="date" value={v.event_date} onChange={(e) => set('event_date', e.target.value)} /></Field>
        <Field label="Status"><select value={v.status} onChange={(e) => set('status', e.target.value as EventFormValues['status'])}>{EVENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        <Field label="Start time"><input type="time" value={v.start_time} onChange={(e) => set('start_time', e.target.value)} /></Field>
        <Field label="End time"><input type="time" value={v.end_time} onChange={(e) => set('end_time', e.target.value)} /></Field>
        <Field label="Venue name"><input value={v.venue} onChange={(e) => set('venue', e.target.value)} placeholder="Venue or hall name" /></Field>
        <Field label="Event budget" hint="Counts towards the overall budget unless you set one on the Budget page."><input type="number" inputMode="decimal" min="0" step="1" value={v.budget} onChange={(e) => set('budget', e.target.value)} placeholder="0" /></Field>
        <Field label="Full venue address" full><textarea rows={2} value={v.venue_address} onChange={(e) => set('venue_address', e.target.value)} placeholder="Complete address" /></Field>
        <Field label="Description" full><textarea rows={2} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="What is this celebration about?" /></Field>
        <Field label="Planning notes" full><textarea rows={3} value={v.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Arrangements, requirements, contacts…" /></Field>
      </form>
    </Modal>
  )
}
