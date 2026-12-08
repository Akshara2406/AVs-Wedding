import { useState, type FormEvent } from 'react'
import { Info, Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { EXPENSE_CATEGORIES } from '../../lib/constants'
import type { EventRecord, Expense, Vendor } from '../../types'
import type { ExpenseFormValues } from './financeService'

type Props = { expense: Expense | null; events: EventRecord[]; vendors: Vendor[]; saving: boolean; onClose: () => void; onSave: (v: ExpenseFormValues) => Promise<void> }

export default function ExpenseForm({ expense, events, vendors, saving, onClose, onSave }: Props) {
  const [v, setV] = useState<ExpenseFormValues>({
    title: expense?.title ?? '', category: expense?.category ?? '', event_id: expense?.event_id ?? '', vendor_id: expense?.vendor_id ?? '',
    estimated_amount: expense?.estimated_amount ? String(expense.estimated_amount) : '',
    actual_amount: expense?.actual_amount != null ? String(expense.actual_amount) : '',
    expense_date: expense?.expense_date ?? '', payment_due_date: expense?.payment_due_date ?? '', notes: expense?.notes ?? '', file: null,
  })
  const set = (k: keyof ExpenseFormValues, val: string) => setV((c) => ({ ...c, [k]: val }))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v) }
  const legacy = v.category && !(EXPENSE_CATEGORIES as readonly string[]).includes(v.category)

  return (
    <Modal size="lg" eyebrow="BUDGET & EXPENSES" title={expense ? 'Edit expense' : 'Add an expense'} onClose={onClose} locked={saving}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="expense-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save expense'}</button>
      </>}>
      <form id="expense-form" className="form form-grid" onSubmit={submit}>
        <Field label="Expense" required full><input value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Return gifts" required maxLength={160} /></Field>
        <Field label="Category"><select value={v.category} onChange={(e) => set('category', e.target.value)}>
          <option value="">Select category</option>{legacy && <option value={v.category}>{v.category}</option>}
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Event"><select value={v.event_id} onChange={(e) => set('event_id', e.target.value)}><option value="">Shared / all events</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}</select></Field>
        <Field label="Vendor (optional)" full><select value={v.vendor_id} onChange={(e) => set('vendor_id', e.target.value)}><option value="">None — stand-alone expense</option>{vendors.map((x) => <option key={x.id} value={x.id}>{x.name}{x.category ? ` (${x.category})` : ''}</option>)}</select></Field>
        {v.vendor_id && (
          <p className="feedback info field-full" style={{ display: 'flex', gap: 10 }}><Info size={16} style={{ flex: 'none', marginTop: 3 }} />
            <span>This is recorded as a line item <strong>inside</strong> the vendor's contract. It is not added on top of the agreed amount, and payments are recorded on the vendor — so nothing is counted twice.</span></p>
        )}
        <Field label="Estimated amount"><input type="number" inputMode="decimal" min="0" step="0.01" value={v.estimated_amount} onChange={(e) => set('estimated_amount', e.target.value)} placeholder="0" /></Field>
        <Field label="Actual amount" hint="Leave blank until the final amount is known."><input type="number" inputMode="decimal" min="0" step="0.01" value={v.actual_amount} onChange={(e) => set('actual_amount', e.target.value)} placeholder="Same as estimate" /></Field>
        <Field label="Expense date"><input type="date" value={v.expense_date} onChange={(e) => set('expense_date', e.target.value)} /></Field>
        <Field label="Payment due by"><input type="date" value={v.payment_due_date} onChange={(e) => set('payment_due_date', e.target.value)} /></Field>
        <Field label={expense?.receipt_path ? 'Replace receipt / attachment' : 'Receipt / attachment'} full hint="PDF or image, up to 10 MB, stored privately."><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" onChange={(e) => setV((c) => ({ ...c, file: e.target.files?.[0] ?? null }))} /></Field>
        <Field label="Notes" full><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      </form>
    </Modal>
  )
}
