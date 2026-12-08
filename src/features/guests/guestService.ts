import { deleteRow, insertRow, insertRows, updateRow } from '../../lib/api'
import { downloadCsv, parseCsv } from '../../lib/utils/csv'
import { label } from '../../lib/constants'
import { guestStats } from '../../lib/stats'
import { nullable, optionalPhone, requireText, ValidationError } from '../../lib/validations'
import {
  INVITATION_STATUSES, RSVP_STATUSES, type EventRecord, type Guest, type Invitation,
  type InvitationStatus, type RsvpStatus,
} from '../../types'

export type GuestFormValues = {
  name: string; phone: string; address: string; relation: string; invite_in_person: boolean
  accompanying_guests: string; notes: string; rsvp_status: RsvpStatus
}

const norm = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
/** A guest is identified by name + whose side + address (empty values count as "not given"). */
export const guestKey = (name: string, relation?: string | null, address?: string | null) => `${norm(name)}|${norm(relation)}|${norm(address)}`

export type InviteDraft = {
  event_id: string
  id?: string
  invited: boolean
  invitation_status: InvitationStatus
  rsvp_status: RsvpStatus
  attendee_count: string
  dietary_preference: string
  special_requirements: string
  invitation_sent_date: string
}

const toCount = (v: string, fallback: number) => {
  if (v.trim() === '') return fallback
  const n = Number(v)
  if (!Number.isInteger(n) || n < 0 || n > 500) throw new ValidationError('Guest counts must be whole numbers between 0 and 500.')
  return n
}

export type SaveResult = 'created' | 'updated' | 'merged'

/**
 * Saves a guest. A NEW guest with the same name + side + location as an existing one is merged into that
 * guest (its event invitations are added/updated) instead of creating a second entry.
 */
export async function saveGuest(id: string | null, v: GuestFormValues, drafts: InviteDraft[], ctx: { guests: Guest[]; invitations: Invitation[] }): Promise<SaveResult> {
  const accompanying = toCount(v.accompanying_guests, 0)
  const payload = {
    name: requireText(v.name, "Please enter the guest's name."),
    phone: optionalPhone(v.phone),
    address: nullable(v.address),
    relation: nullable(v.relation),
    invite_in_person: v.invite_in_person,
    accompanying_guests: accompanying,
    notes: nullable(v.notes),
    rsvp_status: v.rsvp_status,
  }
  // validate all invitations before writing anything
  const prepared = drafts.map((d) => ({ d, count: toCount(d.attendee_count, 1 + accompanying) }))

  const match = id ? undefined : ctx.guests.find((g) => guestKey(g.name, g.relation, g.address) === guestKey(v.name, v.relation, v.address))
  let guestId = id
  if (match) {
    guestId = match.id
    const patch: Record<string, unknown> = {}
    if (payload.phone) patch.phone = payload.phone
    if (payload.notes) patch.notes = payload.notes
    if (v.invite_in_person) patch.invite_in_person = true
    if (Object.keys(patch).length) await updateRow('guests', match.id, patch)
  } else if (id) await updateRow('guests', id, payload)
  else guestId = String((await insertRow('guests', payload)).id)

  for (const { d, count } of prepared) {
    const invId = d.id ?? ctx.invitations.find((i) => i.guest_id === guestId && i.event_id === d.event_id)?.id
    const row = {
      guest_id: guestId, event_id: d.event_id,
      invitation_status: d.invitation_status, rsvp_status: d.rsvp_status, attendee_count: count,
      dietary_preference: nullable(d.dietary_preference), special_requirements: nullable(d.special_requirements),
      invitation_sent_date: d.invitation_status === 'sent' ? (d.invitation_sent_date || new Date().toISOString().slice(0, 10)) : (d.invitation_sent_date || null),
    }
    if (d.invited && invId) await updateRow('guest_event_invitations', invId, row)
    else if (d.invited) await insertRow('guest_event_invitations', row)
    else if (d.id) await deleteRow('guest_event_invitations', d.id)
  }
  return match ? 'merged' : id ? 'updated' : 'created'
}

/** Groups of guests that share name + side + location (so they are the same person entered twice). */
export function duplicateGroups(guests: Guest[]): Guest[][] {
  const m = new Map<string, Guest[]>()
  for (const g of guests) { const k = guestKey(g.name, g.relation, g.address); m.set(k, [...(m.get(k) ?? []), g]) }
  return [...m.values()].filter((x) => x.length > 1)
}

