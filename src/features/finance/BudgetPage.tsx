import { useMemo, useState } from 'react'
import { AlertTriangle, Banknote, CreditCard, Pencil, PiggyBank, Plus, Receipt, Search, Trash2, Wallet } from 'lucide-react'
import { Donut, GroupedBars } from '../../components/charts/charts'
import { EmptyState, ErrorState, LoadingState, PageHeader, Progress, StatCard, StatusBadge, Tabs } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useConfirm, useToast } from '../../hooks/uiContext'
import { openStoredFile } from '../../lib/api'
import { EXPENSE_CATEGORIES } from '../../lib/constants'
import { normalizeCategory } from '../../lib/finance'
import { formatDate, money, pct } from '../../lib/utils/format'
import { errorMessage } from '../../lib/validations'
import { eventsLabel, inEvent, isGeneral, serviceEventLabel } from '../../lib/eventLinks'
import type { Expense } from '../../types'
import BudgetEditor from './BudgetEditor'
import ExpenseForm from './ExpenseForm'
import PaymentList from './PaymentList'
import { payerNames } from '../../lib/payers'
import PaymentModal from './PaymentModal'
import PaymentPicker from './PaymentPicker'
import { deleteExpense, saveExpense, type ExpenseFormValues } from './financeService'

type Tab = 'summary' | 'expenses' | 'payments' | 'budgets'

