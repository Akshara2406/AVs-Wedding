import {
  DELIVERABLE_STATUSES, EVENT_STATUSES, INVITATION_STATUSES, PAYMENT_TYPES,
  RSVP_STATUSES, TASK_PRIORITIES, TASK_STATUSES,
} from '../types'
import type {
  ChecklistItem, EventRecord, Expense, ExpensePaymentStatus, Guest, Invitation, Payment,
  Task, TaskComment, Vendor, VendorDeliverable, VendorDocument, WeddingSettings,
} from '../types'

type Row = Record<string, unknown>

const str = (v: unknown): string | null => {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  return s === '' ? null : s
}
const num = (v: unknown, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}
const first = (r: Row, ...keys: string[]) => {
  for (const k of keys) if (r[k] !== undefined && r[k] !== null) return r[k]
  return null
}
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => {
  const s = String(v ?? '').toLowerCase().trim().replace(/[\s-]+/g, '_')
  return (list as readonly string[]).includes(s) ? (s as T) : fallback
}
const dateOnly = (v: unknown) => {
  const s = str(v)
  return s ? s.slice(0, 10) : null
}

export const toEvent = (r: Row): EventRecord => ({
  id: String(r.id),
  name: String(r.name ?? 'Untitled event'),
  description: str(r.description),
  event_date: dateOnly(r.event_date),
  start_time: str(r.start_time),
  end_time: str(r.end_time),
  venue: str(r.venue),
  venue_address: str(r.venue_address),
  budget: num(r.budget),
  notes: str(r.notes),
  status: oneOf(EVENT_STATUSES, r.status, 'planned'),
  created_at: str(r.created_at),
})

export const toVendor = (r: Row, links: Map<string, string[]> = new Map()): Vendor => {
  const id = String(r.id)
  const legacy = str(r.event_id)
  const linked = links.get(id) ?? []
  const event_ids = linked.length ? linked : legacy ? [legacy] : []
  return {
  id,
  event_id: legacy,
  event_ids,
  all_events: r.all_events === true,
  name: String(r.name ?? 'Unnamed service'),
  category: str(r.category),
  contact_person: str(r.contact_person),
  phone: str(r.phone),
  email: str(r.email),
  address: str(r.address),
  agreed_amount: num(r.agreed_amount),
  payment_due_date: dateOnly(r.payment_due_date),
  notes: str(r.notes),
  created_at: str(r.created_at),
  }
}

export const toDeliverable = (r: Row): VendorDeliverable => ({
  id: String(r.id),
  vendor_id: String(r.vendor_id),
  title: String(r.title ?? ''),
  description: str(r.description),
  due_date: dateOnly(r.due_date),
  status: oneOf(DELIVERABLE_STATUSES, r.status, 'pending'),
  delivered_at: dateOnly(first(r, 'delivered_at', 'completed_at')),
  notes: str(r.notes),
})

export const toPayment = (r: Row): Payment => ({
  id: String(r.id),
  vendor_id: str(r.vendor_id),
  expense_id: str(r.expense_id),
  amount: num(r.amount),
  date: dateOnly(first(r, 'payment_date', 'date', 'paid_on', 'paid_at')) ?? '',
  payment_type: oneOf(PAYMENT_TYPES, r.payment_type, 'other'),
  payment_method: str(r.payment_method),
  payer_name: str(r.payer_name),
  reference_number: str(r.reference_number),
  receipt_path: str(r.receipt_path),
  notes: str(r.notes),
  created_at: str(r.created_at),
})

export const toExpense = (r: Row, links: Map<string, string[]> = new Map()): Expense => {
  const actual = first(r, 'actual_amount', 'amount')
  const id = String(r.id)
  const legacy = str(r.event_id)
  const linked = links.get(id) ?? []
  return {
    id,
    title: String(first(r, 'title', 'description', 'name') ?? 'Untitled expense'),
    category: str(r.category),
    event_id: legacy,
    event_ids: linked.length ? linked : legacy ? [legacy] : [],
    all_events: r.all_events === true,
    vendor_id: str(r.vendor_id),
    estimated_amount: num(first(r, 'estimated_amount', 'estimated')),
    actual_amount: actual === null ? null : num(actual),
    expense_date: dateOnly(first(r, 'expense_date', 'date')),
    payment_due_date: dateOnly(r.payment_due_date),
    payment_status: oneOf<ExpensePaymentStatus>(['unpaid', 'partial', 'paid'], r.payment_status, 'unpaid'),
    notes: str(r.notes),
    receipt_path: str(r.receipt_path),
    created_at: str(r.created_at),
  }
}