/** Merges duplicate guests into the first one of each group: their events move over, extra entries are removed. */
export async function mergeDuplicateGuests(guests: Guest[], invitations: Invitation[]) {
  let removed = 0
  for (const group of duplicateGroups(guests)) {
    const [keep, ...rest] = group
    const have = new Set(invitations.filter((i) => i.guest_id === keep.id).map((i) => i.event_id))
    for (const dup of rest) {
      for (const inv of invitations.filter((i) => i.guest_id === dup.id)) {
        if (!have.has(inv.event_id)) { await updateRow('guest_event_invitations', inv.id, { guest_id: keep.id }); have.add(inv.event_id) }
      }
      const patch: Record<string, unknown> = {}
      if (!keep.phone && dup.phone) patch.phone = dup.phone
      if (dup.invite_in_person && !keep.invite_in_person) patch.invite_in_person = true
      if (Object.keys(patch).length) await updateRow('guests', keep.id, patch)
      await deleteRow('guests', dup.id)
      removed += 1
    }
  }
  return removed
}

export const deleteGuest = (id: string) => deleteRow('guests', id)

/** One-tap "invitation sent / not sent" for a single event invitation. */
export async function setInvitationSent(inv: Invitation, sent: boolean) {
  await updateRow('guest_event_invitations', inv.id, {
    invitation_status: sent ? 'sent' : 'not_sent',
    invitation_sent_date: sent ? (inv.invitation_sent_date ?? new Date().toISOString().slice(0, 10)) : null,
  })
}

export async function bulkInvite(guests: Guest[], eventId: string, existing: Invitation[]) {
  const have = new Set(existing.filter((i) => i.event_id === eventId).map((i) => i.guest_id))
  const rows = guests.filter((g) => !have.has(g.id)).map((g) => ({
    guest_id: g.id, event_id: eventId, invitation_status: 'not_sent', rsvp_status: 'pending', attendee_count: 1 + g.accompanying_guests,
  }))
  await insertRows('guest_event_invitations', rows)
  return rows.length
}

// ---------------- CSV ----------------

export const GUEST_CSV_HEADERS = ['Name', 'Contact number', 'Location', 'Relation / side', 'Invite in person', 'Accompanying guests', 'Notes', 'RSVP', 'Events']

export function downloadTemplate() {
  downloadCsv('guest-import-template.csv', GUEST_CSV_HEADERS, [
    ['Priya Sharma', '+91 98765 43210', 'Chennai', "Mom's side", 'yes', 2, 'Vegetarian', 'pending', 'Engagement; Marriage'],
  ])
}

export function exportGuests(guests: Guest[], invitations: Invitation[], events: EventRecord[]) {
  const evName = new Map(events.map((e) => [e.id, e.name]))
  const rows = guests.map((g) => {
    const inv = invitations.filter((i) => i.guest_id === g.id)
    return [g.name, g.phone, g.address, g.relation, g.invite_in_person ? 'yes' : 'no', g.accompanying_guests, g.notes,
      inv.length ? (inv.some((i) => i.rsvp_status === 'confirmed') ? 'confirmed' : inv.every((i) => i.rsvp_status === 'declined') ? 'declined' : 'pending') : g.rsvp_status,
      inv.map((i) => evName.get(i.event_id)).filter(Boolean).join('; ')]
  })
  downloadCsv('guest-list.csv', GUEST_CSV_HEADERS, rows)
}

export function exportInvitations(guests: Guest[], invitations: Invitation[], events: EventRecord[]) {
  const g = new Map(guests.map((x) => [x.id, x])), e = new Map(events.map((x) => [x.id, x.name]))
  downloadCsv('invitations.csv',
    ['Guest', 'Relation / side', 'Invite in person', 'Event', 'Invitation', 'Sent date', 'RSVP', 'Attendees', 'Dietary', 'Special requirements'],
    invitations.map((i) => [g.get(i.guest_id)?.name, g.get(i.guest_id)?.relation, g.get(i.guest_id)?.invite_in_person ? 'yes' : 'no', e.get(i.event_id), label(i.invitation_status), i.invitation_sent_date, label(i.rsvp_status), i.attendee_count, i.dietary_preference, i.special_requirements]))
}

export type ImportRow = {
  line: number
  values: GuestFormValues
  eventIds: string[]
  unknownEvents: string[]
  error: string | null
  /** Same person already earlier in the file: its events were merged into that row and this one is skipped. */
  duplicate: boolean
  /** Same name + side + location as a guest already saved: only the missing events are added to them. */
  matchId: string | null
}

const HEADER_ALIASES: Record<string, string[]> = {
  name: ['name', 'guest', 'guest name', 'full name'],
  phone: ['phone', 'mobile', 'phone number', 'contact'],
  address: ['location', 'address', 'city', 'place', 'town'],
  in_person: ['invite in person', 'in person', 'invite personally', 'personally'],
  relation: ['relation', 'relation / side', 'relation/side', 'side', 'relationship', 'whose guest'],
  accompanying_guests: ['accompanying guests', 'accompanying', 'plus ones', 'plus one', '+1', 'companions'],
  notes: ['notes', 'note', 'remarks'],
  rsvp_status: ['rsvp', 'rsvp status', 'status'],
  events: ['events', 'event', 'invited to'],
}

