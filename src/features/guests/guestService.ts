import { deleteRow, insertRow, insertRows, updateRow } from '../../lib/api'
import { downloadCsv, parseCsv } from '../../lib/utils/csv'
import { label } from '../../lib/constants'
import { guestStats } from '../../lib/stats'
import { nullable, optionalEmail, optionalPhone, requireText, ValidationError } from '../../lib/validations'
import {
  INVITATION_STATUSES, RSVP_STATUSES, type EventRecord, type Guest, type Invitation,
  type InvitationStatus, type RsvpStatus,
} from '../../types'

export type GuestFormValues = {
  name: string; phone: string; email: string; address: string; family_group: string; relation: string
  accompanying_guests: string; notes: string; rsvp_status: RsvpStatus
}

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

export async function saveGuest(id: string | null, v: GuestFormValues, drafts: InviteDraft[]) {
  const accompanying = toCount(v.accompanying_guests, 0)
  const payload = {
    name: requireText(v.name, "Please enter the guest's name."),
    phone: optionalPhone(v.phone),
    email: optionalEmail(v.email),
    address: nullable(v.address),
    family_group: nullable(v.family_group),
    relation: nullable(v.relation),
    accompanying_guests: accompanying,
    notes: nullable(v.notes),
    rsvp_status: v.rsvp_status,
  }
  // validate all invitations before writing anything
  const prepared = drafts.map((d) => ({ d, count: toCount(d.attendee_count, 1 + accompanying) }))

  let guestId = id
  if (id) await updateRow('guests', id, payload)
  else guestId = String((await insertRow('guests', payload)).id)

  for (const { d, count } of prepared) {
    const row = {
      guest_id: guestId, event_id: d.event_id,
      invitation_status: d.invitation_status, rsvp_status: d.rsvp_status, attendee_count: count,
      dietary_preference: nullable(d.dietary_preference), special_requirements: nullable(d.special_requirements),
      invitation_sent_date: d.invitation_status === 'sent' ? (d.invitation_sent_date || new Date().toISOString().slice(0, 10)) : (d.invitation_sent_date || null),
    }
    if (d.invited && d.id) await updateRow('guest_event_invitations', d.id, row)
    else if (d.invited) await insertRow('guest_event_invitations', row)
    else if (d.id) await deleteRow('guest_event_invitations', d.id)
  }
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

export const GUEST_CSV_HEADERS = ['Name', 'Phone', 'Email', 'Address', 'Family/Group', 'Relation / side', 'Accompanying guests', 'Notes', 'RSVP', 'Events']

export function downloadTemplate() {
  downloadCsv('guest-import-template.csv', GUEST_CSV_HEADERS, [
    ['Priya Sharma', '+91 98765 43210', 'priya@example.com', 'Chennai', 'Sharma family', "Mom's side", 2, 'Vegetarian', 'pending', 'Engagement; Marriage'],
  ])
}

export function exportGuests(guests: Guest[], invitations: Invitation[], events: EventRecord[]) {
  const evName = new Map(events.map((e) => [e.id, e.name]))
  const rows = guests.map((g) => {
    const inv = invitations.filter((i) => i.guest_id === g.id)
    return [g.name, g.phone, g.email, g.address, g.family_group, g.relation, g.accompanying_guests, g.notes,
      inv.length ? (inv.some((i) => i.rsvp_status === 'confirmed') ? 'confirmed' : inv.every((i) => i.rsvp_status === 'declined') ? 'declined' : 'pending') : g.rsvp_status,
      inv.map((i) => evName.get(i.event_id)).filter(Boolean).join('; ')]
  })
  downloadCsv('guest-list.csv', GUEST_CSV_HEADERS, rows)
}

export function exportInvitations(guests: Guest[], invitations: Invitation[], events: EventRecord[]) {
  const g = new Map(guests.map((x) => [x.id, x])), e = new Map(events.map((x) => [x.id, x.name]))
  downloadCsv('invitations.csv',
    ['Guest', 'Family/Group', 'Relation / side', 'Event', 'Invitation', 'Sent date', 'RSVP', 'Attendees', 'Dietary', 'Special requirements'],
    invitations.map((i) => [g.get(i.guest_id)?.name, g.get(i.guest_id)?.family_group, g.get(i.guest_id)?.relation, e.get(i.event_id), label(i.invitation_status), i.invitation_sent_date, label(i.rsvp_status), i.attendee_count, i.dietary_preference, i.special_requirements]))
}

export type ImportRow = {
  line: number
  values: GuestFormValues
  eventIds: string[]
  unknownEvents: string[]
  error: string | null
  duplicate: boolean
}

const HEADER_ALIASES: Record<string, string[]> = {
  name: ['name', 'guest', 'guest name', 'full name'],
  phone: ['phone', 'mobile', 'phone number', 'contact'],
  email: ['email', 'e-mail', 'email address'],
  address: ['address', 'city'],
  family_group: ['family/group', 'family', 'group', 'family group', 'family name'],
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

  const seen = new Set(existing.flatMap((g) => [g.email?.toLowerCase(), g.phone?.replace(/\D/g, ''), g.name.toLowerCase()]).filter(Boolean) as string[])
  const byName = new Map(events.map((e) => [e.name.toLowerCase(), e.id]))
  const get = (r: string[], key: string) => (col(key) >= 0 ? (r[col(key)] ?? '').trim() : '')

  return table.slice(1).map((r, idx) => {
    const rsvpRaw = get(r, 'rsvp_status').toLowerCase()
    const values: GuestFormValues = {
      name: get(r, 'name'), phone: get(r, 'phone'), email: get(r, 'email'), address: get(r, 'address'),
      family_group: get(r, 'family_group'), relation: get(r, 'relation'), accompanying_guests: get(r, 'accompanying_guests'), notes: get(r, 'notes'),
      rsvp_status: (RSVP_STATUSES as readonly string[]).includes(rsvpRaw) ? (rsvpRaw as RsvpStatus) : 'pending',
    }
    const names = get(r, 'events').split(/[;|]/).map((s) => s.trim()).filter(Boolean)
    const eventIds: string[] = [], unknownEvents: string[] = []
    for (const n of names) { const id = byName.get(n.toLowerCase()); if (id) eventIds.push(id); else unknownEvents.push(n) }

    let error: string | null = null
    try { optionalEmail(values.email); optionalPhone(values.phone); requireText(values.name, 'Name is missing.'); toCount(values.accompanying_guests, 0) }
    catch (e) { error = e instanceof Error ? e.message : 'Invalid row' }

    const keys = [values.email.toLowerCase(), values.phone.replace(/\D/g, ''), values.name.toLowerCase()].filter(Boolean)
    const duplicate = keys.some((k) => seen.has(k))
    keys.forEach((k) => seen.add(k))
    return { line: idx + 2, values, eventIds, unknownEvents, error, duplicate }
  })
}

export async function importGuests(rows: ImportRow[]) {
  const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))
  let created = 0
  for (const part of chunk(rows, 200)) {
    const inserted = await insertRows('guests', part.map((r) => ({
      name: r.values.name.trim(), phone: nullable(r.values.phone), email: nullable(r.values.email), address: nullable(r.values.address),
      family_group: nullable(r.values.family_group), relation: nullable(r.values.relation), accompanying_guests: toCount(r.values.accompanying_guests, 0),
      notes: nullable(r.values.notes), rsvp_status: r.values.rsvp_status,
    })))
    created += inserted.length
    const invites = inserted.flatMap((g, i) => part[i].eventIds.map((event_id) => ({
      guest_id: g.id, event_id, invitation_status: 'not_sent', rsvp_status: part[i].values.rsvp_status,
      attendee_count: 1 + toCount(part[i].values.accompanying_guests, 0),
    })))
    await insertRows('guest_event_invitations', invites)
  }
  return created
}

export { guestStats, INVITATION_STATUSES }
