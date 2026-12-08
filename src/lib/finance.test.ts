import { describe, expect, it } from 'vitest'
import { computeFinance, normalizeCategory } from './finance'
import type { EventRecord, Expense, Payment, Vendor } from '../types'

const ev = (id: string, budget = 0): EventRecord => ({ id, name: id, description: null, event_date: null, start_time: null, end_time: null, venue: null, venue_address: null, budget, notes: null, status: 'planned', created_at: null })
const vendor = (id: string, agreed: number, event_id: string | null = null, category: string | null = 'Photography'): Vendor => ({ id, event_id, event_ids: event_id ? [event_id] : [], all_events: false, name: id, category, contact_person: null, phone: null, email: null, address: null, agreed_amount: agreed, payment_due_date: null, notes: null, created_at: null })
const expense = (id: string, p: Partial<Expense> = {}): Expense => ({ id, title: id, category: 'Gifts', event_id: null, event_ids: p.event_id ? [p.event_id] : [], all_events: false, vendor_id: null, estimated_amount: 0, actual_amount: null, expense_date: null, payment_due_date: null, payment_status: 'unpaid', notes: null, receipt_path: null, created_at: null, ...p })
const pay = (id: string, p: Partial<Payment>): Payment => ({ id, vendor_id: null, expense_id: null, amount: 0, date: '2026-01-01', payment_type: 'partial', payment_method: null, payer_name: null, reference_number: null, receipt_path: null, notes: null, created_at: null, ...p })
const run = (o: { events?: EventRecord[]; vendors?: Vendor[]; expenses?: Expense[]; payments?: Payment[]; total?: number | null }) =>
  computeFinance({ events: o.events ?? [], vendors: o.vendors ?? [], expenses: o.expenses ?? [], payments: o.payments ?? [], settings: { total_budget: o.total ?? null }, categoryBudgets: [] })

describe('computeFinance', () => {
  it('computes vendor balance from payments, netting refunds', () => {
    const f = run({ vendors: [vendor('v', 100000)], payments: [pay('1', { vendor_id: 'v', amount: 30000, payment_type: 'advance' }), pay('2', { vendor_id: 'v', amount: 20000 }), pay('3', { vendor_id: 'v', amount: 5000, payment_type: 'refund' })] })
    const v = f.vendors.get('v')!
    expect(v.paid).toBe(45000)
    expect(v.advance).toBe(30000)
    expect(v.refunded).toBe(5000)
    expect(v.outstanding).toBe(55000)
    expect(f.totals.paid).toBe(45000)
    expect(f.totals.outstanding).toBe(55000)
  })

  it('does not double count a vendor-linked expense on top of the contract', () => {
    const f = run({ vendors: [vendor('v', 50000)], expenses: [expense('e', { vendor_id: 'v', estimated_amount: 8000, actual_amount: 8000 })] })
    expect(f.totals.committed).toBe(50000)
    expect(f.expenses.get('e')!.countsInTotals).toBe(false)
  })

  it('credits a payment on a vendor-linked expense to the vendor once', () => {
    const f = run({ vendors: [vendor('v', 50000)], expenses: [expense('e', { vendor_id: 'v', actual_amount: 8000 })], payments: [pay('1', { expense_id: 'e', amount: 8000 })] })
    expect(f.vendors.get('v')!.paid).toBe(8000)
    expect(f.totals.paid).toBe(8000)
  })

  it('counts a stand-alone expense using actual, falling back to estimated', () => {
    const f = run({ expenses: [expense('a', { estimated_amount: 1000, actual_amount: 1200 }), expense('b', { estimated_amount: 500 })] })
    expect(f.totals.committed).toBe(1700)
    expect(f.totals.estimated).toBe(1500)
  })

  it('derives expense payment status', () => {
    const f = run({ expenses: [expense('a', { actual_amount: 1000 }), expense('b', { actual_amount: 1000 }), expense('c', { actual_amount: 1000 })], payments: [pay('1', { expense_id: 'a', amount: 400 }), pay('2', { expense_id: 'b', amount: 1000 })] })
    expect(f.expenses.get('a')!.status).toBe('partial')
    expect(f.expenses.get('b')!.status).toBe('paid')
    expect(f.expenses.get('c')!.status).toBe('unpaid')
  })

  it('reports overpayment instead of negative outstanding', () => {
    const f = run({ vendors: [vendor('v', 1000)], payments: [pay('1', { vendor_id: 'v', amount: 1500 })] })
    expect(f.vendors.get('v')!.outstanding).toBe(0)
    expect(f.vendors.get('v')!.overpaid).toBe(500)
    expect(f.totals.overpaid).toBe(500)
  })

  it('splits spending by event and flags over-budget events', () => {
    const f = run({ events: [ev('A', 10000), ev('B', 100000)], vendors: [vendor('v1', 15000, 'A'), vendor('v2', 20000, 'B')], expenses: [expense('x', { event_id: 'A', actual_amount: 1000 })] })
    const a = f.byEvent.find((e) => e.eventId === 'A')!
    expect(a.committed).toBe(16000)
    expect(a.overBudget).toBe(true)
    expect(a.remaining).toBe(-6000)
    expect(f.byEvent.find((e) => e.eventId === 'B')!.overBudget).toBe(false)
  })

  it('event totals reconcile with the grand total (including shared items)', () => {
    const f = run({ events: [ev('A')], vendors: [vendor('v1', 100, 'A'), vendor('v2', 200)], expenses: [expense('x', { actual_amount: 50 })] })
    expect(f.byEvent.reduce((s, e) => s + e.committed, 0)).toBe(f.totals.committed)
    expect(f.totals.committed).toBe(350)
  })

  it('uses the overall budget when set, otherwise the sum of event budgets', () => {
    expect(run({ events: [ev('A', 100), ev('B', 200)] }).totals.budget).toBe(300)
    const f = run({ events: [ev('A', 100)], vendors: [vendor('v', 80)], total: 1000 })
    expect(f.totals.budget).toBe(1000)
    expect(f.totals.remaining).toBe(920)
  })

  it('keeps unlinked payments in total paid but out of any vendor', () => {
    const f = run({ vendors: [vendor('v', 100)], payments: [pay('1', { amount: 40 })] })
    expect(f.totals.paid).toBe(40)
    expect(f.totals.unallocatedPaid).toBe(40)
    expect(f.vendors.get('v')!.paid).toBe(0)
  })

  it('groups categories case-insensitively', () => {
    const f = run({ vendors: [vendor('v', 100, null, 'photography'), vendor('w', 50, null, 'Photography')], expenses: [expense('e', { category: 'Gifts', actual_amount: 10 })] })
    expect(f.byCategory.find((c) => c.category === 'Photography')!.committed).toBe(150)
    expect(normalizeCategory('other')).toBe('Miscellaneous')
    expect(normalizeCategory('')).toBe('Uncategorised')
  })
})

