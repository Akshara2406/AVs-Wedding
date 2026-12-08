import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, Mail, MapPin, Pencil, Phone, Plus, RefreshCw, Search, Store, Trash2, User } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState, PageHeader, Progress, StatCard } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useConfirm } from '../../hooks/uiContext'
import { VENDOR_CATEGORIES } from '../../lib/constants'
import { daysUntil, formatDate, money, pct } from '../../lib/utils/format'
import { serviceEventLabel, serviceInEvent } from '../../lib/eventLinks'
import type { Vendor, VendorDocument } from '../../types'
import PaymentList from '../finance/PaymentList'
import PaymentModal from '../finance/PaymentModal'
import VendorDeliverables from './VendorDeliverables'
import VendorDocuments from './VendorDocuments'
import VendorForm from './VendorForm'
import { deleteVendor, saveVendor, type VendorFormValues } from './vendorService'
import type { PaymentType } from '../../types'
import './vendors.css'

const payProgress = (f: { paid: number; advance: number; outstanding: number } | undefined, agreed: number) => {
  if (!agreed) return 'No amount agreed yet'
  if (!f || f.paid <= 0) return 'Nothing paid yet'
  if (f.outstanding <= 0) return 'Fully paid'
  return f.advance > 0 && f.paid <= f.advance ? 'Advance paid' : 'Part paid'
}

