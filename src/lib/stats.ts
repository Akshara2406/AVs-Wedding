import { daysUntil, todayISO } from './utils/format'
import type { ChecklistItem, EventRecord, Guest, Invitation, Task } from '../types'

export type EffectiveEventStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled'

/** A past-dated event that was not cancelled is treated as completed automatically. */
export function effectiveEventStatus(e: EventRecord, today = todayISO()): EffectiveEventStatus {
  if (e.status === 'cancelled' || e.status === 'completed') return e.status
  if (e.event_date && e.event_date < today) return 'completed'
  return e.status
}

export const isUpcomingEvent = (e: EventRecord, today = todayISO()) => {
  const s = effectiveEventStatus(e, today)
  return s !== 'completed' && s !== 'cancelled'
}

export type TaskStats = {
  total: number; completed: number; inProgress: number; notStarted: number; pending: number
  overdue: Task[]; today: Task[]; upcoming: Task[]; progress: number
}

export function taskStats(tasks: Task[], today = todayISO(), horizonDays = 14): TaskStats {
  const open = tasks.filter((t) => t.status !== 'completed')
  const withDue = (t: Task) => t.due_date
  const overdue = open.filter((t) => withDue(t) && t.due_date! < today)
  const dueToday = open.filter((t) => t.due_date === today)
  const upcoming = open
    .filter((t) => t.due_date && t.due_date > today && (daysUntil(t.due_date, today) ?? 99) <= horizonDays)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))
  const completed = tasks.length - open.length
  return {
    total: tasks.length, completed, pending: open.length,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    notStarted: tasks.filter((t) => t.status === 'not_started').length,
    overdue, today: dueToday, upcoming,
    progress: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
  }
}

export const checklistProgress = (items: ChecklistItem[]) => ({
  total: items.length,
  done: items.filter((i) => i.is_completed).length,
})

export type GuestStats = {
  totalGuests: number
  invited: number
  confirmed: number
  declined: number
  awaiting: number
  expectedAttendees: number
  byEvent: { eventId: string; invited: number; confirmed: number; declined: number; awaiting: number; attendees: number; sent: number }[]
  notInvited: number
}

export function guestStats(guests: Guest[], invitations: Invitation[], events: EventRecord[]): GuestStats {
  const byGuest = new Map<string, Invitation[]>()
  for (const inv of invitations) {
    const list = byGuest.get(inv.guest_id) ?? []
    list.push(inv)
    byGuest.set(inv.guest_id, list)
  }
  let confirmed = 0, declined = 0, awaiting = 0, expected = 0
  for (const g of guests) {
    const list = byGuest.get(g.id)
    if (!list?.length) continue
    const yes = list.filter((i) => i.rsvp_status === 'confirmed')
    if (yes.length) {
      confirmed++
      expected += Math.max(...yes.map((i) => i.attendee_count))
    } else if (list.every((i) => i.rsvp_status === 'declined')) declined++
    else awaiting++
  }
  const invited = [...byGuest.keys()].filter((id) => guests.some((g) => g.id === id)).length
  return {
    totalGuests: guests.length, invited, confirmed, declined, awaiting, expectedAttendees: expected,
    notInvited: guests.length - invited,
    byEvent: events.map((e) => {
      const list = invitations.filter((i) => i.event_id === e.id)
      const yes = list.filter((i) => i.rsvp_status === 'confirmed')
      return {
        eventId: e.id,
        invited: list.length,
        confirmed: yes.length,
        declined: list.filter((i) => i.rsvp_status === 'declined').length,
        awaiting: list.filter((i) => i.rsvp_status === 'pending' || i.rsvp_status === 'maybe').length,
        attendees: yes.reduce((s, i) => s + i.attendee_count, 0),
        sent: list.filter((i) => i.invitation_status === 'sent').length,
      }
    }),
  }
}
