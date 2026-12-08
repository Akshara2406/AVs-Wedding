import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from './utils/csv'
import { guestKey, parseGuestCsv } from '../features/guests/guestService'
import { toTask, toGuest } from './normalize'
import { guestStats, taskStats, effectiveEventStatus } from './stats'
import { addDaysISO, daysUntil, toISODate } from './utils/format'
import { parseAmount, requireAmount, optionalEmail, ValidationError } from './validations'
import type { EventRecord, Guest, Invitation, Task } from '../types'

const ev = (id: string, name: string, date: string | null = null, status: EventRecord['status'] = 'planned'): EventRecord => ({ id, name, description: null, event_date: date, start_time: null, end_time: null, venue: null, venue_address: null, budget: 0, notes: null, status, created_at: null })

describe('csv', () => {
  it('parses quotes, commas, newlines and CRLF', () => {
    expect(parseCsv('a,b\r\n"x, y","he said ""hi"""\n"line1\nline2",z')).toEqual([['a', 'b'], ['x, y', 'he said "hi"'], ['line1\nline2', 'z']])
  })
  it('round-trips through toCsv', () => {
    const rows = [['a,b', 'c"d', 'e\nf']]
    expect(parseCsv(toCsv(['h1', 'h2', 'h3'], rows))[1]).toEqual(rows[0].map(String))
  })
  it('neutralises spreadsheet formulas but keeps negative numbers', () => {
    expect(toCsv(['x'], [['=HYPERLINK("x")'], [-5], ['@cmd']])).toBe('x\r\n"\'=HYPERLINK(""x"")"\r\n-5\r\n\'@cmd')
  })
})

describe('guest import', () => {
  const events = [ev('e1', 'Engagement'), ev('e2', 'Marriage')]
  const existing = [{ id: 'g', name: 'Old Guest', relation: null, address: null, phone: null } as Guest]
  const csv = 'Name,Phone,Location,Relation,Accompanying guests,Events,RSVP\nPriya,+91 98765 43210,Chennai,Mom\'s side,2,Engagement,confirmed\nPriya,,Chennai,Mom\'s side,2,Marriage,\n,,,,,,\nBad Phone,abc,,,,Engagement,\nOld Guest,,,,,Marriage,\nRavi,,,,x,Unknown Event,'
  const rows = parseGuestCsv(csv, events, existing)
  it('matches events by name and keeps rsvp', () => {
    expect(rows[0].eventIds).toEqual(['e1', 'e2'])  // second Priya row (same name + side + location) merged in
    expect(rows[0].values.rsvp_status).toBe('confirmed')
    expect(rows[0].error).toBeNull()
  })
  it('merges the same person, flags invalid phones and bad counts', () => {
    const by = (n: string) => rows.find((r) => r.values.name === n)!
    expect(rows.filter((r) => r.values.name === 'Priya').map((r) => r.duplicate)).toEqual([false, true])
    expect(by('Bad Phone').error).toBeTruthy()
    expect(by('Old Guest').matchId).toBe('g')
    expect(by('Ravi').error).toMatch(/whole numbers/)
    expect(by('Ravi').unknownEvents).toEqual(['Unknown Event'])
  })
  it('requires a Name column', () => {
    expect(() => parseGuestCsv('Phone\n123', events, [])).toThrow(/Name/)
  })
})

describe('guest statistics', () => {
  const guests = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id } as Guest))
  const inv = (guest_id: string, event_id: string, rsvp_status: Invitation['rsvp_status'], attendee_count = 1): Invitation => ({ id: guest_id + event_id, guest_id, event_id, invitation_status: 'sent', rsvp_status, attendee_count, dietary_preference: null, special_requirements: null, invitation_sent_date: null })
  const invitations = [inv('a', 'e1', 'confirmed', 3), inv('a', 'e2', 'confirmed', 2), inv('b', 'e1', 'declined'), inv('c', 'e2', 'pending')]
  const s = guestStats(guests, invitations, [ev('e1', 'E1'), ev('e2', 'E2')])
  it('counts unique guests by outcome and never assumes everyone is invited everywhere', () => {
    expect([s.invited, s.confirmed, s.declined, s.awaiting, s.notInvited]).toEqual([3, 1, 1, 1, 1])
    expect(s.expectedAttendees).toBe(3)
  })
  it('breaks down by event', () => {
    expect(s.byEvent[0]).toMatchObject({ eventId: 'e1', invited: 2, confirmed: 1, declined: 1, attendees: 3 })
    expect(s.byEvent[1]).toMatchObject({ eventId: 'e2', invited: 2, confirmed: 1, awaiting: 1, attendees: 2 })
  })
})

