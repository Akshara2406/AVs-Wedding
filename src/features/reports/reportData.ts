import type { FinanceResult } from '../../lib/finance'
import { normalizeCategory } from '../../lib/finance'
import { guestStats, taskStats } from '../../lib/stats'
import { label } from '../../lib/constants'
import { formatDate, money } from '../../lib/utils/format'
import { paymentDeadlines, upcomingDeadlines } from '../dashboard/dashboardUtils'
import type { WeddingData } from '../../types'

export type Cell = string | number | null
export type ReportTableData = {
  id: string
  title: string
  eyebrow: string
  headers: string[]
  rows: Cell[][]
  /** Numeric (money) columns are right-aligned; indexes into headers. */
  moneyCols?: number[]
  footer?: Cell[]
  empty: string
}

export function buildReports(d: WeddingData, f: FinanceResult): ReportTableData[] {
  const eventName = new Map(d.events.map((e) => [e.id, e.name]))
  const vendorName = new Map(d.vendors.map((v) => [v.id, v.name]))
  const t = f.totals

  const summary: ReportTableData = {
    id: 'summary', eyebrow: 'OVERALL', title: 'Wedding financial summary', headers: ['Measure', 'Amount'], moneyCols: [1], empty: '',
    rows: [
      ['Overall budget', t.budget], ['Estimated total', t.estimated], ['Vendor contracts', t.vendorContracts],
      ['Other expenses', t.otherExpenses], ['Total expenses (actual)', t.committed], ['Total paid (net of refunds)', t.paid],
      ['Outstanding', t.outstanding], ['Remaining budget', t.remaining],
    ],
  }

  const events: ReportTableData = {
    id: 'events', eyebrow: 'EVENT-WISE', title: 'Event-wise financial report',
    headers: ['Event', 'Budget', 'Vendor contracts', 'Other expenses', 'Total expenses', 'Paid', 'Outstanding', 'Remaining'],
    moneyCols: [1, 2, 3, 4, 5, 6, 7], empty: 'No events yet.',
    rows: f.byEvent.filter((e) => e.eventId || e.committed > 0).map((e) => [e.eventId ? eventName.get(e.eventId) ?? 'Event' : 'Shared / unassigned', e.budget, e.vendorContracts, e.otherExpenses, e.committed, e.paid, e.outstanding, e.remaining]),
    footer: ['Total', t.eventBudgets, t.vendorContracts, t.otherExpenses, t.committed, f.byEvent.reduce((s, e) => s + e.paid, 0), t.outstanding, t.eventBudgets - t.committed],
  }

  const vendors: ReportTableData = {
    id: 'vendors', eyebrow: 'VENDOR-WISE', title: 'Vendor-wise payment report',
    headers: ['Vendor', 'Category', 'Event', 'Agreed', 'Advance', 'Paid (net)', 'Refunded', 'Outstanding'], moneyCols: [3, 4, 5, 6, 7], empty: 'No vendors yet.',
    rows: d.vendors.map((v) => { const x = f.vendors.get(v.id); return [v.name, v.category, v.event_id ? eventName.get(v.event_id) ?? '' : 'Shared', v.agreed_amount, x?.advance ?? 0, x?.paid ?? 0, x?.refunded ?? 0, x?.outstanding ?? 0] }),
  }

  const owed: Cell[][] = []
  for (const v of d.vendors) { const x = f.vendors.get(v.id); if (x && x.outstanding > 0) owed.push([v.name, 'Vendor', v.event_id ? eventName.get(v.event_id) ?? '' : 'Shared', v.payment_due_date ? formatDate(v.payment_due_date) : '—', x.outstanding]) }
  for (const e of d.expenses) { const x = f.expenses.get(e.id); if (x?.countsInTotals && x.outstanding > 0) owed.push([e.title, 'Expense', e.event_id ? eventName.get(e.event_id) ?? '' : 'Shared', e.payment_due_date ? formatDate(e.payment_due_date) : '—', x.outstanding]) }
  const outstanding: ReportTableData = {
    id: 'outstanding', eyebrow: 'WHAT IS LEFT', title: 'Outstanding payments',
    headers: ['Payee', 'Type', 'Event', 'Due date', 'Outstanding'], moneyCols: [4], empty: 'Nothing outstanding — all settled.',
    rows: owed.sort((a, b) => Number(b[4]) - Number(a[4])), footer: ['Total', '', '', '', t.outstanding],
  }

  const categories: ReportTableData = {
    id: 'categories', eyebrow: 'CATEGORY-WISE', title: 'Expense category breakdown',
    headers: ['Category', 'Budget', 'Estimated', 'Actual', 'Paid', 'Remaining'], moneyCols: [1, 2, 3, 4, 5], empty: 'No spending yet.',
    rows: f.byCategory.map((c) => [c.category, c.budget, c.estimated, c.committed, c.paid, c.budget ? c.remaining : null]),
  }

  const bva: ReportTableData = {
    id: 'bva', eyebrow: 'BUDGET VS ACTUAL', title: 'Budget versus actual by event',
    headers: ['Event', 'Budget', 'Actual', 'Variance', 'Status'], moneyCols: [1, 2, 3], empty: 'No events yet.',
    rows: f.byEvent.filter((e) => e.eventId).map((e) => [eventName.get(e.eventId!) ?? 'Event', e.budget, e.committed, e.budget - e.committed, !e.budget ? 'No budget set' : e.overBudget ? 'Over budget' : 'Within budget']),
  }

  const gs = guestStats(d.guests, d.invitations, d.events)
  const guests: ReportTableData = {
    id: 'guests', eyebrow: 'GUESTS', title: 'Guest statistics',
    headers: ['Event', 'Invited', 'Invitations sent', 'Confirmed', 'Declined', 'Awaiting', 'Expected attendees'], empty: 'No events yet.',
    rows: gs.byEvent.map((e) => [eventName.get(e.eventId) ?? 'Event', e.invited, e.sent, e.confirmed, e.declined, e.awaiting, e.attendees]),
    footer: ['All events (unique guests)', gs.invited, '', gs.confirmed, gs.declined, gs.awaiting, gs.expectedAttendees],
  }

  const ts = taskStats(d.tasks)
  const taskRows: Cell[][] = d.events.map((e) => { const l = d.tasks.filter((x) => x.event_id === e.id); const done = l.filter((x) => x.status === 'completed').length; return [e.name, l.length, done, l.length - done, l.length ? `${Math.round((done / l.length) * 100)}%` : '—'] })
  const general = d.tasks.filter((x) => !x.event_id)
  if (general.length) { const done = general.filter((x) => x.status === 'completed').length; taskRows.push(['General', general.length, done, general.length - done, `${Math.round((done / general.length) * 100)}%`]) }
  const tasks: ReportTableData = {
    id: 'tasks', eyebrow: 'PLANNING', title: 'Task completion report',
    headers: ['Event', 'Tasks', 'Completed', 'Pending', 'Progress'], empty: 'No tasks yet.', rows: taskRows,
    footer: ['All tasks', ts.total, ts.completed, ts.pending, `${ts.progress}%`],
  }

  const payDue = paymentDeadlines(d, (k, id) => (k === 'vendor' ? f.vendors.get(id) : f.expenses.get(id))?.outstanding ?? 0, 60)
  const upPay: ReportTableData = {
    id: 'paydeadlines', eyebrow: 'NEXT 60 DAYS', title: 'Upcoming payment deadlines',
    headers: ['Due date', 'Payee', 'Outstanding', 'Status'], moneyCols: [2], empty: 'No payments are due in the next 60 days.',
    rows: payDue.map((p) => [formatDate(p.date), p.title.replace(' — payment due', ''), Number(p.sub), p.overdue ? 'Overdue' : 'Upcoming']),
  }

  const dl = upcomingDeadlines(d, 60).filter((x) => x.kind !== 'payment')
  const upTasks: ReportTableData = {
    id: 'taskdeadlines', eyebrow: 'NEXT 60 DAYS', title: 'Upcoming task & deliverable deadlines',
    headers: ['Due date', 'Item', 'Type', 'For', 'Status'], empty: 'No task or deliverable deadlines in the next 60 days.',
    rows: dl.map((x) => [formatDate(x.date), x.title, label(x.kind), x.sub, x.overdue ? 'Overdue' : 'Upcoming']),
  }

  void vendorName; void normalizeCategory; void money
  return [summary, events, vendors, outstanding, categories, bva, guests, tasks, upPay, upTasks]
}
