import { Pencil } from 'lucide-react'
import { StatusBadge } from '../../components/common/ui'
import Modal from '../../components/modals/Modal'
import { label } from '../../lib/constants'
import { formatDate } from '../../lib/utils/format'
import type { EventRecord, Guest, Invitation } from '../../types'

type Props = { guest: Guest; events: EventRecord[]; invitations: Invitation[]; canEdit: boolean; onEdit: () => void; onClose: () => void }

/** Read-only view of a guest — everyone with access can open it, no editing needed. */
export default function GuestDetails({ guest, events, invitations, canEdit, onEdit, onClose }: Props) {
  const mine = invitations.filter((i) => i.guest_id === guest.id)
  const eventName = new Map(events.map((e) => [e.id, e.name]))
  const rows: [string, string][] = [
    ['Whose guest', guest.relation ?? 'Not set'],
    ['Location', guest.address ?? 'Not added'],
    ['Phone', guest.phone ?? 'Not added'],
    ['Invite in person', guest.invite_in_person ? 'Yes' : 'No'],
    ['Accompanying guests', String(guest.accompanying_guests)],
  ]
  return (
    <Modal eyebrow="GUEST" title={guest.name} onClose={onClose}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose}>Close</button>
        {canEdit && <button className="btn btn-primary" type="button" onClick={onEdit}><Pencil size={15} /> Edit guest</button>}
      </>}>
      <dl className="detail-list">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        {guest.notes && <div><dt>Notes</dt><dd>{guest.notes}</dd></div>}
      </dl>
      <p className="eyebrow" style={{ margin: '18px 0 8px' }}>INVITATIONS</p>
      {mine.length === 0 ? <p className="muted">Not invited to any event yet.</p> : mine.map((i) => (
        <div className="list-row" key={i.id}>
          <span className="list-row-main"><strong>{eventName.get(i.event_id) ?? 'Event'}</strong>
            <span>{i.invitation_status === 'sent' ? `Invitation sent${i.invitation_sent_date ? ` on ${formatDate(i.invitation_sent_date)}` : ''}` : 'Invitation not sent yet'} · {i.attendee_count} attending</span>
            {(i.dietary_preference || i.special_requirements) && <span className="muted" style={{ fontSize: 12 }}>{[i.dietary_preference, i.special_requirements].filter(Boolean).join(' · ')}</span>}
          </span>
          <StatusBadge status={i.rsvp_status} />
        </div>
      ))}
      <p className="muted" style={{ marginTop: 10, fontSize: 12 }}>Overall RSVP: {label(guest.rsvp_status)}</p>
    </Modal>
  )
}
