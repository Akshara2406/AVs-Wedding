import { deleteRow, insertRow, removeStoredFile, updateRow, uploadFile } from '../../lib/api'
import { supabase } from '../../lib/supabase'
import { nullable, optionalEmail, optionalPhone, requireAmount, requireText } from '../../lib/validations'
import { toVendorDocument } from '../../lib/normalize'
import type { DeliverableStatus, VendorDeliverable, VendorDocument } from '../../types'

export type VendorFormValues = {
  name: string; event_ids: string[]; all_events: boolean; category: string; contact_person: string; phone: string
  email: string; address: string; agreed_amount: string; payment_due_date: string; notes: string
}

export async function saveVendor(id: string | null, v: VendorFormValues) {
  const payload = {
    name: requireText(v.name, 'Please enter the service name.'),
    all_events: v.all_events,
    // Legacy single-event column: set only when exactly one event is chosen.
    event_id: !v.all_events && v.event_ids.length === 1 ? v.event_ids[0] : null,
    category: nullable(v.category),
    contact_person: nullable(v.contact_person),
    phone: optionalPhone(v.phone),
    email: optionalEmail(v.email),
    address: nullable(v.address),
    agreed_amount: requireAmount(v.agreed_amount, 'the agreed amount', { allowEmpty: true }) ?? 0,
    payment_due_date: v.payment_due_date || null,
    notes: nullable(v.notes),
  }
  let vendorId = id
  if (id) await updateRow('vendors', id, payload)
  else vendorId = String((await insertRow('vendors', payload)).id)
  await syncServiceEvents(vendorId!, v.all_events ? [] : v.event_ids)
}

/** Replace the set of events this service covers. */
async function syncServiceEvents(vendorId: string, eventIds: string[]) {
  const { error: delErr } = await supabase.from('vendor_events').delete().eq('vendor_id', vendorId)
  if (delErr) throw new Error(delErr.message)
  if (!eventIds.length) return
  const { error } = await supabase.from('vendor_events').insert(eventIds.map((event_id) => ({ vendor_id: vendorId, event_id })))
  if (error) throw new Error(error.message)
}

export async function deleteVendor(id: string, docs: VendorDocument[]) {
  await deleteRow('vendors', id)
  await Promise.all(docs.map((d) => removeStoredFile(d.file_path).catch(() => {})))
}

export type DeliverableFormValues = {
  title: string; description: string; due_date: string; status: DeliverableStatus; delivered_at: string; notes: string
}

export async function saveDeliverable(vendorId: string, id: string | null, v: DeliverableFormValues) {
  const done = v.status === 'delivered' || v.status === 'accepted'
  const payload = {
    vendor_id: vendorId,
    title: requireText(v.title, 'Please enter a deliverable title.'),
    description: nullable(v.description),
    due_date: v.due_date || null,
    status: v.status,
    delivered_at: done ? (v.delivered_at || new Date().toISOString().slice(0, 10)) : null,
    notes: nullable(v.notes),
  }
  if (id) await updateRow('vendor_deliverables', id, payload)
  else await insertRow('vendor_deliverables', payload)
}

export async function setDeliverableStatus(d: VendorDeliverable, status: DeliverableStatus) {
  const done = status === 'delivered' || status === 'accepted'
  await updateRow('vendor_deliverables', d.id, {
    status,
    delivered_at: done ? (d.delivered_at ?? new Date().toISOString().slice(0, 10)) : null,
  })
}

export const deleteDeliverable = (id: string) => deleteRow('vendor_deliverables', id)

export async function listVendorDocuments(vendorId: string) {
  const { data, error } = await supabase.from('vendor_documents').select('*').eq('vendor_id', vendorId).order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []).map(toVendorDocument)
}

export async function addVendorDocument(vendorId: string, file: File) {
  const path = await uploadFile(`vendors/${vendorId}`, file)
  try {
    await insertRow('vendor_documents', { vendor_id: vendorId, name: file.name, file_path: path })
  } catch (e) {
    await removeStoredFile(path).catch(() => {})
    throw e
  }
}

export async function removeVendorDocument(d: VendorDocument) {
  await deleteRow('vendor_documents', d.id)
  await removeStoredFile(d.file_path).catch(() => {})
}
