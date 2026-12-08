import { useState, type FormEvent } from 'react'
import { Info, Save } from 'lucide-react'
import EventPicker from '../../components/common/EventPicker'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../../lib/constants'
import { useWedding } from '../../hooks/dataContext'
import { knownPayers, payerNames } from '../../lib/payers'
import { money } from '../../lib/utils/format'
import type { EventRecord, Expense, Vendor } from '../../types'
import type { ExpenseFormValues } from './financeService'

type Props = { expense: Expense | null; events: EventRecord[]; vendors: Vendor[]; defaultPayer?: string; paidSoFar?: number; saving: boolean; onClose: () => void; onSave: (v: ExpenseFormValues) => Promise<void> }

export default function ExpenseForm({ expense, events, vendors, defaultPayer = '', paidSoFar = 0, saving, onClose, onSave }: Props) {
  const { data } = useWedding()
  const payers = knownPayers(data.payments)
  const earlier = expense ? payerNames(data.payments.filter((p) => p.expense_id === expense.id)) : ''
  const known = (c: string | null) => !!c && (EXPENSE_CATEGORIES as readonly string[]).includes(c)
  const amount = expense ? (expense.actual_amount ?? expense.estimated_amount) : 0
  const [v, setV] = useState<ExpenseFormValues>({
    title: expense?.title ?? '',
    // An older/custom category is shown under "Miscellaneous" with its own name filled in.
    category: expense ? (known(expense.category) ? expense.category! : expense.category ? 'Miscellaneous' : '') : '',
    custom_category: expense && expense.category && !known(expense.category) ? expense.category : '',
    all_events: expense?.all_events ?? false, event_ids: expense ? expense.event_ids : [],
    vendor_id: expense?.vendor_id ?? '', amount: amount ? String(amount) : '',
    expense_date: expense?.expense_date ?? '', payment_due_date: expense?.payment_due_date ?? '', notes: expense?.notes ?? '', file: null,
    paid_amount: '', paid_by: defaultPayer, paid_method: 'UPI',
  })
  const set = <K extends keyof ExpenseFormValues>(k: K, val: ExpenseFormValues[K]) => setV((c) => ({ ...c, [k]: val }))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v) }
  const linked = Boolean(v.vendor_id)

  return (
    <Modal size="lg" eyebrow="BUDGET & EXPENSES" title={expense ? 'Edit expense' : 'Add an expense'} onClose={onClose} locked={saving}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="expense-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save expense'}</button>
      </>}>
      <form id="expense-form" className="form form-grid" onSubmit={submit}>
        <Field label="Expense" required full><input value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Return gifts" required maxLength={160} /></Field>
        <Field label="Category"><select value={v.category} onChange={(e) => set('category', e.target.value)}>
          <option value="">Select category</option>
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Amount" required><input type="number" inputMode="decimal" min="0.01" step="0.01" value={v.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0" required /></Field>
        {v.category === 'Miscellaneous' && (
          <Field label="Your own category (optional)" full hint="e.g. Pooja items, Return gifts, Photo frames. Leave empty to keep “Miscellaneous”.">
            <input value={v.custom_category} onChange={(e) => set('custom_category', e.target.value)} maxLength={60} placeholder="Type a category name" />
          </Field>
        )}
        <Field label="Part of an existing service? (optional)" full hint="Choose a service such as Makeup or Photography to record this inside it.">
          <select value={v.vendor_id} onChange={(e) => set('vendor_id', e.target.value)}>
            <option value="">No, this is a separate expense</option>
            {vendors.map((x) => <option key={x.id} value={x.id}>{x.category ? `${x.category} — ${x.name}` : x.name}</option>)}
          </select>
        </Field>
        {linked ? (
          <p className="feedback info field-full" style={{ display: 'flex', gap: 10 }}><Info size={16} style={{ flex: 'none', marginTop: 3 }} />
            <span>This is recorded as a line item <strong>inside</strong> the service. It uses the service's events, is not added on top of its agreed amount, and payments are recorded on the service, so nothing is counted twice.</span></p>
        ) : (
          <Field label="Which events is this for?" full hint="Pick one, several, or All events. Leave empty for a shared expense. An amount for several events is split equally between them in the per-event totals.">
            <EventPicker events={events} value={{ all_events: v.all_events, event_ids: v.event_ids }} onChange={(x) => setV((c) => ({ ...c, ...x }))} noneHint="Nothing selected: shown as a shared expense." />
          </Field>
        )}
        <Field label="Expense date (optional)"><input type="date" value={v.expense_date} onChange={(e) => set('expense_date', e.target.value)} /></Field>
        <Field label="Payment due by (optional)"><input type="date" value={v.payment_due_date} onChange={(e) => set('payment_due_date', e.target.value)} /></Field>
        {!linked && (
          <>
            <p className="field-full eyebrow" style={{ margin: '6px 0 -4px' }}>PAYMENT (OPTIONAL)</p>
            {expense && <p className="field-full muted" style={{ margin: 0, fontSize: 13 }}>Paid so far: <strong>{money(paidSoFar)}</strong>{earlier ? ` by ${earlier}` : ''}. Add another payment below if you paid more.</p>}
            <Field label={expense ? 'Paid now: amount' : 'Paid already: amount'}><input type="number" inputMode="decimal" min="0" step="0.01" value={v.paid_amount} onChange={(e) => set('paid_amount', e.target.value)} placeholder="0" /></Field>
            <Field label="Paid by" required={Boolean(v.paid_amount)} hint="Who made this payment?"><input list="expense-payer-names" value={v.paid_by} onChange={(e) => set('paid_by', e.target.value)} placeholder="Who paid?" required={Boolean(v.paid_amount)} />
              <datalist id="expense-payer-names">{payers.map((p) => <option key={p} value={p} />)}</datalist></Field>
            {v.paid_amount && <Field label="Paid via"><select value={v.paid_method} onChange={(e) => set('paid_method', e.target.value)}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></Field>}
          </>
        )}
        <Field label={expense?.receipt_path ? 'Replace attachment (optional)' : 'Receipt / attachment (optional)'} full hint="PDF or image, up to 10 MB, stored privately."><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" onChange={(e) => set('file', e.target.files?.[0] ?? null)} /></Field>
        <Field label="Notes (optional)" full><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      </form>
    </Modal>
  )
}