export const toTask = (r: Row, links: Map<string, string[]> = new Map()): Task => {
  const id = String(r.id)
  const legacy = str(r.event_id)
  const linked = links.get(id) ?? []
  const rawStatus = String(first(r, 'status') ?? '').toLowerCase()
  const doneFlag = r.is_completed === true || r.completed === true || r.is_done === true
  let status = oneOf(TASK_STATUSES, rawStatus, 'not_started')
  if (['done', 'complete', 'finished'].includes(rawStatus) || doneFlag) status = 'completed'
  if (['doing', 'started', 'inprogress'].includes(rawStatus)) status = 'in_progress'
  return {
    id,
    event_id: legacy,
    event_ids: linked.length ? linked : legacy ? [legacy] : [],
    all_events: r.all_events === true,
    title: String(r.title ?? 'Untitled task'),
    description: str(r.description),
    priority: oneOf(TASK_PRIORITIES, r.priority, 'medium'),
    status,
    due_date: dateOnly(first(r, 'due_date', 'deadline')),
    completed_at: str(r.completed_at),
    created_at: str(r.created_at),
  }
}

export const toChecklistItem = (r: Row): ChecklistItem => ({
  id: String(r.id),
  task_id: String(r.task_id),
  title: String(first(r, 'title', 'text', 'label', 'name', 'item') ?? ''),
  is_completed: first(r, 'is_completed', 'completed', 'is_done', 'done') === true,
  sort_order: num(r.sort_order),
})

export const toComment = (r: Row): TaskComment => ({
  id: String(r.id),
  task_id: String(r.task_id),
  body: String(first(r, 'body', 'comment', 'content', 'text', 'message') ?? ''),
  author_email: str(first(r, 'author_email', 'email', 'created_by_email')),
  created_at: str(r.created_at),
})

export const toGuest = (r: Row): Guest => ({
  id: String(r.id),
  name: String(first(r, 'name', 'full_name', 'guest_name') ?? 'Unnamed guest'),
  phone: str(r.phone),
  email: str(r.email),
  address: str(r.address),
  family_group: str(first(r, 'family_group', 'group_name', 'family_name', 'family')),
  relation: str(first(r, 'relation', 'side', 'relationship')),
  invite_in_person: first(r, 'invite_in_person', 'in_person') === true,
  accompanying_guests: Math.max(0, Math.trunc(num(first(r, 'accompanying_guests', 'plus_ones', 'companions')))),
  notes: str(r.notes),
  rsvp_status: oneOf(RSVP_STATUSES, r.rsvp_status, 'pending'),
  created_at: str(r.created_at),
})

export const toInvitation = (r: Row): Invitation => ({
  id: String(r.id),
  guest_id: String(r.guest_id),
  event_id: String(r.event_id),
  invitation_status: oneOf(INVITATION_STATUSES, first(r, 'invitation_status', 'status'), 'not_sent'),
  rsvp_status: oneOf(RSVP_STATUSES, r.rsvp_status, 'pending'),
  attendee_count: Math.max(0, Math.trunc(num(first(r, 'attendee_count', 'attendees', 'party_size'), 1))),
  dietary_preference: str(first(r, 'dietary_preference', 'dietary_preferences')),
  special_requirements: str(r.special_requirements),
  invitation_sent_date: dateOnly(first(r, 'invitation_sent_date', 'sent_at', 'invitation_sent_at')),
})

export const toVendorDocument = (r: Row): VendorDocument => ({
  id: String(r.id),
  vendor_id: String(r.vendor_id),
  name: String(r.name ?? 'Document'),
  file_path: String(r.file_path ?? ''),
  created_at: str(r.created_at),
})

export const defaultSettings: WeddingSettings = {
  wedding_name: "AV's Wedding",
  currency: 'INR',
  total_budget: null,
  notify_tasks: true,
  notify_payments: true,
  notify_deliverables: true,
  reminder_days: 7,
}

export const toSettings = (r: Row | null): WeddingSettings => {
  if (!r) return defaultSettings
  return {
    wedding_name: str(r.wedding_name) ?? defaultSettings.wedding_name,
    currency: str(r.currency) ?? 'INR',
    total_budget: r.total_budget === null || r.total_budget === undefined ? null : num(r.total_budget),
    notify_tasks: r.notify_tasks !== false,
    notify_payments: r.notify_payments !== false,
    notify_deliverables: r.notify_deliverables !== false,
    reminder_days: Math.max(1, Math.trunc(num(r.reminder_days, 7))),
  }
}