export default function BudgetPage() {
  const { canEdit, displayName } = useAuth()
  const { data, finance, loading, loaded, error, reload } = useWedding()
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('summary')
  const [editing, setEditing] = useState<Expense | null | undefined>(undefined)
  const [payFor, setPayFor] = useState<Expense | null>(null)
  const [picking, setPicking] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [event, setEvent] = useState('')
  const [cat, setCat] = useState('')
  const [pay, setPay] = useState('')

  const t = finance.totals
  const eventName = useMemo(() => new Map(data.events.map((e) => [e.id, e.name])), [data.events])
  const vendorName = useMemo(() => new Map(data.vendors.map((v) => [v.id, v.name])), [data.vendors])
  const vendorLabel = useMemo(() => new Map(data.vendors.map((v) => [v.id, v.category ?? v.name])), [data.vendors])
  const expenses = data.expenses.filter((e) => {
    const f = finance.expenses.get(e.id)
    if (q && !`${e.title} ${e.notes ?? ''}`.toLowerCase().includes(q.toLowerCase())) return false
    if (event && (event === 'none' ? !isGeneral(e, data.events) || !!e.vendor_id : !inEvent(e, event, data.events))) return false
    if (cat && normalizeCategory(e.category) !== cat) return false
    if (pay && (e.vendor_id ? pay !== 'vendor' : f?.status !== pay)) return false
    return true
  })
  const ledger = [...data.payments].sort((a, b) => b.date.localeCompare(a.date))
  const expenseTitle = new Map(data.expenses.map((e) => [e.id, e.title]))

  const save = async (v: ExpenseFormValues) => {
    if (await run(() => saveExpense(editing ?? null, v, editing ? finance.expenses.get(editing.id)?.paid ?? 0 : 0), editing ? 'Expense updated.' : 'Expense added.')) setEditing(undefined)
  }
  const remove = async (e: Expense) => {
    const n = data.payments.filter((p) => p.expense_id === e.id).length
    if (await confirm({ title: `Delete "${e.title}"?`, danger: true, confirmLabel: 'Delete expense', message: `This removes the expense${n ? ` and its ${n} payment record(s)` : ''}. Totals will be recalculated. This cannot be undone.` })) {
      await run(() => deleteExpense(e), 'Expense deleted.')
    }
  }
  const openReceipt = async (path: string) => { try { await openStoredFile(path) } catch (e) { toast(errorMessage(e), 'error') } }

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading your budget…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  const eventRows = finance.byEvent.filter((e) => e.eventId).map((e) => ({ ...e, name: eventName.get(e.eventId!) ?? 'Event' }))
  const shared = finance.byEvent.find((e) => !e.eventId)
  if (shared && shared.committed > 0) eventRows.push({ ...shared, name: 'Shared' })
  const overCats = finance.byCategory.filter((c) => c.overBudget)
  const overEvents = finance.byEvent.filter((e) => e.overBudget)
  const payFin = payFor ? finance.expenses.get(payFor.id) : undefined

  return (
    <div className="page">
      <PageHeader eyebrow="MONEY MATTERS" title="Budget & expenses" lede="Budgets, expenses and payments — every total is calculated from your actual records, with nothing counted twice."
        actions={canEdit ? <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add expense</button> : undefined} />

      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'summary', label: 'Summary' }, { id: 'expenses', label: 'Expenses', count: data.expenses.length }, { id: 'payments', label: 'Payments', count: data.payments.length }, { id: 'budgets', label: 'Budgets' }]} />

      {tab === 'summary' && (
        <div className="stack">
          {(t.overBudget || overCats.length > 0 || overEvents.length > 0) && (
            <div className="feedback warning" style={{ display: 'flex', gap: 10 }}>
              <AlertTriangle size={17} style={{ flex: 'none', marginTop: 3 }} />
              <div>
                {t.overBudget && <div>Overall spending is <strong>{money(t.committed - t.budget)}</strong> over the wedding budget.</div>}
                {overEvents.length > 0 && <div>Over budget events: {overEvents.map((e) => eventName.get(e.eventId!)).join(', ')}.</div>}
                {overCats.length > 0 && <div>Over budget categories: {overCats.map((c) => c.category).join(', ')}.</div>}
              </div>
            </div>
          )}
          <div className="stat-grid">
            <StatCard tone="highlight" icon={<PiggyBank size={18} />} label="Total budget" value={money(t.budget)} foot={data.settings.total_budget == null ? 'Sum of event budgets' : 'Overall budget'} />
            <StatCard icon={<Wallet size={18} />} label="Total expenses" value={money(t.committed)} foot={`${money(t.vendorContracts)} services · ${money(t.otherExpenses)} other`} />
            <StatCard icon={<CreditCard size={18} />} label="Total paid" value={money(t.paid)} tone="good" foot={t.unallocatedPaid ? `Includes ${money(t.unallocatedPaid)} not linked to a service/expense` : 'Net of refunds'} />
            <StatCard icon={<Banknote size={18} />} label="Pending" value={money(t.outstanding)} tone={t.outstanding > 0 ? 'danger' : 'default'} />
            <StatCard icon={<PiggyBank size={18} />} label="Remaining budget" value={money(t.remaining)} tone={t.remaining < 0 ? 'danger' : 'good'} foot={t.remaining < 0 ? 'Over budget' : 'Budget − expenses'} />
          </div>
          {t.overpaid > 0 && <p className="feedback warning">Some payments exceed their agreed amounts by {money(t.overpaid)} in total. Review service amounts and refunds.</p>}
          <Progress value={pct(t.committed, t.budget)} tone={t.overBudget ? 'danger' : undefined} label="Budget used" />

          <div className="card-grid grid-2">
            <section className="card"><div className="card-head"><div><p className="eyebrow">BUDGET VS SPENT</p><h3>By event</h3></div></div>
              <GroupedBars data={eventRows} series={[{ key: 'budget', name: 'Budget' }, { key: 'committed', name: 'Spent' }, { key: 'paid', name: 'Paid' }]} /></section>
            <section className="card"><div className="card-head"><div><p className="eyebrow">SPENDING</p><h3>By category</h3></div></div>
              <Donut data={finance.byCategory.map((c) => ({ name: c.category, value: c.committed }))} /></section>
          </div>

          <section className="card"><div className="card-head"><div><p className="eyebrow">SERVICE-WISE</p><h3>Services: agreed, paid and pending</h3></div></div>
            <div className="table-wrap responsive" style={{ border: 0 }}>
              <table className="data-table">
                <thead><tr><th>Service</th><th className="right">Agreed</th><th className="right">Advance</th><th className="right">Paid</th><th>Paid by</th><th className="right">Pending</th></tr></thead>
                <tbody>{data.vendors.map((v) => { const f = finance.vendors.get(v.id); return (
                  <tr key={v.id}><td className="cell-title" data-label="Service"><span className="cell-main">{v.category ?? v.name}</span><span className="cell-sub">{v.category ? `${v.name} · ` : ''}{serviceEventLabel(v, data.events, true)}</span></td>
                    <td className="right num" data-label="Agreed">{money(v.agreed_amount)}</td><td className="right num" data-label="Advance">{money(f?.advance)}</td><td className="right num" data-label="Paid">{money(f?.paid)}</td>
                    <td data-label="Paid by">{payerNames(data.payments.filter((p) => p.vendor_id === v.id)) || '—'}</td>
                    <td className={`right num ${f && f.outstanding > 0 ? 'over' : 'good'}`} data-label="Pending">{money(f?.outstanding)}</td></tr>) })}
                  {data.vendors.length === 0 && <tr><td colSpan={6} className="muted">No services yet.</td></tr>}</tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'expenses' && (
        <>
          <div className="toolbar">
            <div className="search"><Search size={16} /><input type="search" placeholder="Search expenses…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search expenses" /></div>
            <select value={event} onChange={(e) => setEvent(e.target.value)} aria-label="Filter by event"><option value="">All events</option>{data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}<option value="none">Shared</option></select>
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category"><option value="">All categories</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <select value={pay} onChange={(e) => setPay(e.target.value)} aria-label="Filter by payment status"><option value="">Any payment status</option><option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option><option value="vendor">Service line items</option></select>
          </div>
          {data.expenses.length === 0 ? (
            <EmptyState icon={<Wallet size={26} />} title="No expenses yet" action={canEdit ? <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add an expense</button> : undefined}>Vendor contracts are counted automatically. Add other costs — gifts, invitations, travel — here.</EmptyState>
          ) : expenses.length === 0 ? <EmptyState compact title="No expenses match these filters" /> : (
            <div className="table-wrap responsive">
              <table className="data-table">
                <thead><tr><th>Expense</th><th>Events</th><th className="right">Amount</th><th className="right">Paid</th><th>Paid by</th><th className="right">Pending</th><th>Status</th><th className="right">Actions</th></tr></thead>
                <tbody>
                  {expenses.map((e) => {
                    const f = finance.expenses.get(e.id)
                    return (
                      <tr key={e.id}>
                        <td className="cell-title" data-label="Expense"><span className="cell-main">{e.title}</span><span className="cell-sub">{normalizeCategory(e.category)}{e.expense_date ? ` · ${formatDate(e.expense_date)}` : ''}{e.vendor_id ? ` · service: ${vendorName.get(e.vendor_id) ?? ''}` : ''}</span></td>
                        <td data-label="Events">{e.vendor_id ? (() => { const sv = data.vendors.find((x) => x.id === e.vendor_id); return sv ? eventsLabel(sv, data.events, { short: true }) : '—' })() : eventsLabel(e, data.events, { short: true })}</td>
                        <td className="right num" data-label="Amount">{money(e.actual_amount ?? e.estimated_amount)}</td>
                        <td className="right num" data-label="Paid">{e.vendor_id ? '—' : money(f?.paid)}</td>
                        <td data-label="Paid by">{e.vendor_id ? '—' : payerNames(data.payments.filter((p) => p.expense_id === e.id)) || '—'}</td>
                        <td className={`right num ${f && f.outstanding > 0 && !e.vendor_id ? 'over' : ''}`} data-label="Pending">{e.vendor_id ? '—' : money(f?.outstanding)}</td>
                        <td data-label="Status">{e.vendor_id ? <span className="badge badge-info">Inside a service</span> : <StatusBadge status={f?.status ?? 'unpaid'} />}</td>
                        <td data-label="Actions"><span className="row-actions">
                          {e.receipt_path && <button className="icon-btn" type="button" onClick={() => void openReceipt(e.receipt_path!)} aria-label="Open attachment"><Receipt size={15} /></button>}
                          {canEdit && !e.vendor_id && <button className="btn btn-secondary btn-sm" type="button" onClick={() => setPayFor(e)}>Pay</button>}
                          {!e.vendor_id && <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpenId(openId === e.id ? null : e.id)}>{openId === e.id ? 'Hide' : 'History'}</button>}
                          {canEdit && <button className="icon-btn" type="button" onClick={() => setEditing(e)} aria-label={`Edit ${e.title}`}><Pencil size={15} /></button>}
                          {canEdit && <button className="icon-btn" type="button" onClick={() => void remove(e)} disabled={busy} aria-label={`Delete ${e.title}`}><Trash2 size={15} /></button>}
                        </span>
                          {openId === e.id && <div style={{ marginTop: 12, textAlign: 'left', width: '100%' }}><PaymentList payments={data.payments.filter((p) => p.expense_id === e.id)} canEdit={canEdit} /></div>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'payments' && canEdit && (
        <div className="row" style={{ marginBottom: 14 }}>
          <button className="btn btn-primary" type="button" onClick={() => setPicking(true)}><Plus size={16} /> Record payment</button>
          <span className="muted" style={{ fontSize: 13 }}>Choose the service (e.g. Makeup) or expense. It will also show under that service.</span>
        </div>
      )}
      {tab === 'payments' && (
        ledger.length === 0 ? <EmptyState icon={<CreditCard size={26} />} title="No payments recorded">Use “Record payment”, or record advance and part payments inside a service.</EmptyState> : (
          <div className="table-wrap responsive">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Paid to</th><th>Type</th><th>Method</th><th>Paid by</th><th className="right">Amount</th></tr></thead>
              <tbody>{ledger.map((p) => (
                <tr key={p.id}>
                  <td data-label="Date">{formatDate(p.date)}</td>
                  <td className="cell-title" data-label="Paid to"><span className="cell-main">{p.vendor_id ? vendorLabel.get(p.vendor_id) : p.expense_id ? expenseTitle.get(p.expense_id) : 'Unlinked'}</span><span className="cell-sub">{p.vendor_id ? `Service · ${vendorName.get(p.vendor_id) ?? ''}` : p.expense_id ? 'Expense' : 'Not linked'}{p.reference_number ? ` · ${p.reference_number}` : ''}</span></td>
                  <td data-label="Type"><StatusBadge status={p.payment_type} /></td><td data-label="Method">{p.payment_method ?? '—'}</td><td data-label="Paid by">{p.payer_name ?? '—'}</td>
                  <td className={`right num ${p.payment_type === 'refund' ? 'good' : ''}`} data-label="Amount">{p.payment_type === 'refund' ? '−' : ''}{money(p.amount)}</td>
                </tr>))}</tbody>
              <tfoot><tr><td colSpan={5}>Net paid</td><td className="right num" data-label="Net paid">{money(t.paid)}</td></tr></tfoot>
            </table>
          </div>
        )
      )}

      {tab === 'budgets' && <BudgetEditor canEdit={canEdit} />}

      {editing !== undefined && <ExpenseForm expense={editing} events={data.events} vendors={data.vendors} defaultPayer={displayName} paidSoFar={editing ? finance.expenses.get(editing.id)?.paid ?? 0 : 0} saving={busy} onClose={() => setEditing(undefined)} onSave={save} />}
      {picking && <PaymentPicker defaultPayer={displayName} onClose={() => setPicking(false)} />}
      {payFor && payFin && (
        <PaymentModal defaultPayer={displayName} existing={data.payments.filter((p) => p.expense_id === payFor.id)} onClose={() => setPayFor(null)}
          target={{ kind: 'expense', id: payFor.id, name: payFor.title, committed: payFin.committed, netPaid: payFin.paid, dueDate: payFor.payment_due_date }} />
      )}
    </div>
  )
}
