import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import EventPicker from '../../components/common/EventPicker'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { VENDOR_CATEGORIES } from '../../lib/constants'
import type { EventRecord, Vendor } from '../../types'
import type { VendorFormValues } from './vendorService'

type Props = { vendor: Vendor | null; events: EventRecord[]; defaultEventId?: string; saving: boolean; onClose: () => void; onSave: (v: VendorFormValues) => Promise<void> }

export default function VendorForm({ vendor, events, defaultEventId = '', saving, onClose, onSave }: Props) {
  const [v, setV] = useState<VendorFormValues>(() => ({
    name: vendor?.name ?? '', all_events: vendor?.all_events ?? false,
    event_ids: vendor ? vendor.event_ids : defaultEventId ? [defaultEventId] : [], category: vendor?.category ?? '',
    contact_person: vendor?.contact_person ?? '', phone: vendor?.phone ?? '', email: vendor?.email ?? '',
    address: vendor?.address ?? '', agreed_amount: vendor?.agreed_amount ? String(vendor.agreed_amount) : '',
    payment_due_date: vendor?.payment_due_date ?? '', notes: vendor?.notes ?? '',
  }))
  const set = (k: keyof VendorFormValues, val: string) => setV((c) => ({ ...c, [k]: val }))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v) }
  const legacy = v.category && !(VENDOR_CATEGORIES as readonly string[]).includes(v.category)

  return (
    <Modal eyebrow="SERVICES & BOOKINGS" title={vendor ? 'Edit service' : 'Add a service'} size="lg"
      subtitle="What you booked, who provides it, what was agreed and which events it covers. Contact details are optional." onClose={onClose} locked={saving}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="vendor-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save service'}</button>
      </>}>
      <form id="vendor-form" className="form form-grid" onSubmit={submit}>
        <Field label="Service category"><select value={v.category} onChange={(e) => set('category', e.target.value)}>
          <option value="">Select category</option>
          {legacy && <option value={v.category}>{v.category}</option>}
          {VENDOR_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select></Field>
        <Field label="Provider / company name" required><input value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Lens & Light Photography" required maxLength={140} /></Field>
        <Field label="Covers which events?" full hint="Pick one, several, or all. Amounts for a service that covers several events are split equally in the per-event totals.">
          <EventPicker events={events} value={{ all_events: v.all_events, event_ids: v.event_ids }} onChange={(x) => setV((c) => ({ ...c, ...x }))} noneHint="Nothing selected: shown as “not assigned to an event”." />
        </Field>
        <Field label="Contact person (optional)"><input value={v.contact_person} onChange={(e) => set('contact_person', e.target.value)} /></Field>
        <Field label="Phone (optional)"><input type="tel" inputMode="tel" value={v.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 …" /></Field>
        <Field label="Email (optional)"><input type="email" value={v.email} onChange={(e) => set('email', e.target.value)} placeholder="name@example.com" /></Field>
        <Field label="Address (optional)"><input value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="Agreed contract amount" hint="Payments are recorded separately; the balance is calculated for you."><input type="number" inputMode="decimal" min="0" step="1" value={v.agreed_amount} onChange={(e) => set('agreed_amount', e.target.value)} placeholder="0" /></Field>
        <Field label="Next payment due by (optional)"><input type="date" value={v.payment_due_date} onChange={(e) => set('payment_due_date', e.target.value)} /></Field>
        <Field label="Contract notes" full><textarea rows={3} value={v.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Scope, inclusions, exclusions, agreed terms…" /></Field>
      </form>
    </Modal>
  )
}
