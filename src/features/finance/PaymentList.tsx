import { CreditCard, Paperclip, Trash2 } from 'lucide-react'
import { StatusBadge } from '../../components/common/ui'
import { openStoredFile } from '../../lib/api'
import { signedAmount } from '../../lib/finance'
import { formatDate, money } from '../../lib/utils/format'
import { useAction } from '../../hooks/useAction'
import { useConfirm, useToast } from '../../hooks/uiContext'
import { errorMessage } from '../../lib/validations'
import type { Payment } from '../../types'
import { deletePayment } from './paymentService'

export default function PaymentList({ payments, canEdit }: { payments: Payment[]; canEdit: boolean }) {
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const toast = useToast()

  const remove = async (p: Payment) => {
    const ok = await confirm({ title: 'Delete this payment?', message: `${money(p.amount)} on ${formatDate(p.date)} will be removed and the balance recalculated. This cannot be undone.`, danger: true, confirmLabel: 'Delete payment' })
    if (ok) await run(() => deletePayment(p), 'Payment deleted.')
  }
  const open = async (path: string) => { try { await openStoredFile(path) } catch (e) { toast(errorMessage(e), 'error') } }

  if (!payments.length) return <div className="state-box compact"><CreditCard size={20} /><p>No payments recorded yet.</p></div>
  return (
    <div className="list">
      {payments.map((p) => (
        <div className="list-row" key={p.id}>
          <span className="list-row-main">
            <strong className="num">{signedAmount(p) < 0 ? '−' : ''}{money(p.amount)} <StatusBadge status={p.payment_type} /></strong>
            <span>{formatDate(p.date)} · {p.payment_method ?? 'Method not recorded'}{p.payer_name ? ` · by ${p.payer_name}` : ''}</span>
            {p.reference_number && <span>Ref: {p.reference_number}</span>}
            {p.notes && <span>{p.notes}</span>}
          </span>
          <span className="row" style={{ gap: 6, flex: 'none' }}>
            {p.receipt_path && <button className="icon-btn" type="button" onClick={() => void open(p.receipt_path!)} aria-label="Open receipt"><Paperclip size={15} /></button>}
            {canEdit && <button className="icon-btn" type="button" onClick={() => void remove(p)} disabled={busy} aria-label="Delete payment"><Trash2 size={15} /></button>}
          </span>
        </div>
      ))}
    </div>
  )
}
