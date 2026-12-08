import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { VENDOR_CATEGORIES } from '../../lib/constants'
import type { EventRecord, Vendor } from '../../types'
import type { VendorFormValues } from './vendorService'

type Props = { vendor: Vendor | null; events: EventRecord[]; defaultEventId?: string; saving: boolean; onClose: () => void; onSave: (v: VendorFormValues) => Promise<void> }

export default function VendorForm({ vendor, events, defaultEventId = '', saving, onClose, onSave }: Props) {
  const [v, setV] = useState<VendorFormValues>(() => ({
    name: vendor?.name ?? '', event_id: vendor?.event_id ?? defaultEventId, category: vendor?.category ?? '',
    contact_person: vendor?.contact_person ?? '', phone: vendor?.phone ?? '', email: vendor?.email ?? '',
    address: vendor?.address ?? '', agreed_amount: vendor?.agreed_amount ? String(vendor.agreed_amount) : '',
    payment_due_date: vendor?.payment_due_date ?? '', notes: vendor?.notes ?? '',
  }))
  const set = (k: keyof VendorFormValues, val: string) => setV((c) => ({ ...c, [k]: val }))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v) }
  const legacy = v.category && !(VENDOR_CATEGORIES as readonly string[]).includes(v.category)

  return (
    <Modal eyebrow="VENDOR MANAGEMENT" title={vendor ? 'Edit vendor' : 'Add a vendor'} size="lg"
      subtitle="Keep the agreed contract and contact information together." onClose={onClose} locked={saving}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="vendor-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save vendor'}</button>
      </>}>
      <form id="vendor-form" className="form form-grid" onSubmit={submit}>
        <Field label="Vendor / company name" required full><input value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Lens & Light Photography" required maxLength={140} /></Field>
        <Field label="Category"><select value={v.category} onChange={(e) => set('category', e.target.value)}>
          <option value="">Select category</option>
          {legacy && <option value={v.category}>{v.category}</option>}
          {VENDOR_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select></Field>
        <Field label="Associated event"><select value={v.event_id} onChange={(e) => set('event_id', e.target.value)}>
          <option value="">Shared / not assigned</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </select></Field>
        <Field label="Contact person"><input value={v.contact_person} onChange={(e) => set('contact_person', e.target.value)} /></Field>
        <Field label="Phone"><input type="tel" inputMode="tel" value={v.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 …" /></Field>
        <Field label="Email"><input type="email" value={v.email} onChange={(e) => set('email', e.target.value)} placeholder="vendor@example.com" /></Field>
        <Field label="Address"><input value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="Agreed contract amount" hint="Payments are recorded separately; the balance is calculated for you."><input type="number" inputMode="decimal" min="0" step="1" value={v.agreed_amount} onChange={(e) => set('agreed_amount', e.target.value)} placeholder="0" /></Field>
        <Field label="Next payment due by"><input type="date" value={v.payment_due_date} onChange={(e) => set('payment_due_date', e.target.value)} /></Field>
        <Field label="Contract notes" full><textarea rows={3} value={v.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Scope, inclusions, exclusions, agreed terms…" /></Field>
      </form>
    </Modal>
  )
}
