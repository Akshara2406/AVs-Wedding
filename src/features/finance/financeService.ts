import { deleteRow, insertRow, removeStoredFile, saveCategoryBudget, saveSettings, updateRow, uploadFile } from '../../lib/api'
import { nullable, parseAmount, requireAmount, requireText, ValidationError } from '../../lib/validations'
import type { Expense } from '../../types'

export type ExpenseFormValues = {
  title: string; category: string; event_id: string; vendor_id: string
  estimated_amount: string; actual_amount: string; expense_date: string; payment_due_date: string
  notes: string; file: File | null
}

export async function saveExpense(existing: Expense | null, v: ExpenseFormValues) {
  const estimated = requireAmount(v.estimated_amount, 'the estimated amount', { allowEmpty: true }) ?? 0
  const actual = requireAmount(v.actual_amount, 'the actual amount', { allowEmpty: true })
  if (estimated === 0 && actual === null) throw new ValidationError('Enter an estimated or an actual amount.')
  const receipt = v.file ? await uploadFile(`receipts/expenses/${existing?.id ?? 'new'}`, v.file) : null
  const payload = {
    title: requireText(v.title, 'Please enter the expense title.'),
    category: nullable(v.category),
    event_id: v.event_id || null,
    vendor_id: v.vendor_id || null,
    estimated_amount: estimated,
    actual_amount: actual,
    expense_date: v.expense_date || null,
    payment_due_date: v.payment_due_date || null,
    notes: nullable(v.notes),
    ...(receipt ? { receipt_path: receipt } : {}),
  }
  try {
    if (existing) {
      await updateRow('expenses', existing.id, payload)
      if (receipt && existing.receipt_path) await removeStoredFile(existing.receipt_path).catch(() => {})
    } else await insertRow('expenses', { ...payload, payment_status: 'unpaid' })
  } catch (e) {
    if (receipt) await removeStoredFile(receipt).catch(() => {})
    throw e
  }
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
