import { addDaysISO, todayISO } from '../../lib/utils/format'
import type { WeddingData } from '../../types'

export type Deadline = { id: string; kind: 'task' | 'deliverable' | 'payment'; title: string; sub: string; date: string; overdue: boolean; section: 'tasks' | 'vendors' | 'budget' }
export type Activity = { id: string; text: string; sub: string; at: string }

export function upcomingDeadlines(d: WeddingData, windowDays = 30, today = todayISO()): Deadline[] {
  const limit = addDaysISO(today, windowDays)
  const out: Deadline[] = []
  const vendorName = new Map(d.vendors.map((v) => [v.id, v.name]))
  const eventName = new Map(d.events.map((e) => [e.id, e.name]))
  for (const t of d.tasks) {
    if (t.status !== 'completed' && t.due_date && t.due_date <= limit) {
      out.push({ id: `t${t.id}`, kind: 'task', title: t.title, sub: t.event_id ? eventName.get(t.event_id) ?? 'Task' : 'Task', date: t.due_date, overdue: t.due_date < today, section: 'tasks' })
    }
  }
  for (const x of d.deliverables) {
    if ((x.status === 'pending' || x.status === 'in_progress') && x.due_date && x.due_date <= limit) {
      out.push({ id: `d${x.id}`, kind: 'deliverable', title: x.title, sub: vendorName.get(x.vendor_id) ?? 'Vendor deliverable', date: x.due_date, overdue: x.due_date < today, section: 'vendors' })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Payment deadlines: vendors / stand-alone expenses that still owe money and have a due date. */
export function paymentDeadlines(
  d: WeddingData,
  outstandingOf: (kind: 'vendor' | 'expense', id: string) => number,
  windowDays = 30,
  today = todayISO(),
): Deadline[] {
  const limit = addDaysISO(today, windowDays)
  const out: Deadline[] = []
  for (const v of d.vendors) {
    const owed = outstandingOf('vendor', v.id)
    if (v.payment_due_date && owed > 0 && v.payment_due_date <= limit) {
      out.push({ id: `pv${v.id}`, kind: 'payment', title: `${v.name} — payment due`, sub: String(owed), date: v.payment_due_date, overdue: v.payment_due_date < today, section: 'vendors' })
    }
  }
  for (const e of d.expenses) {
    if (e.vendor_id) continue
    const owed = outstandingOf('expense', e.id)
    if (e.payment_due_date && owed > 0 && e.payment_due_date <= limit) {
      out.push({ id: `pe${e.id}`, kind: 'payment', title: `${e.title} — payment due`, sub: String(owed), date: e.payment_due_date, overdue: e.payment_due_date < today, section: 'budget' })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Recent activity is derived from created_at / completion timestamps — no separate log table needed. */
export function recentActivity(d: WeddingData, money: (n: number) => string, limit = 10): Activity[] {
  const vendorName = new Map(d.vendors.map((v) => [v.id, v.name]))
  const expenseName = new Map(d.expenses.map((e) => [e.id, e.title]))
  const items: Activity[] = []
  for (const p of d.payments) {
    if (!p.created_at) continue
    const who = p.vendor_id ? vendorName.get(p.vendor_id) : p.expense_id ? expenseName.get(p.expense_id) : 'Payment'
    items.push({ id: `p${p.id}`, text: `${p.payment_type === 'refund' ? 'Refund received' : 'Payment recorded'}: ${money(p.amount)}`, sub: who ?? '', at: p.created_at })
  }
  for (const t of d.tasks) {
    if (t.status === 'completed' && t.completed_at) items.push({ id: `tc${t.id}`, text: `Task completed: ${t.title}`, sub: '', at: t.completed_at })
    else if (t.created_at) items.push({ id: `t${t.id}`, text: `Task added: ${t.title}`, sub: '', at: t.created_at })
  }
  for (const v of d.vendors) if (v.created_at) items.push({ id: `v${v.id}`, text: `Vendor added: ${v.name}`, sub: v.category ?? '', at: v.created_at })
  for (const e of d.expenses) if (e.created_at) items.push({ id: `e${e.id}`, text: `Expense added: ${e.title}`, sub: '', at: e.created_at })
  for (const g of d.guests) if (g.created_at) items.push({ id: `g${g.id}`, text: `Guest added: ${g.name}`, sub: g.family_group ?? '', at: g.created_at })
  for (const e of d.events) if (e.created_at) items.push({ id: `ev${e.id}`, text: `Event created: ${e.name}`, sub: '', at: e.created_at })
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit)
}
