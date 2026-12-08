import { insertRow, saveSettings, updateRow } from '../../lib/api'
import { supabase } from '../../lib/supabase'
import { EXPECTED_SCHEMA, EXPORT_TABLES } from '../../lib/schema'
import { downloadCsv, downloadFile } from '../../lib/utils/csv'
import { requireText, ValidationError } from '../../lib/validations'

export async function saveProfileName(name: string) {
  const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } })
  if (error) throw new Error(error.message)
}

export async function saveWeddingConfig(v: { wedding_name: string; currency: string; reminder_days: string }) {
  const days = Number(v.reminder_days)
  if (!Number.isInteger(days) || days < 1 || days > 90) throw new ValidationError('Reminder window must be a whole number of days between 1 and 90.')
  await saveSettings({ wedding_name: requireText(v.wedding_name, 'Enter a wedding name.'), currency: v.currency, reminder_days: days })
}

export const saveNotificationPrefs = (p: { notify_tasks: boolean; notify_payments: boolean; notify_deliverables: boolean }) => saveSettings(p)

export async function setEventStatus(id: string, status: string) { await updateRow('events', id, { status }) }

export async function fetchTable(table: string) {
  const { data, error } = await supabase.from(table).select('*')
  if (error) throw new Error(`${table}: ${error.message}`)
  return (data ?? []) as Record<string, unknown>[]
}

export async function exportEverythingJson() {
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), app: "AV's Wedding" }
  for (const t of EXPORT_TABLES) {
    try { out[t] = await fetchTable(t) } catch (e) { out[t] = { error: e instanceof Error ? e.message : String(e) } }
  }
  downloadFile(`avs-wedding-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json')
}

export async function exportTableCsv(table: string) {
  const rows = await fetchTable(table)
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  downloadCsv(`${table}.csv`, headers.length ? headers : EXPECTED_SCHEMA[table] ?? [], rows.map((r) => headers.map((h) => (typeof r[h] === 'object' && r[h] !== null ? JSON.stringify(r[h]) : r[h]))))
}

export type AccessRequest = { id: string; email: string; requested_by: string | null; status: string; created_at?: string }

export async function listAccessRequests() {
  const { data, error } = await supabase.from('access_requests').select('*')
  if (error) throw new Error(error.message)
  return ((data ?? []) as AccessRequest[]).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
}

export async function approveAccess(req: AccessRequest, role: string) {
  if (!req.requested_by) throw new Error('This request has no user id; ask the person to sign in again.')
  await insertRow('wedding_members', { email: req.email.toLowerCase(), user_id: req.requested_by, role })
  await updateRow('access_requests', req.id, { status: 'approved' })
}
export const rejectAccess = (req: AccessRequest) => updateRow('access_requests', req.id, { status: 'rejected' })

export type CheckRow = { table: string; ok: boolean; message: string }

export async function runSchemaCheck(): Promise<CheckRow[]> {
  const rows: CheckRow[] = []
  for (const [table, cols] of Object.entries(EXPECTED_SCHEMA)) {
    const { error } = await supabase.from(table).select(cols.join(',')).limit(1)
    rows.push({ table, ok: !error, message: error ? error.message : `${cols.length} columns readable` })
  }
  const bucket = await supabase.storage.from('wedding-files').list('', { limit: 1 })
  rows.push({ table: 'storage: wedding-files', ok: !bucket.error, message: bucket.error ? bucket.error.message : 'Private bucket reachable' })
  return rows
}
