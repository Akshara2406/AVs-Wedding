import { deleteRow, insertRow, updateRow, removeStoredFile, uploadFile } from '../../lib/api'
import { signedAmount } from '../../lib/finance'
import { nullable, requireAmount, ValidationError } from '../../lib/validations'
import { PAYMENT_TYPES, type Payment, type PaymentType } from '../../types'

export type PaymentTarget = {
  kind: 'vendor' | 'expense'
  id: string
  name: string
  committed: number
  netPaid: number
  /** Current "payment due by" date of the service / expense, if any. */
  dueDate?: string | null
}

export type PaymentFormValues = {
  amount: string
  date: string
  payment_type: PaymentType
  payment_method: string
  payer_name: string
  reference_number: string
  notes: string
  file: File | null
  /** Optional: when the next payment is due. Saved on the service / expense. */
  next_due_date: string
}

/** Throws ValidationError if the payment would make the balance inconsistent. */
export function validatePayment(target: PaymentTarget, v: PaymentFormValues, existing: Payment[]) {
  const amount = requireAmount(v.amount, 'the amount', { min: 0.01 })!
  if (!v.payer_name.trim()) throw new ValidationError('Please enter who paid (the payee).')
  if (!v.date) throw new ValidationError('Please select the payment date.')
  if (!(PAYMENT_TYPES as readonly string[]).includes(v.payment_type)) throw new ValidationError('Choose a payment type.')

  if (v.payment_type === 'refund') {
    if (amount > target.netPaid + 0.005) throw new ValidationError(`A refund cannot exceed the net amount paid so far (${target.netPaid}).`)
  } else if (target.committed > 0) {
    const outstanding = target.committed - target.netPaid
    if (amount > outstanding + 0.005) {
      throw new ValidationError(outstanding <= 0
        ? 'This is already fully paid. Record a refund, or increase the agreed amount first.'
        : `This payment exceeds the outstanding balance (${outstanding}). Reduce the amount or update the agreed amount first.`)
    }
  }

  const ref = v.reference_number.trim().toLowerCase()
  if (ref && existing.some((p) => (p.reference_number ?? '').trim().toLowerCase() === ref)) {
    throw new ValidationError(`A payment with reference "${v.reference_number.trim()}" is already recorded here — this looks like a duplicate.`)
  }
  return amount
}

export const looksDuplicate = (v: PaymentFormValues, existing: Payment[]) => {
  const amount = Number(v.amount)
  return existing.some((p) => p.amount === amount && p.date === v.date && p.payment_type === v.payment_type)
}

export async function addPayment(target: PaymentTarget, v: PaymentFormValues, existing: Payment[]) {
  const amount = validatePayment(target, v, existing)
  const receipt = v.file ? await uploadFile(`receipts/${target.kind}s/${target.id}`, v.file) : null
  try {
    await insertRow('payments', {
      ...(target.kind === 'vendor' ? { vendor_id: target.id } : { expense_id: target.id }),
      amount,
      payment_date: v.date,
      payment_type: v.payment_type,
      payment_method: nullable(v.payment_method),
      payer_name: nullable(v.payer_name),
      reference_number: nullable(v.reference_number),
      notes: nullable(v.notes),
      receipt_path: receipt,
    })
    if (v.next_due_date && v.next_due_date !== (target.dueDate ?? '')) {
      await updateRow(target.kind === 'vendor' ? 'vendors' : 'expenses', target.id, { payment_due_date: v.next_due_date })
    }
  } catch (e) {
    if (receipt) await removeStoredFile(receipt).catch(() => {})
    throw e
  }
}

export async function deletePayment(p: Payment) {
  await deleteRow('payments', p.id)
  if (p.receipt_path) await removeStoredFile(p.receipt_path).catch(() => {})
}

export const netOf = (list: Payment[]) => list.reduce((s, p) => s + signedAmount(p), 0)
