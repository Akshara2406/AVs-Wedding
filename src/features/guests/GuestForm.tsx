import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { label } from '../../lib/constants'
import { INVITATION_STATUSES, RSVP_STATUSES, type EventRecord, type Guest, type Invitation } from '../../types'
import type { GuestFormValues, InviteDraft } from './guestService'

type Props = { guest: Guest | null; events: EventRecord[]; invitations: Invitation[]; saving: boolean; onClose: () => void; onSave: (v: GuestFormValues, d: InviteDraft[]) => Promise<void> }

export default function GuestForm({ guest, events, invitations, saving, onClose, onSave }: Props) {
  const [v, setV] = useState<GuestFormValues>({
    name: guest?.name ?? '', phone: guest?.phone ?? '', email: guest?.email ?? '', address: guest?.address ?? '',
    family_group: guest?.family_group ?? '', accompanying_guests: guest ? String(guest.accompanying_guests) : '0',
    notes: guest?.notes ?? '', rsvp_status: guest?.rsvp_status ?? 'pending',
  })
  const [drafts, setDrafts] = useState<InviteDraft[]>(() => events.map((e) => {
    const inv = invitations.find((i) => i.guest_id === guest?.id && i.event_id === e.id)
    return {
      event_id: e.id, id: inv?.id, invited: Boolean(inv), invitation_status: inv?.invitation_status ?? 'not_sent',
      rsvp_status: inv?.rsvp_status ?? 'pending', attendee_count: inv ? String(inv.attendee_count) : '',
      dietary_preference: inv?.dietary_preference ?? '', special_requirements: inv?.special_requirements ?? '',
      invitation_sent_date: inv?.invitation_sent_date ?? '',
    }
  }))
  const set = (k: keyof GuestFormValues, val: string) => setV((c) => ({ ...c, [k]: val }))
  const setDraft = (i: number, patch: Partial<InviteDraft>) => setDrafts((d) => d.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v, drafts) }

  return (
    <Modal size="lg" eyebrow="GUEST MANAGEMENT" title={guest ? 'Edit guest' : 'Add a guest'} onClose={onClose} locked={saving}
      subtitle="Choose exactly which celebrations this guest is invited to."
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="guest-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save guest'}</button>
      </>}>
      <form id="guest-form" className="form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Guest name" required full><input value={v.name} onChange={(e) => set('name', e.target.value)} required maxLength={140} /></Field>
          <Field label="Phone"><input type="tel" inputMode="tel" value={v.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 …" /></Field>
          <Field label="Email"><input type="email" value={v.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Family / group"><input value={v.family_group} onChange={(e) => set('family_group', e.target.value)} placeholder="e.g. Sharma family" /></Field>
          <Field label="Accompanying guests" hint="People coming with them (not counting the guest)."><input type="number" inputMode="numeric" min="0" max="500" step="1" value={v.accompanying_guests} onChange={(e) => set('accompanying_guests', e.target.value)} /></Field>
          <Field label="Address" full><input value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
          <Field label="Overall RSVP" hint="Used only when the guest has no event invitations."><select value={v.rsvp_status} onChange={(e) => set('rsvp_status', e.target.value)}>{RSVP_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
          <Field label="Notes" full><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>

        <div>
          <p className="eyebrow" style={{ marginBottom: 10 }}>EVENT INVITATIONS</p>
          {events.length === 0 && <p className="muted">Create an event first to invite guests.</p>}
          <div className="stack-sm">
            {drafts.map((d, i) => (
              <div key={d.event_id} className={`invite-card${d.invited ? ' on' : ''}`}>
                <label className="check"><input type="checkbox" checked={d.invited} onChange={(e) => setDraft(i, { invited: e.target.checked })} /><strong>{events[i].name}</strong></label>
                {d.invited && (
                  <div className="form-grid" style={{ marginTop: 10 }}>
                    <Field label="Invitation"><select value={d.invitation_status} onChange={(e) => setDraft(i, { invitation_status: e.target.value as InviteDraft['invitation_status'] })}>{INVITATION_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
                    <Field label="Sent on"><input type="date" value={d.invitation_sent_date} onChange={(e) => setDraft(i, { invitation_sent_date: e.target.value })} /></Field>
                    <Field label="RSVP"><select value={d.rsvp_status} onChange={(e) => setDraft(i, { rsvp_status: e.target.value as InviteDraft['rsvp_status'] })}>{RSVP_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
                    <Field label="Attendees" hint={`Blank = guest + accompanying (${1 + (Number(v.accompanying_guests) || 0)})`}><input type="number" inputMode="numeric" min="0" max="500" value={d.attendee_count} onChange={(e) => setDraft(i, { attendee_count: e.target.value })} /></Field>
                    <Field label="Dietary preference"><input value={d.dietary_preference} onChange={(e) => setDraft(i, { dietary_preference: e.target.value })} placeholder="Vegetarian, Jain…" /></Field>
                    <Field label="Special requirements"><input value={d.special_requirements} onChange={(e) => setDraft(i, { special_requirements: e.target.value })} placeholder="Wheelchair access…" /></Field>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