describe('services covering several events', () => {
  const events = [ev('e1', 0), ev('e2', 0), ev('e3', 0)]
  it('splits an all-events service equally and keeps totals unchanged', () => {
    const v: Vendor = { ...vendor('makeup', 90000), all_events: true }
    const r = run({ events, vendors: [v], payments: [pay('p1', { vendor_id: 'makeup', amount: 30000, payment_type: 'advance' })] })
    const rows = r.byEvent.filter((e) => e.eventId)
    expect(rows.map((e) => e.vendorContracts)).toEqual([30000, 30000, 30000])
    expect(rows.map((e) => e.paid)).toEqual([10000, 10000, 10000])
    expect(r.totals.vendorContracts).toBe(90000)
    expect(r.totals.paid).toBe(30000)
    expect(r.totals.outstanding).toBe(60000)
  })
  it('splits a two-event service between just those events', () => {
    const v: Vendor = { ...vendor('photo', 100000), event_ids: ['e1', 'e3'] }
    const r = run({ events, vendors: [v] })
    const by = new Map(r.byEvent.map((e) => [e.eventId, e.vendorContracts]))
    expect(by.get('e1')).toBe(50000)
    expect(by.get('e2')).toBe(0)
    expect(by.get('e3')).toBe(50000)
    expect(r.byEvent.reduce((s, e) => s + e.vendorContracts, 0)).toBe(100000)
  })
})

describe('paid by person', () => {
  it('adds up what each person paid, ignoring case, netting refunds, and matches total paid', async () => {
    const { paidByPerson, NO_PAYER } = await import('./payers')
    const ps = [
      pay('1', { vendor_id: 'v', amount: 20000, payer_name: 'Akshara' }),
      pay('2', { vendor_id: 'v', amount: 10000, payer_name: ' akshara ' }),
      pay('3', { expense_id: 'e', amount: 5000, payer_name: 'Vishal' }),
      pay('4', { vendor_id: 'v', amount: 2000, payer_name: 'Vishal', payment_type: 'refund' }),
      pay('5', { expense_id: 'e', amount: 1500, payer_name: null }),
    ]
    const r = paidByPerson(ps)
    expect(r.map((x) => [x.name, x.paid])).toEqual([['Akshara', 30000], ['Vishal', 3000], [NO_PAYER, 1500]])
    const f = run({ vendors: [vendor('v', 100000)], expenses: [expense('e', { estimated_amount: 8000, actual_amount: 8000 })], payments: ps })
    expect(r.reduce((s, x) => s + x.paid, 0)).toBe(f.totals.paid)
  })
})
