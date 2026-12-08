/** Columns the app reads/writes. Used by the Settings → Database check and documented in the README. */
export const EXPECTED_SCHEMA: Record<string, string[]> = {
  events: ['id', 'name', 'description', 'event_date', 'start_time', 'end_time', 'venue', 'venue_address', 'budget', 'status', 'notes', 'created_at'],
  vendors: ['id', 'event_id', 'name', 'category', 'contact_person', 'phone', 'email', 'address', 'agreed_amount', 'payment_due_date', 'notes', 'created_at', 'all_events'],
  vendor_events: ['vendor_id', 'event_id'],
  task_events: ['task_id', 'event_id'],
  expense_events: ['expense_id', 'event_id'],
  vendor_deliverables: ['id', 'vendor_id', 'title', 'description', 'due_date', 'status', 'delivered_at', 'notes'],
  vendor_documents: ['id', 'vendor_id', 'name', 'file_path', 'created_at'],
  payments: ['id', 'vendor_id', 'expense_id', 'amount', 'payment_date', 'payment_type', 'payment_method', 'payer_name', 'reference_number', 'receipt_path', 'notes', 'created_at'],
  expenses: ['id', 'title', 'category', 'event_id', 'vendor_id', 'estimated_amount', 'actual_amount', 'expense_date', 'payment_due_date', 'payment_status', 'notes', 'receipt_path', 'created_at', 'all_events'],
  tasks: ['id', 'event_id', 'title', 'description', 'priority', 'status', 'due_date', 'completed_at', 'created_at', 'all_events'],
  task_checklist_items: ['id', 'task_id', 'title', 'is_completed', 'sort_order'],
  task_comments: ['id', 'task_id', 'body', 'author_email', 'created_at'],
  guests: ['id', 'name', 'phone', 'email', 'address', 'family_group', 'relation', 'invite_in_person', 'accompanying_guests', 'notes', 'rsvp_status', 'created_at'],
  guest_event_invitations: ['id', 'guest_id', 'event_id', 'invitation_status', 'rsvp_status', 'attendee_count', 'dietary_preference', 'special_requirements', 'invitation_sent_date'],
  wedding_settings: ['id', 'wedding_name', 'currency', 'total_budget', 'notify_tasks', 'notify_payments', 'notify_deliverables', 'reminder_days'],
  category_budgets: ['category', 'amount'],
  wedding_members: ['email', 'user_id', 'role'],
  access_requests: ['id', 'email', 'requested_by', 'status'],
}

export const EXPORT_TABLES = [
  'events', 'vendors', 'vendor_events', 'task_events', 'expense_events', 'vendor_deliverables', 'payments', 'expenses', 'tasks', 'task_checklist_items',
  'task_comments', 'guests', 'guest_event_invitations', 'category_budgets',
] as const