export default function VendorsPage() {
  const { canEdit, displayName } = useAuth()
  const { data, finance, loading, loaded, error, reload } = useWedding()
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Vendor | null | undefined>(undefined)
  const [paying, setPaying] = useState<PaymentType | null>(null)
  const [docs, setDocs] = useState<VendorDocument[]>([])
  const [q, setQ] = useState('')
  const [eventFilter, setEventFilter] = useState('')
  const [catFilter, setCatFilter] = useState('')

  const filtered = useMemo(() => data.vendors.filter((v) =>
    (!q || `${v.name} ${v.category ?? ''} ${v.contact_person ?? ''}`.toLowerCase().includes(q.toLowerCase())) &&
    (!eventFilter || (eventFilter === 'none' ? serviceEventLabel(v, data.events, true) === 'Shared' : serviceInEvent(v, eventFilter, data.events))) &&
    (!catFilter || v.category === catFilter)), [data.vendors, data.events, q, eventFilter, catFilter])

  const selected = data.vendors.find((v) => v.id === selectedId) ?? null
  const vf = selected ? finance.vendors.get(selected.id) : undefined
  const open = data.deliverables.filter((d) => d.status === 'pending' || d.status === 'in_progress')
  const overdue = open.filter((d) => (daysUntil(d.due_date) ?? 1) < 0)
  const soon = open.filter((d) => { const n = daysUntil(d.due_date); return n !== null && n >= 0 && n <= 7 })
  const categories = [...new Set([...VENDOR_CATEGORIES, ...data.vendors.map((v) => v.category).filter((c): c is string => !!c)])]

  const save = async (values: VendorFormValues) => {
    if (await run(() => saveVendor(editing?.id ?? null, values), editing ? 'Service updated.' : 'Service added.')) setEditing(undefined)
  }
  const remove = async (v: Vendor) => {
    const payCount = data.payments.filter((p) => p.vendor_id === v.id).length
    const ok = await confirm({ title: `Delete ${v.name}?`, danger: true, confirmLabel: 'Delete service',
      message: `This permanently removes this service booking, its ${payCount} payment record(s), deliverables and documents. Expense line items linked to this vendor are removed too. Totals will be recalculated. This cannot be undone.` })
    if (ok && (await run(() => deleteVendor(v.id, docs), 'Service deleted.'))) setSelectedId(null)
  }

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading services…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  const totals = finance.totals
  return (
    <div className="page">
      <PageHeader eyebrow="BOOKINGS & PAYMENTS" title="Services"
        lede="Photography, makeup, catering and more: what was agreed, what has been paid (advance, part payments) and what is still pending."
        actions={<>
          <button className="icon-btn" type="button" onClick={() => void reload()} disabled={loading} aria-label="Refresh services"><RefreshCw size={17} /></button>
          {canEdit && <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add service</button>}
        </>} />

      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <StatCard icon={<Store size={18} />} label="Services booked" value={data.vendors.length} />
        <StatCard icon={<Store size={18} />} label="Total agreed" value={money(totals.vendorContracts)} />
        <StatCard icon={<Store size={18} />} label="Paid so far" value={money([...finance.vendors.values()].reduce((s, v) => s + v.paid, 0))} tone="good" />
        <StatCard icon={<Store size={18} />} label="Pending" value={money([...finance.vendors.values()].reduce((s, v) => s + v.outstanding, 0))} tone="danger" />
      </div>

      {(overdue.length > 0 || soon.length > 0) && (
        <p className={`feedback ${overdue.length ? 'error' : 'warning'}`} style={{ marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center' }}>
          <AlertTriangle size={17} />
          {overdue.length > 0 && <span><strong>{overdue.length}</strong> deliverable{overdue.length > 1 ? 's are' : ' is'} overdue. </span>}
          {soon.length > 0 && <span><strong>{soon.length}</strong> due within 7 days.</span>}
        </p>
      )}

      <div className={`vendor-layout${selected ? ' has-selection' : ''}`}>
        <div className="vendor-list-col">
          <div className="toolbar" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="search"><Search size={16} /><input type="search" placeholder="Search services or providers…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search services" /></div>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)} aria-label="Filter by event" style={{ flex: 1, minWidth: 0 }}>
                <option value="">All events</option>{data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}<option value="none">Shared</option>
              </select>
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label="Filter by category" style={{ flex: 1, minWidth: 0 }}>
                <option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          {data.vendors.length === 0 ? (
            <EmptyState icon={<Store size={25} />} title="No services yet" compact action={canEdit ? <button className="btn btn-primary btn-sm" type="button" onClick={() => setEditing(null)}><Plus size={15} /> Add a service</button> : undefined}>Add your first service (for example Photography) to start tracking what is agreed and paid.</EmptyState>
          ) : filtered.length === 0 ? <EmptyState compact title="No matches">Try a different search or filter.</EmptyState> : (
            <div className="vendor-list">
              {filtered.map((v) => {
                const f = finance.vendors.get(v.id)
                return (
                  <button key={v.id} type="button" className={`vendor-list-card${selected?.id === v.id ? ' selected' : ''}`} onClick={() => setSelectedId(v.id)}>
                    <span className="stat-icon"><Store size={16} /></span>
                    <span className="list-row-main"><strong>{v.category ?? v.name}</strong><span>{v.category ? `${v.name} · ` : ''}{serviceEventLabel(v, data.events, true)}</span><span className="muted" style={{ fontSize: 11 }}>{payProgress(f, v.agreed_amount)}</span></span>
                    <span className="list-row-side num"><strong style={{ fontSize: 13 }}>{money(v.agreed_amount)}</strong><span className={f && f.outstanding > 0 ? 'over' : 'good'} style={{ fontSize: 11 }}>{f && f.outstanding > 0 ? `${money(f.outstanding)} pending` : v.agreed_amount > 0 ? 'Settled' : 'No amount'}</span></span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {selected ? (
          <section className="card vendor-detail">
            <button className="btn btn-ghost btn-sm back-btn" type="button" onClick={() => setSelectedId(null)}><ArrowLeft size={15} /> All services</button>
            <div className="card-head">
              <div><p className="eyebrow">{selected.category ? 'SERVICE' : 'PROVIDER'}</p><h3 style={{ fontSize: 28 }}>{selected.category ?? selected.name}</h3><p className="muted" style={{ fontSize: 13 }}>{selected.category ? `Provider: ${selected.name} · ` : ''}{serviceEventLabel(selected, data.events)}</p></div>
              {canEdit && <div className="row">
                <button className="btn btn-secondary btn-sm" type="button" onClick={() => setEditing(selected)}><Pencil size={14} /> Edit</button>
                <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => void remove(selected)} disabled={busy}><Trash2 size={14} /> Delete</button>
              </div>}
            </div>

            <div className="contact-row">
              {selected.contact_person && <span><User size={14} />{selected.contact_person}</span>}
              {selected.phone && <span><Phone size={14} /><a href={`tel:${selected.phone}`}>{selected.phone}</a></span>}
              {selected.email && <span><Mail size={14} /><a href={`mailto:${selected.email}`}>{selected.email}</a></span>}
              {selected.address && <span><MapPin size={14} />{selected.address}</span>}
              {!selected.contact_person && !selected.phone && !selected.email && !selected.address && <span className="muted">No contact details added</span>}
            </div>

            <div className="contract-summary">
              <div><span>Agreed amount</span><strong>{money(selected.agreed_amount)}</strong></div>
              <div><span>Advance paid</span><strong>{money(vf?.advance)}</strong></div>
              <div><span>Paid so far</span><strong>{money(vf?.paid)}</strong></div>
              <div><span>Pending</span><strong className={vf && vf.outstanding > 0 ? 'over' : 'good'}>{money(vf?.outstanding)}</strong></div>
            </div>
            <Progress value={pct(vf?.paid ?? 0, selected.agreed_amount)} tone={vf && vf.overpaid > 0 ? 'danger' : 'good'} label="Paid of agreed amount" />
            {vf && vf.overpaid > 0 && <p className="feedback warning" style={{ marginTop: 10 }}>Payments exceed the agreed amount by {money(vf.overpaid)}. Check the agreed amount or record a refund.</p>}
            {selected.payment_due_date && vf && vf.outstanding > 0 && <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>Next payment due {formatDate(selected.payment_due_date)}.</p>}
            {selected.notes && <div className="notes-box"><p className="eyebrow">CONTRACT NOTES</p><p className="pre-wrap">{selected.notes}</p></div>}

            <section className="subsection">
              <div className="card-head">
                <div><p className="eyebrow">PAYMENT TRACKER</p><h3>Advance &amp; payments</h3></div>
              </div>
              {canEdit && (
                <div className="row" style={{ marginBottom: 12 }}>
                  <button className="btn btn-secondary btn-sm" type="button" onClick={() => setPaying('advance')}><Plus size={15} /> Advance</button>
                  <button className="btn btn-secondary btn-sm" type="button" onClick={() => setPaying('partial')}><Plus size={15} /> Part payment</button>
                  {vf && vf.outstanding > 0 && <button className="btn btn-primary btn-sm" type="button" onClick={() => setPaying('final')}>Final payment · {money(vf.outstanding)}</button>}
                </div>
              )}
              <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>Every payment recorded here also appears in Budget &amp; Expenses → Payments, and reduces the pending amount above.</p>
              <PaymentList payments={data.payments.filter((p) => p.vendor_id === selected.id)} canEdit={canEdit} />
            </section>

            <VendorDeliverables vendorId={selected.id} canEdit={canEdit} items={data.deliverables.filter((d) => d.vendor_id === selected.id)} />
            <VendorDocuments vendorId={selected.id} canEdit={canEdit} onLoaded={setDocs} />
          </section>
        ) : (
          data.vendors.length > 0 && <div className="state-box vendor-prompt"><Store size={24} /><h3>Select a service</h3><p>Choose a service to see what was agreed, what is paid or pending, deliverables and documents.</p></div>
        )}
      </div>

      {editing !== undefined && <VendorForm vendor={editing} events={data.events} saving={busy} onClose={() => setEditing(undefined)} onSave={save} />}
      {paying && selected && (
        <PaymentModal initialType={paying} defaultPayer={displayName} existing={data.payments.filter((p) => p.vendor_id === selected.id)} onClose={() => setPaying(null)}
          target={{ kind: 'vendor', id: selected.id, name: selected.category ? `${selected.category} (${selected.name})` : selected.name, committed: selected.agreed_amount, netPaid: vf?.paid ?? 0, dueDate: selected.payment_due_date }} />
      )}
    </div>
  )
}
