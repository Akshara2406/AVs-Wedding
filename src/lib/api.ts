import { supabase, FILES_BUCKET } from './supabase'
import {
  defaultSettings, toChecklistItem, toDeliverable, toEvent, toExpense, toGuest,
  toInvitation, toPayment, toSettings, toTask, toVendor,
} from './normalize'
import type { CategoryBudget, WeddingData } from '../types'

type Row = Record<string, unknown>

export type LoadResult = { data: WeddingData; warnings: string[] }

async function selectAll(table: string, order?: { column: string; ascending?: boolean }) {
  let q = supabase.from(table).select('*')
  if (order) q = q.order(order.column, { ascending: order.ascending ?? true, nullsFirst: false })
  const { data, error } = await q
  if (error) throw new Error(`${table}: ${error.message}`)
  return (data ?? []) as Row[]
}

/** Optional tables (added by the new migrations) degrade gracefully with a warning. */
async function selectOptional(table: string, warnings: string[]) {
  const { data, error } = await supabase.from(table).select('*')
  if (error) {
    warnings.push(`${table}: ${error.message}`)
    return [] as Row[]
  }
  return (data ?? []) as Row[]
}

export async function loadWeddingData(): Promise<LoadResult> {
  const warnings: string[] = []
  const [events, vendors, deliverables, payments, expenses, tasks, checklist, guests, invitations, settingsRows, catRows, vendorEventRows, taskEventRows, expenseEventRows] =
    await Promise.all([
      selectAll('events', { column: 'event_date' }),
      selectAll('vendors', { column: 'name' }),
      selectAll('vendor_deliverables', { column: 'due_date' }),
      selectAll('payments'),
      selectAll('expenses'),
      selectAll('tasks', { column: 'due_date' }),
      selectOptional('task_checklist_items', warnings),
      selectAll('guests'),
      selectAll('guest_event_invitations'),
      selectOptional('wedding_settings', warnings),
      selectOptional('category_budgets', warnings),
      selectOptional('vendor_events', warnings),
      selectOptional('task_events', warnings),
      selectOptional('expense_events', warnings),
    ])

  const linkMap = (rows: Row[], key: string) => {
    const m = new Map<string, string[]>()
    for (const r of rows) {
      const a = String(r[key] ?? ''), e = String(r.event_id ?? '')
      if (a && e) m.set(a, [...(m.get(a) ?? []), e])
    }
    return m
  }
  const vendorLinks = linkMap(vendorEventRows, 'vendor_id')
  const taskLinks = linkMap(taskEventRows, 'task_id')
  const expenseLinks = linkMap(expenseEventRows, 'expense_id')

  const categoryBudgets: CategoryBudget[] = catRows.map((r) => ({
    category: String(r.category ?? ''),
    amount: Number(r.amount ?? 0),
  }))

  return {
    warnings,
    data: {
      events: events.map(toEvent),
      vendors: vendors.map((r) => toVendor(r, vendorLinks)),
      deliverables: deliverables.map(toDeliverable),
      payments: payments.map(toPayment).sort((a, b) => b.date.localeCompare(a.date)),
      expenses: expenses.map((r) => toExpense(r, expenseLinks)),
      tasks: tasks.map((r) => toTask(r, taskLinks)),
      checklist: checklist.map(toChecklistItem).sort((a, b) => a.sort_order - b.sort_order),
      guests: guests.map(toGuest).sort((a, b) => a.name.localeCompare(b.name)),
      invitations: invitations.map(toInvitation),
      categoryBudgets,
      settings: settingsRows[0] ? toSettings(settingsRows[0]) : defaultSettings,
    },
  }
}

export async function insertRow(table: string, payload: Row) {
  const { data, error } = await supabase.from(table).insert(payload).select().single()
  if (error) throw new Error(error.message)
  return data as Row
}

export async function insertRows(table: string, payload: Row[]) {
  if (!payload.length) return []
  const { data, error } = await supabase.from(table).insert(payload).select()
  if (error) throw new Error(error.message)
  return (data ?? []) as Row[]
}

export async function updateRow(table: string, id: string, payload: Row) {
  const { error } = await supabase.from(table).update(payload).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteRow(table: string, id: string) {
  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// ---------- Files (private storage bucket, accessed through short-lived signed URLs) ----------

export const MAX_FILE_BYTES = 10 * 1024 * 1024
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']

export async function uploadFile(folder: string, file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error('Files must be 10 MB or smaller.')
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error('Only PDF, JPG, PNG, WebP or HEIC files can be attached.')
  const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80)
  const path = `${folder}/${crypto.randomUUID()}-${safe}`
  const { error } = await supabase.storage.from(FILES_BUCKET).upload(path, file, { upsert: false, contentType: file.type })
  if (error) throw new Error(`Upload failed: ${error.message}`)
  return path
}

export async function openStoredFile(path: string) {
  const { data, error } = await supabase.storage.from(FILES_BUCKET).createSignedUrl(path, 120)
  if (error || !data) throw new Error(error?.message ?? 'Unable to open file.')
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
}

export async function removeStoredFile(path: string) {
  await supabase.storage.from(FILES_BUCKET).remove([path])
}

// ---------- Settings & budgets ----------

export async function saveSettings(values: Partial<Row>) {
  const { error } = await supabase.from('wedding_settings').upsert({ id: 1, ...values, updated_at: new Date().toISOString() })
  if (error) throw new Error(error.message)
}

export async function saveCategoryBudget(category: string, amount: number) {
  if (amount <= 0) {
    const { error } = await supabase.from('category_budgets').delete().eq('category', category)
    if (error) throw new Error(error.message)
    return
  }
  const { error } = await supabase.from('category_budgets').upsert({ category, amount }, { onConflict: 'category' })
  if (error) throw new Error(error.message)
}