describe('tasks and events', () => {
  const t = (id: string, status: Task['status'], due: string | null): Task => ({ id, event_id: null, event_ids: [], all_events: false, title: id, description: null, priority: 'medium', status, due_date: due, completed_at: null, created_at: null })
  it('buckets tasks and computes progress', () => {
    const today = '2026-06-10'
    const s = taskStats([t('a', 'not_started', '2026-06-01'), t('b', 'in_progress', today), t('c', 'not_started', '2026-06-15'), t('d', 'completed', '2026-06-01'), t('e', 'not_started', null)], today)
    expect([s.overdue.length, s.today.length, s.upcoming.length, s.completed, s.pending, s.progress]).toEqual([1, 1, 1, 1, 4, 20])
  })
  it('tolerates legacy task values', () => {
    expect(toTask({ id: '1', title: 'x', status: 'done' }).status).toBe('completed')
    expect(toTask({ id: '1', title: 'x', is_completed: true }).status).toBe('completed')
    expect(toTask({ id: '1', title: 'x', status: 'In Progress', priority: 'URGENT' })).toMatchObject({ status: 'in_progress', priority: 'urgent' })
    expect(toGuest({ id: '1', full_name: 'Z', group_name: 'G' })).toMatchObject({ name: 'Z', family_group: 'G' })
  })
  it('treats past events as completed unless cancelled', () => {
    expect(effectiveEventStatus(ev('1', 'x', '2026-01-01'), '2026-06-01')).toBe('completed')
    expect(effectiveEventStatus(ev('1', 'x', '2026-01-01', 'cancelled'), '2026-06-01')).toBe('cancelled')
    expect(effectiveEventStatus(ev('1', 'x', '2026-09-01'), '2026-06-01')).toBe('planned')
  })
})

describe('helpers', () => {
  it('date helpers are timezone safe', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(addDaysISO('2026-02-27', 3)).toBe('2026-03-02')
    expect(daysUntil('2026-06-12', '2026-06-10')).toBe(2)
  })
  it('validates amounts and emails', () => {
    expect(parseAmount('1,25,000')).toBe(125000)
    expect(Number.isNaN(parseAmount('abc'))).toBe(true)
    expect(() => requireAmount('-1', 'x')).toThrow(ValidationError)
    expect(requireAmount('', 'x', { allowEmpty: true })).toBeNull()
    expect(() => optionalEmail('nope')).toThrow(ValidationError)
    expect(optionalEmail(' a@b.co ')).toBe('a@b.co')
  })
})

describe('guest relation / side', () => {
  it('reads the relation from older and newer column names', () => {
    expect(toGuest({ id: '1', name: 'A', relation: "Mom's side" }).relation).toBe("Mom's side")
    expect(toGuest({ id: '2', name: 'B', side: 'My friend' }).relation).toBe('My friend')
    expect(toGuest({ id: '3', name: 'C' }).relation).toBeNull()
  })
})

describe('guest identity', () => {
  it('treats name + side + location as the same person, ignoring case and spacing', () => {
    expect(guestKey(' Priya  Sharma ', "Mom's side", 'Chennai')).toBe(guestKey('priya sharma', "mom's side", ' chennai'))
    expect(guestKey('Priya', "Mom's side", null)).not.toBe(guestKey('Priya', "Dad's side", null))
    expect(guestKey('Priya', null, null)).toBe(guestKey('PRIYA', '', ''))
  })
})
