import { deleteRow, insertRow, updateRow } from '../../lib/api'
import { amountOrZero, nullable, requireText, ValidationError, validTimeRange } from '../../lib/validations'
import { EVENT_STATUSES, type EventStatus } from '../../types'

export type EventFormValues = {
  name: string
  description: string
  event_date: string
  start_time: string
  end_time: string
  venue: string
  venue_address: string
  budget: string
  status: EventStatus
  notes: string
}

export const emptyEventForm: EventFormValues = {
  name: '', description: '', event_date: '', start_time: '', end_time: '',
  venue: '', venue_address: '', budget: '', status: 'planned', notes: '',
}

export async function saveEvent(id: string | null, v: EventFormValues) {
  const name = requireText(v.name, 'Please enter the event name.')
  const budget = amountOrZero(v.budget)
  if (!Number.isFinite(budget) || budget < 0) throw new ValidationError('Please enter a valid non-negative budget.')
  if (!(EVENT_STATUSES as readonly string[]).includes(v.status)) throw new ValidationError('Choose a valid event status.')
  validTimeRange(v.start_time, v.end_time)

  const payload = {
    name,
    description: nullable(v.description),
    event_date: v.event_date || null,
    start_time: v.start_time || null,
    end_time: v.end_time || null,
    venue: nullable(v.venue),
    venue_address: nullable(v.venue_address),
    budget,
    status: v.status,
    notes: nullable(v.notes),
  }
  if (id) await updateRow('events', id, payload)
  else await insertRow('events', payload)
}

export const deleteEvent = (id: string) => deleteRow('events', id)
