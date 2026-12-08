import { useMemo, useState } from 'react'
import { CheckCircle2, Clock, Download, Mail, Pencil, Plus, RefreshCw, Search, Trash2, Upload, UserCheck, Users, UserX } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState, PageHeader, StatCard, StatusBadge } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useConfirm, useToast } from '../../hooks/uiContext'
import { label } from '../../lib/constants'
import { guestStats } from '../../lib/stats'
import { RSVP_STATUSES, type Guest } from '../../types'
import GuestDetails from './GuestDetails'
import GuestForm from './GuestForm'
import GuestImport from './GuestImport'
import { bulkInvite, deleteGuest, duplicateGroups, mergeDuplicateGuests, exportGuests, exportInvitations, saveGuest, setInvitationSent, type GuestFormValues, type InviteDraft, type SaveResult } from './guestService'
import './guests.css'

export default function GuestsPage() {
  const { canEdit } = useAuth()
  const { data, loading, loaded, error, reload } = useWedding()
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const toast = useToast()
  const [editing, setEditing] = useState<Guest | null | undefined>(undefined)
  const [viewing, setViewing] = useState<Guest | null>(null)
  const [importing, setImporting] = useState(false)
  const [q, setQ] = useState('')
  const [event, setEvent] = useState('')
  const [rsvp, setRsvp] = useState('')
  const [sentFilter, setSentFilter] = useState('')
  const [relation, setRelation] = useState('')
  const [inPerson, setInPerson] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkEvent, setBulkEvent] = useState('')

  const stats = useMemo(() => guestStats(data.guests, data.invitations, data.events), [data])
  const eventName = useMemo(() => new Map(data.events.map((e) => [e.id, e.name])), [data.events])
  const invitesOf = useMemo(() => {
    const m = new Map<string, typeof data.invitations>()
    for (const i of data.invitations) m.set(i.guest_id, [...(m.get(i.guest_id) ?? []), i])
    return m
  }, [data])
  const relations = useMemo(() => {
    const m = new Map<string, number>()
    for (const g of data.guests) { const r = g.relation?.trim(); if (r) m.set(r, (m.get(r) ?? 0) + 1) }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [data.guests])
  const dupes = useMemo(() => duplicateGroups(data.guests), [data.guests])

  const overallRsvp = (g: Guest) => {
    const inv = invitesOf.get(g.id)
    if (!inv?.length) return g.rsvp_status
    if (inv.some((i) => i.rsvp_status === 'confirmed')) return 'confirmed'
    if (inv.every((i) => i.rsvp_status === 'declined')) return 'declined'
    return inv.some((i) => i.rsvp_status === 'maybe') ? 'maybe' : 'pending'
  }

  const filtered = data.guests.filter((g) => {
    if (q && !`${g.name} ${g.phone ?? ''} ${g.address ?? ''} ${g.relation ?? ''}`.toLowerCase().includes(q.toLowerCase())) return false
    if (event === 'none' ? invitesOf.get(g.id)?.length : event && !invitesOf.get(g.id)?.some((i) => i.event_id === event)) return false
    if (rsvp && overallRsvp(g) !== rsvp) return false
    if (sentFilter) {
      const relevant = (invitesOf.get(g.id) ?? []).filter((i) => !event || event === 'none' || i.event_id === event)
      const has = relevant.some((i) => i.invitation_status === (sentFilter === 'sent' ? 'sent' : 'not_sent'))
      if (!has) return false
    }
    if (inPerson && !g.invite_in_person) return false
    if (relation && (relation === 'none' ? !!g.relation : g.relation !== relation)) return false
    return true
  })

  const save = async (v: GuestFormValues, d: InviteDraft[]) => {
    const out: { result: SaveResult } = { result: 'created' }
    const ok = await run(async () => { out.result = await saveGuest(editing?.id ?? null, v, d, { guests: data.guests, invitations: data.invitations }) }, undefined)
    if (ok) {
      toast(out.result === 'merged' ? 'This guest already exists (same name, side and location), so the entry was updated with the new events.' : editing ? 'Guest updated.' : 'Guest added.', 'success')
      setEditing(undefined)
    }
  }
  const mergeDupes = async () => {
    const extra = dupes.reduce((n, g) => n + g.length - 1, 0)
    if (await confirm({ title: `Merge ${extra} duplicate entr${extra === 1 ? 'y' : 'ies'}?`, message: 'Guests with the same name, side and location are combined into one entry. Their events are kept and the extra entries are removed. This cannot be undone.', danger: true, confirmLabel: 'Merge duplicates' })) {
      await run(() => mergeDuplicateGuests(data.guests, data.invitations).then(() => undefined), 'Duplicates merged.')
    }
  }
  const remove = async (g: Guest) => {
    if (await confirm({ title: `Delete ${g.name}?`, message: 'The guest and all of their event invitations will be removed. This cannot be undone.', danger: true, confirmLabel: 'Delete guest' })) {
      await run(() => deleteGuest(g.id), 'Guest deleted.')
    }
  }
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const allSelected = filtered.length > 0 && filtered.every((g) => selected.has(g.id))

  const doBulk = async () => {
    const list = data.guests.filter((g) => selected.has(g.id))
    let count = 0
    const ok = await run(async () => { count = await bulkInvite(list, bulkEvent, data.invitations) })
    if (ok) { setSelected(new Set()); setBulkEvent('') }
    return count
  }

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading guests…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  const row = (g: Guest) => {
    const inv = invitesOf.get(g.id) ?? []
    return (
      <tr key={g.id}>
        {canEdit && <td className="check-cell" data-label="Select"><input type="checkbox" checked={selected.has(g.id)} onChange={() => toggle(g.id)} aria-label={`Select ${g.name}`} /></td>}
        <td className="cell-title" data-label="Guest"><button type="button" className="cell-main guest-link" onClick={() => setViewing(g)} aria-label={`View details of ${g.name}`}>{g.name}</button><span className="cell-sub">{[g.relation, g.invite_in_person ? 'Invite in person' : ''].filter(Boolean).join(' · ') || 'No side added'}{g.accompanying_guests ? ` · +${g.accompanying_guests}` : ''}</span></td>
        <td data-label="Location"><span>{g.address ?? '—'}</span>{g.phone && <span className="cell-sub">{g.phone}</span>}</td>
        <td data-label="Invited to">
          {inv.length === 0 ? <span className="muted">Not invited</span> : (
            <span className="event-chips">{inv.map((i) => {
              const sent = i.invitation_status === 'sent'
              const text = `${eventName.get(i.event_id) ?? 'Event'} · ${sent ? 'Sent ✓' : 'Not sent'}`
              return canEdit
                ? <button key={i.id} type="button" className={`invite-chip ${sent ? 'sent' : 'unsent'}`} disabled={busy} title={sent ? 'Click to mark as not sent' : 'Click to mark invitation as sent'} aria-pressed={sent}
                    onClick={() => void run(() => setInvitationSent(i, !sent), sent ? 'Marked as not sent.' : 'Marked as sent.')}>{text}</button>
                : <span key={i.id} className={`invite-chip ${sent ? 'sent' : 'unsent'}`}>{text}</span>
            })}</span>
          )}
        </td>
        <td data-label="RSVP"><StatusBadge status={overallRsvp(g)} /></td>
        {canEdit && <td data-label="Actions"><span className="row-actions">
          <button className="icon-btn" type="button" onClick={() => setEditing(g)} aria-label={`Edit ${g.name}`}><Pencil size={15} /></button>
          <button className="icon-btn" type="button" onClick={() => void remove(g)} disabled={busy} aria-label={`Delete ${g.name}`}><Trash2 size={15} /></button>
        </span></td>}
      </tr>
    )
  }

  const head = (
    <thead><tr>
      {canEdit && <th className="check-cell"><input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(filtered.map((g) => g.id)))} aria-label="Select all shown" /></th>}
      <th>Guest</th><th>Location</th><th>Invited to</th><th>RSVP</th>{canEdit && <th className="right">Actions</th>}
    </tr></thead>
  )

  return (
    <div className="page">
      <PageHeader eyebrow="THE PEOPLE WE LOVE" title="Guests & invitations" lede="Add guests, tick which events they are invited to, and mark each invitation as sent. RSVPs are tracked here too."
        actions={<>
          <button className="icon-btn" type="button" onClick={() => void reload()} disabled={loading} aria-label="Refresh guests"><RefreshCw size={17} /></button>
          <button className="btn btn-secondary" type="button" onClick={() => exportGuests(data.guests, data.invitations, data.events)} disabled={!data.guests.length}><Download size={16} /> Export</button>
          {canEdit && <button className="btn btn-secondary" type="button" onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</button>}
          {canEdit && <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add guest</button>}
        </>} />

      <div className="stat-grid">
        <StatCard icon={<Users size={18} />} label="Total guests" value={stats.totalGuests} foot={`${stats.notInvited} not invited yet`} />
        <StatCard icon={<Mail size={18} />} label="Invited" value={stats.invited} />
        <StatCard icon={<UserCheck size={18} />} label="Confirmed" value={stats.confirmed} tone="good" />
        <StatCard icon={<UserX size={18} />} label="Declined" value={stats.declined} />
        <StatCard icon={<Clock size={18} />} label="Awaiting response" value={stats.awaiting} />
        <StatCard icon={<CheckCircle2 size={18} />} tone="highlight" label="Expected attendees" value={stats.expectedAttendees} foot="Confirmed guests + companions" />
      </div>

      {relations.length > 0 && (
        <div className="chips" style={{ marginTop: 16 }} role="group" aria-label="Guests by side or relation">
          {relations.map(([r, n]) => (
            <button key={r} type="button" className="chip" aria-pressed={relation === r} onClick={() => setRelation(relation === r ? '' : r)}>{r} · {n}</button>
          ))}
        </div>
      )}

      {data.events.length > 0 && (
        <div className="table-wrap responsive" style={{ marginTop: 20 }}>
          <table className="data-table">
            <thead><tr><th>Event</th><th className="right">Invited</th><th className="right">Sent</th><th className="right">Confirmed</th><th className="right">Declined</th><th className="right">Awaiting</th><th className="right">Attendees</th></tr></thead>
            <tbody>{stats.byEvent.map((r) => (
              <tr key={r.eventId}><td className="cell-title" data-label="Event"><span className="cell-main">{eventName.get(r.eventId)}</span></td>
                <td className="right num" data-label="Invited">{r.invited}</td><td className="right num" data-label="Sent">{r.sent}</td><td className="right num" data-label="Confirmed">{r.confirmed}</td>
                <td className="right num" data-label="Declined">{r.declined}</td><td className="right num" data-label="Awaiting">{r.awaiting}</td><td className="right num" data-label="Attendees"><strong>{r.attendees}</strong></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <div className="toolbar" style={{ marginTop: 24 }}>
        <div className="search"><Search size={16} /><input type="search" placeholder="Search name, location, phone, side…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search guests" /></div>
        <select value={event} onChange={(e) => setEvent(e.target.value)} aria-label="Filter by event"><option value="">All events</option>{data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}<option value="none">Not invited</option></select>
        <select value={sentFilter} onChange={(e) => setSentFilter(e.target.value)} aria-label="Filter by invitation sent"><option value="">Any invitation status</option><option value="unsent">Invitation not sent yet</option><option value="sent">Invitation sent</option></select>
        <select value={rsvp} onChange={(e) => setRsvp(e.target.value)} aria-label="Filter by RSVP"><option value="">Any RSVP</option>{RSVP_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        {relations.length > 0 && <select value={relation} onChange={(e) => setRelation(e.target.value)} aria-label="Filter by relation or side"><option value="">Any side / relation</option>{relations.map(([r, n]) => <option key={r} value={r}>{r} ({n})</option>)}<option value="none">Not set</option></select>}
        <label className="check"><input type="checkbox" checked={inPerson} onChange={(e) => setInPerson(e.target.checked)} /> Invite in person only</label>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => exportInvitations(data.guests, data.invitations, data.events)} disabled={!data.invitations.length}><Download size={14} /> Invitations CSV</button>
        {canEdit && dupes.length > 0 && <button className="btn btn-secondary btn-sm" type="button" onClick={() => void mergeDupes()} disabled={busy}>Merge {dupes.reduce((n, g) => n + g.length - 1, 0)} duplicate{dupes.reduce((n, g) => n + g.length - 1, 0) === 1 ? '' : 's'}</button>}
      </div>

      {canEdit && selected.size > 0 && (
        <div className="bulk-bar">
          <strong>{selected.size} selected</strong>
          <select value={bulkEvent} onChange={(e) => setBulkEvent(e.target.value)} aria-label="Event to invite to" className="input" style={{ width: 'auto' }}><option value="">Invite to event…</option>{data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
          <button className="btn btn-primary btn-sm" type="button" disabled={!bulkEvent || busy} onClick={() => void doBulk()}>Invite</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {data.guests.length === 0 ? (
        <EmptyState icon={<Users size={26} />} title="No guests yet" action={canEdit ? <div className="row" style={{ justifyContent: 'center' }}><button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add a guest</button><button className="btn btn-secondary" type="button" onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</button></div> : undefined}>Add guests one by one, or import your list from a CSV file.</EmptyState>
      ) : filtered.length === 0 ? <EmptyState compact title="No guests match these filters" /> : (
        <div className="table-wrap responsive"><table className="data-table">{head}<tbody>{filtered.map(row)}</tbody></table></div>
      )}

      {editing !== undefined && <GuestForm extraRelations={relations.map(([r]) => r)} guest={editing} events={data.events} invitations={data.invitations} saving={busy} onClose={() => setEditing(undefined)} onSave={save} />}
      {viewing && <GuestDetails guest={viewing} events={data.events} invitations={data.invitations} canEdit={canEdit} onEdit={() => { setEditing(viewing); setViewing(null) }} onClose={() => setViewing(null)} />}
      {importing && <GuestImport onClose={() => setImporting(false)} />}
    </div>
  )
}
