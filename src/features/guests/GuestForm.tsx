import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { GUEST_RELATIONS, label } from '../../lib/constants'
import { RSVP_STATUSES, type EventRecord, type Guest, type Invitation } from '../../types'
import type { GuestFormValues, InviteDraft } from './guestService'

type Props = { extraRelations?: string[]; guest: Guest | null; events: EventRecord[]; invitations: Invitation[]; saving: boolean; onClose: () => void; onSave: (v: GuestFormValues, d: InviteDraft[]) => Promise<void> }

export default function GuestForm({ extraRelations = [], guest, events, invitations, saving, onClose, onSave }: Props) {
  const [v, setV] = useState<GuestFormValues>({
    name: guest?.name ?? '', phone: guest?.phone ?? '', address: guest?.address ?? '',
    relation: guest?.relation ?? '', invite_in_person: guest?.invite_in_person ?? false, accompanying_guests: guest ? String(guest.accompanying_guests) : '0',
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
  const set = <K extends keyof GuestFormValues>(k: K, val: GuestFormValues[K]) => setV((c) => ({ ...c, [k]: val }))
  const setDraft = (i: number, patch: Partial<InviteDraft>) => setDrafts((d) => d.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v, drafts) }

  return (
    <Modal size="lg" eyebrow="GUEST MANAGEMENT" title={guest ? 'Edit guest' : 'Add a guest'} onClose={onClose} locked={saving}
      subtitle="Add the guest and, in the same place, track which invitations are sent."
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="guest-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save guest'}</button>
      </>}>
      <form id="guest-form" className="form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Guest name" required full><input value={v.name} onChange={(e) => set('name', e.target.value)} required maxLength={140} /></Field>
          <Field label="Contact number (optional)"><input type="tel" inputMode="tel" value={v.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 …" /></Field>
          <Field label="Whose guest? Relation / side (optional)" hint="Pick one or type your own.">
            <input list="guest-relations" value={v.relation} onChange={(e) => set('relation', e.target.value)} placeholder="e.g. Mom's side, My friend" maxLength={60} />
            <datalist id="guest-relations">{[...GUEST_RELATIONS, ...extraRelations].map((r) => <option key={r} value={r} />)}</datalist>
          </Field>
          <Field label="Accompanying guests" hint="People coming with them (not counting the guest)."><input type="number" inputMode="numeric" min="0" max="500" step="1" value={v.accompanying_guests} onChange={(e) => set('accompanying_guests', e.target.value)} /></Field>
          <Field label="Location (optional)" full hint="Town / city, e.g. Chennai. A guest with the same name, side and location is treated as the same person: adding them again just adds the new events."><input value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
          <label className="check field-full" style={{ gap: 10 }}><input type="checkbox" checked={v.invite_in_person} onChange={(e) => set('invite_in_person', e.target.checked)} /><span><strong>Invite in person</strong> <span className="muted">— we need to visit / invite them personally</span></span></label>
          <Field label="Overall RSVP" hint="Used only when the guest has no event invitations."><select value={v.rsvp_status} onChange={(e) => set('rsvp_status', e.target.value as GuestFormValues['rsvp_status'])}>{RSVP_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
          <Field label="Notes" full><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>

        <div>
          <div className="row-between" style={{ marginBottom: 10 }}>
            <div><p className="eyebrow">INVITATION CHECKLIST</p><p className="muted" style={{ fontSize: 13 }}>Tick the events this guest is invited to, and tick “Sent” once their invitation has gone out.</p></div>
            {events.length > 1 && <span className="row">
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDrafts((d) => d.map((x) => ({ ...x, invited: true })))}>Invite to all</button>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDrafts((d) => d.map((x) => ({ ...x, invited: x.invited && x.invitation_status === 'sent' })))}>Clear unsent</button>
            </span>}
          </div>
          {events.length === 0 && <p className="muted">Create an event first to invite guests.</p>}
          <div className="invite-checklist" role="group" aria-label="Invitations by event">
            <div className="invite-head" aria-hidden="true"><span>Event</span><span>Invited</span><span>Sent</span></div>
            {drafts.map((d, i) => (
              <div key={d.event_id} className={`invite-card${d.invited ? ' on' : ''}`}>
                <div className="invite-row">
                  <strong>{events[i].name}</strong>
                  <label className="check invite-cell"><input type="checkbox" checked={d.invited} onChange={(e) => setDraft(i, e.target.checked ? { invited: true } : { invited: false, invitation_status: 'not_sent', invitation_sent_date: '' })} aria-label={`Invited to ${events[i].name}`} /><span className="invite-lbl">Invited</span></label>
                  <label className="check invite-cell"><input type="checkbox" checked={d.invited && d.invitation_status === 'sent'} disabled={!d.invited}
                    onChange={(e) => setDraft(i, e.target.checked ? { invitation_status: 'sent', invitation_sent_date: d.invitation_sent_date || new Date().toISOString().slice(0, 10) } : { invitation_status: 'not_sent', invitation_sent_date: '' })} aria-label={`Invitation sent for ${events[i].name}`} /><span className="invite-lbl">Sent</span></label>
                </div>
                {d.invited && (
                  <details className="invite-more">
                    <summary>RSVP and details{d.invitation_status === 'sent' && d.invitation_sent_date ? ` · sent ${d.invitation_sent_date}` : ''}</summary>
                    <div className="form-grid" style={{ marginTop: 10 }}>
                      {d.invitation_status === 'sent' && <Field label="Sent on"><input type="date" value={d.invitation_sent_date} onChange={(e) => setDraft(i, { invitation_sent_date: e.target.value })} /></Field>}
                      <Field label="RSVP"><select value={d.rsvp_status} onChange={(e) => setDraft(i, { rsvp_status: e.target.value as InviteDraft['rsvp_status'] })}>{RSVP_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
                      <Field label="Attendees" hint={`Blank = guest + accompanying (${1 + (Number(v.accompanying_guests) || 0)})`}><input type="number" inputMode="numeric" min="0" max="500" value={d.attendee_count} onChange={(e) => setDraft(i, { attendee_count: e.target.value })} /></Field>
                      <Field label="Dietary preference"><input value={d.dietary_preference} onChange={(e) => setDraft(i, { dietary_preference: e.target.value })} placeholder="Vegetarian, Jain…" /></Field>
                      <Field label="Special requirements"><input value={d.special_requirements} onChange={(e) => setDraft(i, { special_requirements: e.target.value })} placeholder="Wheelchair access…" /></Field>
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
