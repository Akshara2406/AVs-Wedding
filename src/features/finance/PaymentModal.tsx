import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { PAYMENT_METHODS, label } from '../../lib/constants'
import { MAX_FILE_BYTES } from '../../lib/api'
import { money, todayISO } from '../../lib/utils/format'
import { PAYMENT_TYPES, type Payment, type PaymentType } from '../../types'
import { useAction } from '../../hooks/useAction'
import { useWedding } from '../../hooks/dataContext'
import { knownPayers } from '../../lib/payers'
import { useConfirm } from '../../hooks/uiContext'
import { addPayment, looksDuplicate, type PaymentFormValues, type PaymentTarget } from './paymentService'

type Props = { target: PaymentTarget; existing: Payment[]; defaultPayer?: string; initialType?: PaymentType; onClose: () => void }

export default function PaymentModal({ target, existing, defaultPayer = '', initialType, onClose }: Props) {
  const { run, busy } = useAction()
  const { data } = useWedding()
  const payers = knownPayers(data.payments)
  const confirm = useConfirm()
  const outstanding = Math.max(0, target.committed - target.netPaid)
  const [v, setV] = useState<PaymentFormValues>({
    amount: initialType === 'final' ? String(Math.max(0, target.committed - target.netPaid) || '') : '', date: todayISO(),
    payment_type: initialType ?? (target.netPaid > 0 ? 'partial' : 'advance'),
    payment_method: 'UPI', payer_name: defaultPayer, reference_number: '', notes: '', file: null, next_due_date: target.dueDate ?? '',
  })
  const set = <K extends keyof PaymentFormValues>(k: K, val: PaymentFormValues[K]) => setV((c) => ({ ...c, [k]: val }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (looksDuplicate(v, existing)) {
      const ok = await confirm({ title: 'Possible duplicate payment', message: 'A payment with the same type, amount and date is already recorded. Record this one as well?', confirmLabel: 'Record anyway' })
      if (!ok) return
    }
    const ok = await run(() => addPayment(target, v, existing), v.payment_type === 'refund' ? 'Refund recorded.' : 'Payment recorded.')
    if (ok) onClose()
  }

  const fillOutstanding = () => set('amount', String(outstanding))

  return (
    <Modal eyebrow="RECORD PAYMENT" title={`Payment — ${target.name}`} onClose={onClose} locked={busy}
      subtitle={`Agreed ${money(target.committed)} · Paid ${money(target.netPaid)} · Pending ${money(outstanding)}`}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="payment-form" disabled={busy}><Save size={16} /> {busy ? 'Saving...' : 'Save payment'}</button>
      </>}>
      <form id="payment-form" className="form form-grid" onSubmit={submit}>
        <Field label="Payment type" required><select value={v.payment_type} onChange={(e) => set('payment_type', e.target.value as PaymentFormValues['payment_type'])}>{PAYMENT_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
        <Field label="Amount" required hint={outstanding > 0 && v.payment_type !== 'refund' ? undefined : undefined}>
          <input type="number" inputMode="decimal" min="0.01" step="0.01" value={v.amount} onChange={(e) => set('amount', e.target.value)} required />
        </Field>
        {outstanding > 0 && v.payment_type !== 'refund' && (
          <div className="field-full"><button className="link-btn" type="button" onClick={fillOutstanding}>Pay the full pending amount ({money(outstanding)})</button></div>
        )}
        <Field label="Date" required><input type="date" value={v.date} onChange={(e) => set('date', e.target.value)} required /></Field>
        <Field label="Method"><select value={v.payment_method} onChange={(e) => set('payment_method', e.target.value)}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Paid by" required hint="Who made this payment? Pick a name used before or type a new one."><input list="payer-names" value={v.payer_name} onChange={(e) => set('payer_name', e.target.value)} placeholder="Who paid?" required />
          <datalist id="payer-names">{payers.map((p) => <option key={p} value={p} />)}</datalist></Field>
        {target.committed > 0 && v.payment_type !== 'refund' && <Field label="Next payment due by (optional)" hint="Saved on this item and shown in Next 5 things."><input type="date" value={v.next_due_date} onChange={(e) => set('next_due_date', e.target.value)} /></Field>}
        <Field label="Reference / UTR"><input value={v.reference_number} onChange={(e) => set('reference_number', e.target.value)} placeholder="Transaction ID" /></Field>
        <Field label="Receipt (PDF or image)" full hint={`Optional · up to ${MAX_FILE_BYTES / 1024 / 1024} MB · stored privately`}>
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" onChange={(e) => set('file', e.target.files?.[0] ?? null)} />
        </Field>
        <Field label="Notes" full><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      </form>
    </Modal>
  )
}
