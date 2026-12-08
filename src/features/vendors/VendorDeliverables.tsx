import { useState, type FormEvent } from 'react'
import { ClipboardCheck, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import Field from '../../components/common/Field'
import { Badge, StatusBadge } from '../../components/common/ui'
import Modal from '../../components/modals/Modal'
import { useAction } from '../../hooks/useAction'
import { useConfirm } from '../../hooks/uiContext'
import { label } from '../../lib/constants'
import { daysUntil, formatDate } from '../../lib/utils/format'
import { DELIVERABLE_STATUSES, type VendorDeliverable } from '../../types'
import { deleteDeliverable, saveDeliverable, setDeliverableStatus, type DeliverableFormValues } from './vendorService'

type Props = { vendorId: string; items: VendorDeliverable[]; canEdit: boolean }

function DeliverableModal({ vendorId, item, onClose }: { vendorId: string; item: VendorDeliverable | null; onClose: () => void }) {
  const { run, busy } = useAction()
  const [v, setV] = useState<DeliverableFormValues>({
    title: item?.title ?? '', description: item?.description ?? '', due_date: item?.due_date ?? '',
    status: item?.status ?? 'pending', delivered_at: item?.delivered_at ?? '', notes: item?.notes ?? '',
  })
  const set = <K extends keyof DeliverableFormValues>(k: K, val: DeliverableFormValues[K]) => setV((c) => ({ ...c, [k]: val }))
  const done = v.status === 'delivered' || v.status === 'accepted'
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => saveDeliverable(vendorId, item?.id ?? null, v), item ? 'Deliverable updated.' : 'Deliverable added.')) onClose()
  }
  return (
    <Modal eyebrow="PROMISED SERVICES" title={item ? 'Edit deliverable' : 'Add deliverable'} onClose={onClose} locked={busy}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="deliverable-form" disabled={busy}><Save size={16} /> {busy ? 'Saving...' : 'Save'}</button>
      </>}>
      <form id="deliverable-form" className="form form-grid" onSubmit={submit}>
        <Field label="Title" required full><input value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Wedding album" required /></Field>
        <Field label="Description / quantity" full><textarea rows={2} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="e.g. 1 album, 40 pages" /></Field>
        <Field label="Due date"><input type="date" value={v.due_date} onChange={(e) => set('due_date', e.target.value)} /></Field>
        <Field label="Status"><select value={v.status} onChange={(e) => set('status', e.target.value as DeliverableFormValues['status'])}>{DELIVERABLE_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        {done && <Field label="Completion date"><input type="date" value={v.delivered_at} onChange={(e) => set('delivered_at', e.target.value)} /></Field>}
        <Field label="Notes" full><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      </form>
    </Modal>
  )
}

export default function VendorDeliverables({ vendorId, items, canEdit }: Props) {
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<VendorDeliverable | null | undefined>(undefined)

  const remove = async (d: VendorDeliverable) => {
    if (await confirm({ title: 'Delete deliverable?', message: `"${d.title}" will be removed.`, danger: true, confirmLabel: 'Delete' })) await run(() => deleteDeliverable(d.id), 'Deliverable deleted.')
  }

  return (
    <section className="subsection">
      <div className="card-head">
        <div><p className="eyebrow">PROMISED SERVICES</p><h3>Deliverables &amp; deadlines</h3></div>
        {canEdit && <button className="btn btn-secondary btn-sm" type="button" onClick={() => setEditing(null)}><Plus size={15} /> Add deliverable</button>}
      </div>
      {items.length === 0 ? <div className="state-box compact"><ClipboardCheck size={20} /><p>No deliverables listed for this service yet.</p></div> : (
        <div className="list">
          {items.map((d) => {
            const open = d.status === 'pending' || d.status === 'in_progress'
            const days = daysUntil(d.due_date)
            const overdue = open && days !== null && days < 0
            return (
              <div className="list-row" key={d.id} style={{ alignItems: 'flex-start' }}>
                <span className="list-row-main">
                  <strong>{d.title}</strong>
                  {d.description && <span>{d.description}</span>}
                  <span>{d.due_date ? `Due ${formatDate(d.due_date)}` : 'No due date'}{d.delivered_at ? ` · completed ${formatDate(d.delivered_at)}` : ''}{d.notes ? ` · ${d.notes}` : ''}</span>
                </span>
                <span className="stack-sm" style={{ alignItems: 'flex-end', gap: 8, flex: 'none' }}>
                  {overdue ? <Badge tone="danger">{Math.abs(days)}d overdue</Badge> : open && days !== null && days <= 7 ? <Badge tone="warning">Due in {days}d</Badge> : null}
                  {canEdit ? (
                    <select aria-label={`Status for ${d.title}`} className="input compact-select" value={d.status} disabled={busy}
                      onChange={(e) => void run(() => setDeliverableStatus(d, e.target.value as VendorDeliverable['status']), 'Status updated.')}>
                      {DELIVERABLE_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                    </select>
                  ) : <StatusBadge status={d.status} />}
                  {canEdit && <span className="row" style={{ gap: 6 }}>
                    <button className="icon-btn" type="button" onClick={() => setEditing(d)} aria-label="Edit deliverable"><Pencil size={14} /></button>
                    <button className="icon-btn" type="button" onClick={() => void remove(d)} aria-label="Delete deliverable"><Trash2 size={14} /></button>
                  </span>}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {editing !== undefined && <DeliverableModal vendorId={vendorId} item={editing} onClose={() => setEditing(undefined)} />}
    </section>
  )
}
