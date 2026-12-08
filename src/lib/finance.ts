import { BUDGET_CATEGORIES } from './constants'
import { serviceEventIds } from './eventLinks'
import type { EventRecord, Expense, Payment, Vendor, WeddingSettings, CategoryBudget } from '../types'

/**
 * Single source of truth for every money figure in the app.
 *
 * Rules (no double counting):
 *  - A vendor's commitment is its `agreed_amount`.
 *  - An expense linked to a vendor is a line item INSIDE that vendor's contract; it is shown for
 *    reference but never added on top of the contract.
 *  - A stand-alone expense (no vendor) commits `actual_amount`, falling back to `estimated_amount`.
 *  - A payment belongs to exactly one place: its vendor (payments.vendor_id), or the vendor of its
 *    expense if the expense is vendor-linked, or the stand-alone expense (payments.expense_id).
 *    Payments with neither are "unallocated" but still count towards money paid.
 *  - Refunds are negative payments.
 */

export type PayState = {
  committed: number
  paid: number
  outstanding: number
  overpaid: number
}

export type VendorFinance = PayState & { advance: number; refunded: number; gross: number }
export type ExpenseFinance = PayState & {
  estimated: number
  countsInTotals: boolean
  status: 'unpaid' | 'partial' | 'paid'
}
export type EventFinance = {
  eventId: string | null
  budget: number
  vendorContracts: number
  otherExpenses: number
  committed: number
  estimated: number
  paid: number
  outstanding: number
  remaining: number
  overBudget: boolean
}
export type CategoryFinance = {
  category: string
  estimated: number
  committed: number
  paid: number
  budget: number
  remaining: number
  overBudget: boolean
}

export type FinanceResult = {
  vendors: Map<string, VendorFinance>
  expenses: Map<string, ExpenseFinance>
  byEvent: EventFinance[]
  byCategory: CategoryFinance[]
  totals: {
    budget: number
    eventBudgets: number
    estimated: number
    committed: number
    vendorContracts: number
    otherExpenses: number
    paid: number
    outstanding: number
    overpaid: number
    remaining: number
    unallocatedPaid: number
    overBudget: boolean
  }
}

export const signedAmount = (p: Pick<Payment, 'amount' | 'payment_type'>) =>
  p.payment_type === 'refund' ? -Math.abs(p.amount) : Math.abs(p.amount)

export function normalizeCategory(raw: string | null | undefined): string {
  const s = (raw ?? '').trim()
  if (!s) return 'Uncategorised'
  const hit = BUDGET_CATEGORIES.find((c) => c.toLowerCase() === s.toLowerCase())
  if (hit) return hit
  if (s.toLowerCase() === 'other') return 'Miscellaneous'
  return s
}

const round = (n: number) => Math.round(n * 100) / 100
const pay = (committed: number, paid: number): PayState => ({
  committed: round(committed),
  paid: round(paid),
  outstanding: round(Math.max(0, committed - paid)),
  overpaid: round(Math.max(0, paid - committed)),
})

type Input = {
  events: EventRecord[]
  vendors: Vendor[]
  expenses: Expense[]
  payments: Payment[]
  settings: Pick<WeddingSettings, 'total_budget'>
  categoryBudgets: CategoryBudget[]
}

export const expenseCommitted = (e: Expense) => e.actual_amount ?? e.estimated_amount
export const expenseEstimated = (e: Expense) => e.estimated_amount || (e.actual_amount ?? 0)

