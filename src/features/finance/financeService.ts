import { deleteRow, insertRow, removeStoredFile, saveCategoryBudget, saveSettings, updateRow, uploadFile } from '../../lib/api'
import { nullable, parseAmount, requireAmount, requireText, ValidationError } from '../../lib/validations'
import { supabase } from '../../lib/supabase'
import { todayISO } from '../../lib/utils/format'
import type { Expense } from '../../types'
import { addPayment } from './paymentService'

export type ExpenseFormValues = {
  title: string
  category: string
  /** Optional own category name, used when the category is "Miscellaneous". */
  custom_category: string
  all_events: boolean
  event_ids: string[]
  vendor_id: string
  amount: string
  expense_date: string
  payment_due_date: string
  notes: string
  file: File | null
  /** Optional payment recorded together with the expense (new or edit), and who paid it. */
  paid_amount: string
  paid_by: string
  paid_method: string
}

/** `paidSoFar` = net amount already paid on this expense (0 for a new one). */
export async function saveExpense(existing: Expense | null, v: ExpenseFormValues, paidSoFar = 0) {
  const amount = requireAmount(v.amount, 'the amount', { min: 0.01 })!
  const linked = Boolean(v.vendor_id)
  const paid = linked ? null : requireAmount(v.paid_amount, 'the amount paid', { allowEmpty: true })
  if (paid && !v.paid_by.trim()) throw new ValidationError('Please enter who paid (the payee).')
  if (paid && paid > amount - paidSoFar + 0.005) throw new ValidationError(`The payment cannot be more than the pending amount (${Math.max(0, amount - paidSoFar)}).`)
  const eventIds = linked || v.all_events ? [] : v.event_ids
  const category = v.category === 'Miscellaneous' && v.custom_category.trim() ? v.custom_category.trim() : v.category
  const receipt = v.file ? await uploadFile(`receipts/expenses/${existing?.id ?? 'new'}`, v.file) : null
  const payload = {
    title: requireText(v.title, 'Please enter the expense name.'),
    category: nullable(category),
    all_events: !linked && v.all_events,
    event_id: eventIds.length === 1 ? eventIds[0] : null,
    vendor_id: v.vendor_id || null,
    // One amount only: kept in both legacy columns so every total reads the same number.
    estimated_amount: amount,
    actual_amount: amount,
    expense_date: v.expense_date || null,
    payment_due_date: v.payment_due_date || null,
    notes: nullable(v.notes),
    ...(receipt ? { receipt_path: receipt } : {}),
  }
  try {
    let id = existing?.id ?? ''
    if (existing) {
      await updateRow('expenses', existing.id, payload)
      if (receipt && existing.receipt_path) await removeStoredFile(existing.receipt_path).catch(() => {})
    } else id = String((await insertRow('expenses', { ...payload, payment_status: 'unpaid' })).id)
    await syncExpenseEvents(id, eventIds)
    if (paid && paid > 0) {
      await addPayment({ kind: 'expense', id, name: payload.title, committed: amount, netPaid: paidSoFar }, {
        amount: String(paid), date: todayISO(), payment_type: paidSoFar + paid >= amount - 0.005 ? 'final' : paidSoFar > 0 ? 'partial' : 'advance',
        payment_method: v.paid_method, payer_name: v.paid_by, reference_number: '', notes: '', file: null, next_due_date: '',
      }, [])
    }
  } catch (e) {
    if (receipt) await removeStoredFile(receipt).catch(() => {})
    throw e
  }
}

async function syncExpenseEvents(expenseId: string, eventIds: string[]) {
  const { error: delErr } = await supabase.from('expense_events').delete().eq('expense_id', expenseId)
  if (delErr) throw new Error(delErr.message)
  if (!eventIds.length) return
  const { error } = await supabase.from('expense_events').insert(eventIds.map((event_id) => ({ expense_id: expenseId, event_id })))
  if (error) throw new Error(error.message)
}

export async function deleteExpense(e: Expense) {
  await deleteRow('expenses', e.id)
  if (e.receipt_path) await removeStoredFile(e.receipt_path).catch(() => {})
}

export async function saveOverallBudget(value: string) {
  if (value.trim() === '') return saveSettings({ total_budget: null })
  const n = parseAmount(value)
  if (!Number.isFinite(n) || n < 0) throw new ValidationError('Enter a valid non-negative budget.')
  return saveSettings({ total_budget: n })
}

export async function saveCategoryBudgetValue(category: string, value: string) {
  const n = value.trim() === '' ? 0 : parseAmount(value)
  if (!Number.isFinite(n) || n < 0) throw new ValidationError('Enter a valid non-negative budget.')
  return saveCategoryBudget(category, n)
}

export async function saveEventBudget(eventId: string, value: string) {
  const n = value.trim() === '' ? 0 : parseAmount(value)
  if (!Number.isFinite(n) || n < 0) throw new ValidationError('Enter a valid non-negative budget.')
  await updateRow('events', eventId, { budget: n })
}
