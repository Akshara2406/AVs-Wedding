export const VENDOR_CATEGORIES = [
  'Photography', 'Videography', 'Makeup', 'Catering', 'Decoration', 'Venue',
  'Jewellery', 'Clothing', 'Entertainment', 'Transportation', 'Accommodation', 'Other',
] as const

export const EXPENSE_CATEGORIES = [
  'Venue', 'Catering', 'Photography', 'Makeup', 'Decoration', 'Clothing', 'Jewellery',
  'Transportation', 'Accommodation', 'Gifts', 'Invitations', 'Entertainment', 'Miscellaneous',
] as const

/** Union of vendor + expense categories, used for category budgets and spend breakdowns. */
export const BUDGET_CATEGORIES = [
  'Venue', 'Catering', 'Photography', 'Videography', 'Makeup', 'Decoration', 'Clothing',
  'Jewellery', 'Transportation', 'Accommodation', 'Gifts', 'Invitations', 'Entertainment', 'Miscellaneous',
] as const

export const PAYMENT_METHODS = ['UPI', 'Bank transfer', 'Cash', 'Card', 'Cheque', 'Other'] as const

export const CURRENCIES = [
  { code: 'INR', label: 'Indian Rupee (₹)' },
  { code: 'USD', label: 'US Dollar ($)' },
  { code: 'EUR', label: 'Euro (€)' },
  { code: 'GBP', label: 'Pound Sterling (£)' },
  { code: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'SGD', label: 'Singapore Dollar (S$)' },
  { code: 'AUD', label: 'Australian Dollar (A$)' },
  { code: 'CAD', label: 'Canadian Dollar (C$)' },
] as const

export const LABELS: Record<string, string> = {
  planned: 'Planned', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled',
  pending: 'Pending', delivered: 'Delivered', accepted: 'Accepted',
  not_started: 'Not started', low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent',
  advance: 'Advance', partial: 'Partial', final: 'Final', refund: 'Refund', other: 'Other',
  unpaid: 'Unpaid', paid: 'Paid',
  confirmed: 'Confirmed', declined: 'Declined', maybe: 'Maybe',
  not_sent: 'Not sent', sent: 'Sent',
}

export const label = (value: string | null | undefined) =>
  value ? LABELS[value] ?? value.replace(/_/g, ' ') : ''

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'events', label: 'Events' },
  { id: 'vendors', label: 'Services' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'guests', label: 'Guests' },
  { id: 'budget', label: 'Budget & Expenses' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
] as const
export type SectionId = (typeof NAV_ITEMS)[number]['id']

export const EVENT_STATUS_OPTIONS = ['planned', 'in_progress', 'completed', 'cancelled'] as const

/** Suggestions for the optional guest "Relation / side" field. Any text is allowed. */
export const GUEST_RELATIONS = [
  "Dad's side", "Mom's side", 'My side', "Partner's side", 'My friend', "Partner's friend", 'Family friend', 'Colleague', 'Neighbour',
] as const