export function computeFinance(input: Input): FinanceResult {
  const { events, vendors, expenses, payments, settings, categoryBudgets } = input
  const expenseById = new Map(expenses.map((e) => [e.id, e]))

  const vendorNet = new Map<string, { net: number; advance: number; refunded: number; gross: number }>()
  const expenseNet = new Map<string, number>()
  let unallocated = 0

  for (const p of payments) {
    const amt = signedAmount(p)
    const linkedExpense = p.expense_id ? expenseById.get(p.expense_id) : undefined
    const vendorId = p.vendor_id ?? linkedExpense?.vendor_id ?? null
    if (vendorId) {
      const v = vendorNet.get(vendorId) ?? { net: 0, advance: 0, refunded: 0, gross: 0 }
      v.net += amt
      if (p.payment_type === 'refund') v.refunded += Math.abs(p.amount)
      else {
        v.gross += Math.abs(p.amount)
        if (p.payment_type === 'advance') v.advance += Math.abs(p.amount)
      }
      vendorNet.set(vendorId, v)
    } else if (p.expense_id && linkedExpense) {
      expenseNet.set(p.expense_id, (expenseNet.get(p.expense_id) ?? 0) + amt)
    } else {
      unallocated += amt
    }
  }

  const vendorMap = new Map<string, VendorFinance>()
  for (const v of vendors) {
    const n = vendorNet.get(v.id) ?? { net: 0, advance: 0, refunded: 0, gross: 0 }
    vendorMap.set(v.id, { ...pay(v.agreed_amount, n.net), advance: round(n.advance), refunded: round(n.refunded), gross: round(n.gross) })
  }

  const expenseMap = new Map<string, ExpenseFinance>()
  for (const e of expenses) {
    const standalone = !e.vendor_id
    const committed = expenseCommitted(e)
    const paid = expenseNet.get(e.id) ?? 0
    const base = pay(committed, paid)
    const status: ExpenseFinance['status'] =
      paid <= 0 ? 'unpaid' : paid + 0.005 >= committed && committed > 0 ? 'paid' : 'partial'
    expenseMap.set(e.id, { ...base, estimated: round(expenseEstimated(e)), countsInTotals: standalone, status })
  }

  const standaloneExpenses = expenses.filter((e) => !e.vendor_id)

  // ---- Per event ----
  const eventIds: (string | null)[] = [...events.map((e) => e.id), null]
  const byEvent: EventFinance[] = eventIds.map((eventId) => {
    const ev = events.find((e) => e.id === eventId)
    // A service that covers several events (or all events) is split equally between them, so the
    // per-event rows always add up to the overall totals and nothing is counted twice.
    const share = (v: { all_events: boolean; event_ids: string[] }) => { const ids = serviceEventIds(v, events); return ids.includes(eventId) ? 1 / ids.length : 0 }
    const vs = vendors.map((v) => ({ v, w: share(v) })).filter((x) => x.w > 0)
    const es = standaloneExpenses.map((e) => ({ e, w: share(e) })).filter((x) => x.w > 0)
    const vendorContracts = vs.reduce((s, { v, w }) => s + v.agreed_amount * w, 0)
    const otherExpenses = es.reduce((s, { e, w }) => s + expenseCommitted(e) * w, 0)
    const estimated = vendorContracts + es.reduce((s, { e, w }) => s + expenseEstimated(e) * w, 0)
    const paid = vs.reduce((s, { v, w }) => s + (vendorMap.get(v.id)?.paid ?? 0) * w, 0) +
      es.reduce((s, { e, w }) => s + (expenseMap.get(e.id)?.paid ?? 0) * w, 0)
    const outstanding = vs.reduce((s, { v, w }) => s + (vendorMap.get(v.id)?.outstanding ?? 0) * w, 0) +
      es.reduce((s, { e, w }) => s + (expenseMap.get(e.id)?.outstanding ?? 0) * w, 0)
    const committed = vendorContracts + otherExpenses
    const budget = ev?.budget ?? 0
    return {
      eventId, budget,
      vendorContracts: round(vendorContracts), otherExpenses: round(otherExpenses),
      committed: round(committed), estimated: round(estimated),
      paid: round(paid), outstanding: round(outstanding),
      remaining: round(budget - committed), overBudget: budget > 0 && committed > budget,
    }
  })

  // ---- Per category ----
  const cat = new Map<string, { estimated: number; committed: number; paid: number }>()
  const bump = (c: string, est: number, com: number, paid: number) => {
    const cur = cat.get(c) ?? { estimated: 0, committed: 0, paid: 0 }
    cur.estimated += est; cur.committed += com; cur.paid += paid
    cat.set(c, cur)
  }
  for (const v of vendors) bump(normalizeCategory(v.category), v.agreed_amount, v.agreed_amount, vendorMap.get(v.id)?.paid ?? 0)
  for (const e of standaloneExpenses) bump(normalizeCategory(e.category), expenseEstimated(e), expenseCommitted(e), expenseMap.get(e.id)?.paid ?? 0)
  const budgetByCat = new Map(categoryBudgets.map((c) => [normalizeCategory(c.category), c.amount]))
  for (const c of budgetByCat.keys()) if (!cat.has(c)) cat.set(c, { estimated: 0, committed: 0, paid: 0 })
  const byCategory: CategoryFinance[] = [...cat.entries()]
    .map(([category, v]) => {
      const budget = budgetByCat.get(category) ?? 0
      return {
        category, estimated: round(v.estimated), committed: round(v.committed), paid: round(v.paid),
        budget, remaining: round(budget - v.committed), overBudget: budget > 0 && v.committed > budget,
      }
    })
    .sort((a, b) => b.committed - a.committed)

  // ---- Totals ----
  const vendorContracts = vendors.reduce((s, v) => s + v.agreed_amount, 0)
  const otherExpenses = standaloneExpenses.reduce((s, e) => s + expenseCommitted(e), 0)
  const committed = vendorContracts + otherExpenses
  const estimated = vendorContracts + standaloneExpenses.reduce((s, e) => s + expenseEstimated(e), 0)
  const paid = [...vendorMap.values()].reduce((s, v) => s + v.paid, 0) +
    standaloneExpenses.reduce((s, e) => s + (expenseMap.get(e.id)?.paid ?? 0), 0) + unallocated
  const outstanding = [...vendorMap.values()].reduce((s, v) => s + v.outstanding, 0) +
    standaloneExpenses.reduce((s, e) => s + (expenseMap.get(e.id)?.outstanding ?? 0), 0)
  const overpaid = [...vendorMap.values()].reduce((s, v) => s + v.overpaid, 0) +
    standaloneExpenses.reduce((s, e) => s + (expenseMap.get(e.id)?.overpaid ?? 0), 0)
  const eventBudgets = events.reduce((s, e) => s + e.budget, 0)
  const budget = settings.total_budget ?? eventBudgets

  return {
    vendors: vendorMap, expenses: expenseMap, byEvent, byCategory,
    totals: {
      budget, eventBudgets, estimated: round(estimated), committed: round(committed),
      vendorContracts: round(vendorContracts), otherExpenses: round(otherExpenses),
      paid: round(paid), outstanding: round(outstanding), overpaid: round(overpaid),
      remaining: round(budget - committed), unallocatedPaid: round(unallocated),
      overBudget: budget > 0 && committed > budget,
    },
  }
}
