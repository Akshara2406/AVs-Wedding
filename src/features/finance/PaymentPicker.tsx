import { useMemo, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { useWedding } from '../../hooks/dataContext'
import { money } from '../../lib/utils/format'
import type { PaymentType } from '../../types'
import PaymentModal from './PaymentModal'
import type { PaymentTarget } from './paymentService'

type Choice = { target: PaymentTarget; type: PaymentType }

/**
 * Record a payment from the Payments ledger. The payment is linked to the chosen service (or other
 * expense), so it also shows up under that service's tab and reduces its pending amount.
 */
export default function PaymentPicker({ defaultPayer, onClose }: { defaultPayer: string; onClose: () => void }) {
  const { data, finance } = useWedding()
  const [key, setKey] = useState('')
  const [chosen, setChosen] = useState<Choice | null>(null)

  const services = useMemo(() => data.vendors.map((v) => {
    const f = finance.vendors.get(v.id)
    return { v, pending: f?.outstanding ?? 0, paid: f?.paid ?? 0 }
  }).sort((a, b) => b.pending - a.pending), [data.vendors, finance.vendors])
  const expenses = useMemo(() => data.expenses.filter((e) => !e.vendor_id).map((e) => {
    const f = finance.expenses.get(e.id)
    return { e, pending: f?.outstanding ?? 0, paid: f?.paid ?? 0, committed: f?.committed ?? 0 }
  }), [data.expenses, finance.expenses])

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const [kind, id] = key.split(':')
    if (kind === 'v') {
      const s = services.find((x) => x.v.id === id); if (!s) return
      setChosen({ type: s.paid > 0 ? 'partial' : 'advance', target: { kind: 'vendor', id, name: s.v.category ? `${s.v.category} (${s.v.name})` : s.v.name, committed: s.v.agreed_amount, netPaid: s.paid, dueDate: s.v.payment_due_date } })
    } else if (kind === 'e') {
      const x = expenses.find((y) => y.e.id === id); if (!x) return
      setChosen({ type: x.paid > 0 ? 'partial' : 'advance', target: { kind: 'expense', id, name: x.e.title, committed: x.committed, netPaid: x.paid, dueDate: x.e.payment_due_date } })
    }
  }

  if (chosen) {
    const existing = data.payments.filter((p) => (chosen.target.kind === 'vendor' ? p.vendor_id : p.expense_id) === chosen.target.id)
    return <PaymentModal target={chosen.target} existing={existing} defaultPayer={defaultPayer} initialType={chosen.type} onClose={onClose} />
  }

  return (
    <Modal eyebrow="RECORD PAYMENT" title="Who is this payment for?" size="sm" onClose={onClose}
      subtitle="Pick the service or expense. The payment is added to that item, so its pending amount updates."
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="picker-form" disabled={!key}>Continue <ArrowRight size={16} /></button>
      </>}>
      <form id="picker-form" className="form" onSubmit={submit}>
        <Field label="Paying towards" required>
          <select value={key} onChange={(e) => setKey(e.target.value)} required>
            <option value="">Select a service or expense</option>
            {services.length > 0 && <optgroup label="Services">
              {services.map(({ v, pending }) => <option key={v.id} value={`v:${v.id}`}>{v.category ? `${v.category} — ${v.name}` : v.name} · {pending > 0 ? `${money(pending)} pending` : 'settled'}</option>)}
            </optgroup>}
            {expenses.length > 0 && <optgroup label="Other expenses">
              {expenses.map(({ e, pending }) => <option key={e.id} value={`e:${e.id}`}>{e.title} · {pending > 0 ? `${money(pending)} pending` : 'settled'}</option>)}
            </optgroup>}
          </select>
        </Field>
        {services.length === 0 && expenses.length === 0 && <p className="muted">Add a service or an expense first, then record payments against it.</p>}
      </form>
    </Modal>
  )
}