export function parseGuestCsv(text: string, events: EventRecord[], existing: Guest[]): ImportRow[] {
  const table = parseCsv(text)
  if (table.length < 2) throw new ValidationError('The file has no guest rows. Download the template to see the expected columns.')
  const head = table[0].map((h) => h.trim().toLowerCase())
  const col = (key: string) => head.findIndex((h) => HEADER_ALIASES[key].includes(h))
  if (col('name') < 0) throw new ValidationError('A "Name" column is required. Download the template to see the expected columns.')
  if (table.length > 2001) throw new ValidationError('Please import at most 2,000 guests at a time.')

  const savedByKey = new Map(existing.map((g) => [guestKey(g.name, g.relation, g.address), g.id]))
  const firstInFile = new Map<string, ImportRow>()
  const byName = new Map(events.map((e) => [e.name.toLowerCase(), e.id]))
  const get = (r: string[], key: string) => (col(key) >= 0 ? (r[col(key)] ?? '').trim() : '')

  return table.slice(1).map((r, idx) => {
    const rsvpRaw = get(r, 'rsvp_status').toLowerCase()
    const values: GuestFormValues = {
      name: get(r, 'name'), phone: get(r, 'phone'), address: get(r, 'address'),
      relation: get(r, 'relation'), invite_in_person: /^(y|yes|true|1|in person)$/i.test(get(r, 'in_person')), accompanying_guests: get(r, 'accompanying_guests'), notes: get(r, 'notes'),
      rsvp_status: (RSVP_STATUSES as readonly string[]).includes(rsvpRaw) ? (rsvpRaw as RsvpStatus) : 'pending',
    }
    const names = get(r, 'events').split(/[;|]/).map((s) => s.trim()).filter(Boolean)
    const eventIds: string[] = [], unknownEvents: string[] = []
    for (const n of names) { const id = byName.get(n.toLowerCase()); if (id) eventIds.push(id); else unknownEvents.push(n) }

    let error: string | null = null
    try { optionalPhone(values.phone); requireText(values.name, 'Name is missing.'); toCount(values.accompanying_guests, 0) }
    catch (e) { error = e instanceof Error ? e.message : 'Invalid row' }

    const key = guestKey(values.name, values.relation, values.address)
    const row: ImportRow = { line: idx + 2, values, eventIds, unknownEvents, error, duplicate: false, matchId: error ? null : savedByKey.get(key) ?? null }
    if (!error && !row.matchId) {
      const first = firstInFile.get(key)
      if (first) { first.eventIds = [...new Set([...first.eventIds, ...eventIds])]; row.duplicate = true }
      else firstInFile.set(key, row)
    }
    return row
  })
}

export async function importGuests(rows: ImportRow[], invitations: Invitation[]) {
  const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))
  const usable = rows.filter((r) => !r.error && !r.duplicate)
  const fresh = usable.filter((r) => !r.matchId)
  let created = 0, updated = 0
  for (const part of chunk(fresh, 200)) {
    const inserted = await insertRows('guests', part.map((r) => ({
      name: r.values.name.trim(), phone: nullable(r.values.phone), address: nullable(r.values.address),
      relation: nullable(r.values.relation), invite_in_person: r.values.invite_in_person, accompanying_guests: toCount(r.values.accompanying_guests, 0),
      notes: nullable(r.values.notes), rsvp_status: r.values.rsvp_status,
    })))
    created += inserted.length
    const invites = inserted.flatMap((g, i) => part[i].eventIds.map((event_id) => ({
      guest_id: g.id, event_id, invitation_status: 'not_sent', rsvp_status: part[i].values.rsvp_status,
      attendee_count: 1 + toCount(part[i].values.accompanying_guests, 0),
    })))
    await insertRows('guest_event_invitations', invites)
  }
  // Guests that already exist: add only the events they are not invited to yet.
  const have = new Set(invitations.map((i) => `${i.guest_id}|${i.event_id}`))
  const extra: Record<string, unknown>[] = []
  for (const r of usable.filter((x) => x.matchId)) {
    let added = false
    for (const event_id of r.eventIds) {
      const k = `${r.matchId}|${event_id}`
      if (have.has(k)) continue
      have.add(k); added = true
      extra.push({ guest_id: r.matchId, event_id, invitation_status: 'not_sent', rsvp_status: r.values.rsvp_status, attendee_count: 1 + toCount(r.values.accompanying_guests, 0) })
    }
    if (added) updated += 1
  }
  for (const part of chunk(extra, 200)) await insertRows('guest_event_invitations', part)
  return { created, updated }
}

export { guestStats, INVITATION_STATUSES }
