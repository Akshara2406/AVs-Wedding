import type { EventRecord } from '../types'

/** Anything that can cover one, several or all events (services, tasks, expenses). */
export type EventLinked = { all_events: boolean; event_ids: string[] }

/** Event ids an item covers. `null` means "not tied to any event". */
export function eventIdsOf(v: EventLinked, events: EventRecord[]): (string | null)[] {
  if (v.all_events) return events.length ? events.map((e) => e.id) : [null]
  const known = v.event_ids.filter((id) => events.some((e) => e.id === id))
  return known.length ? known : [null]
}

export function inEvent(v: EventLinked, eventId: string, events: EventRecord[]) {
  return eventIdsOf(v, events).includes(eventId)
}

/** True when the item is not tied to any event. */
export const isGeneral = (v: EventLinked, events: EventRecord[]) => eventIdsOf(v, events)[0] === null

/** "All events", "Engagement", "Engagement + Marriage", or the general label. */
export function eventsLabel(v: EventLinked, events: EventRecord[], opts: { short?: boolean; general?: string } = {}) {
  if (v.all_events) return 'All events'
  const names = eventIdsOf(v, events).flatMap((id) => (id ? [events.find((e) => e.id === id)?.name ?? ''] : []))
  if (!names.length) return opts.general ?? (opts.short ? 'Shared' : 'Not assigned to an event')
  if (opts.short && names.length > 2) return `${names.length} events`
  return names.join(' + ')
}

// Backwards-compatible names used by the Services screens.
export const serviceEventIds = eventIdsOf
export const serviceInEvent = inEvent
export const serviceEventLabel = (v: EventLinked, events: EventRecord[], short = false) => eventsLabel(v, events, { short })
