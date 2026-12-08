export type Role = 'admin' | 'editor' | 'viewer' | string

export type Member = { email: string; user_id: string; role: Role }

export const EVENT_STATUSES = ['planned', 'in_progress', 'completed', 'cancelled'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]

export type EventRecord = {
  id: string
  name: string
  description: string | null
  event_date: string | null
  start_time: string | null
  end_time: string | null
  venue: string | null
  venue_address: string | null
  budget: number
  notes: string | null
  status: EventStatus
  created_at: string | null
}

/** A booked service (photography, makeup, catering…) and the provider who delivers it. Stored in the `vendors` table. */
export type Vendor = {
  id: string
  /** Legacy single-event link. Kept in sync with `event_ids` when exactly one event is chosen. */
  event_id: string | null
  /** Events this service covers (from the `vendor_events` table). Empty + !all_events = not assigned. */
  event_ids: string[]
  /** True when the service applies to every event (including events added later). */
  all_events: boolean
  name: string
  category: string | null
  contact_person: string | null
  phone: string | null
  email: string | null
  address: string | null
  agreed_amount: number
  payment_due_date: string | null
  notes: string | null
  created_at: string | null
}

export const DELIVERABLE_STATUSES = ['pending', 'in_progress', 'delivered', 'accepted'] as const
export type DeliverableStatus = (typeof DELIVERABLE_STATUSES)[number]

export type VendorDeliverable = {
  id: string
  vendor_id: string
  title: string
  description: string | null
  due_date: string | null
  status: DeliverableStatus
  delivered_at: string | null
  notes: string | null
}

export const PAYMENT_TYPES = ['advance', 'partial', 'final', 'refund', 'other'] as const
export type PaymentType = (typeof PAYMENT_TYPES)[number]

export type Payment = {
  id: string
  vendor_id: string | null
  expense_id: string | null
  amount: number
  date: string
  payment_type: PaymentType
  payment_method: string | null
  payer_name: string | null
  reference_number: string | null
  receipt_path: string | null
  notes: string | null
  created_at: string | null
}

export type ExpensePaymentStatus = 'unpaid' | 'partial' | 'paid'

export type Expense = {
  id: string
  title: string
  category: string | null
  event_id: string | null
  /** Events this expense covers (from `expense_events`). Empty + !all_events = shared / not assigned. */
  event_ids: string[]
  all_events: boolean
  vendor_id: string | null
  estimated_amount: number
  actual_amount: number | null
  expense_date: string | null
  payment_due_date: string | null
  payment_status: ExpensePaymentStatus
  notes: string | null
  receipt_path: string | null
  created_at: string | null
}

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]
export const TASK_STATUSES = ['not_started', 'in_progress', 'completed'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export type Task = {
  id: string
  event_id: string | null
  /** Events this task belongs to (from `task_events`). Empty + !all_events = general task. */
  event_ids: string[]
  all_events: boolean
  title: string
  description: string | null
  priority: TaskPriority
  status: TaskStatus
  due_date: string | null
  completed_at: string | null
  created_at: string | null
}

export type ChecklistItem = {
  id: string
  task_id: string
  title: string
  is_completed: boolean
  sort_order: number
}

export type TaskComment = {
  id: string
  task_id: string
  body: string
  author_email: string | null
  created_at: string | null
}

export const RSVP_STATUSES = ['pending', 'confirmed', 'declined', 'maybe'] as const
export type RsvpStatus = (typeof RSVP_STATUSES)[number]
export const INVITATION_STATUSES = ['not_sent', 'sent'] as const
export type InvitationStatus = (typeof INVITATION_STATUSES)[number]

export type Guest = {
  id: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  family_group: string | null
  /** Whose guest they are: "Dad's side", "Mom's side", "My friend"… Free text, optional. */
  relation: string | null
  /** Needs to be invited in person (rather than by message / card). */
  invite_in_person: boolean
  accompanying_guests: number
  notes: string | null
  rsvp_status: RsvpStatus
  created_at: string | null
}

export type Invitation = {
  id: string
  guest_id: string
  event_id: string
  invitation_status: InvitationStatus
  rsvp_status: RsvpStatus
  attendee_count: number
  dietary_preference: string | null
  special_requirements: string | null
  invitation_sent_date: string | null
}

export type WeddingSettings = {
  wedding_name: string
  currency: string
  total_budget: number | null
  notify_tasks: boolean
  notify_payments: boolean
  notify_deliverables: boolean
  reminder_days: number
}

export type CategoryBudget = { category: string; amount: number }

export type VendorDocument = {
  id: string
  vendor_id: string
  name: string
  file_path: string
  created_at: string | null
}

export type WeddingData = {
  events: EventRecord[]
  vendors: Vendor[]
  deliverables: VendorDeliverable[]
  payments: Payment[]
  expenses: Expense[]
  tasks: Task[]
  checklist: ChecklistItem[]
  guests: Guest[]
  invitations: Invitation[]
  categoryBudgets: CategoryBudget[]
  settings: WeddingSettings
}
