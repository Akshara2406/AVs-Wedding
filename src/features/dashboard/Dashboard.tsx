import { useMemo } from 'react'
import { AlertTriangle, Banknote, CheckSquare, CreditCard, PiggyBank, RefreshCw, Users, Wallet } from 'lucide-react'
import { ErrorState, LoadingState, PageHeader, Progress, StatCard } from '../../components/common/ui'
import { useWedding } from '../../hooks/dataContext'
import type { SectionId } from '../../lib/constants'
import { inEvent } from '../../lib/eventLinks'
import { NO_PAYER, paidByPerson } from '../../lib/payers'
import { guestStats, taskStats } from '../../lib/stats'
import { formatDate, money, pct, relativeDue } from '../../lib/utils/format'
import { paymentDeadlines, upcomingDeadlines } from './dashboardUtils'
import './dashboard.css'

const NEXT_UP = 5
const TOP_PAYERS = 5

/** A short, calm summary: the money, what is coming up, and where each event stands. */
export default function Dashboard({ onNavigate }: { onNavigate: (s: SectionId) => void }) {
  const { data, finance, loading, loaded, error, reload } = useWedding()

  const payers = useMemo(() => paidByPerson(data.payments), [data.payments])
  const view = useMemo(() => {
    const outstandingOf = (kind: 'vendor' | 'expense', id: string) =>
      (kind === 'vendor' ? finance.vendors.get(id) : finance.expenses.get(id))?.outstanding ?? 0
    return {
      tasks: taskStats(data.tasks),
      guests: guestStats(data.guests, data.invitations, data.events),
      next: [...upcomingDeadlines(data), ...paymentDeadlines(data, outstandingOf)].sort((a, b) => a.date.localeCompare(b.date)).slice(0, NEXT_UP),
    }
  }, [data, finance])

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading your wedding overview…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  const t = finance.totals
  const events = [...data.events].sort((a, b) => (a.event_date ?? '9999').localeCompare(b.event_date ?? '9999'))
  const shownPayers = payers.slice(0, TOP_PAYERS)
  const hiddenPayers = payers.length - shownPayers.length
  const openTasks = view.tasks.total - view.tasks.completed

  return (
    <div className="page">
      <PageHeader eyebrow="THE BIG PICTURE" title="Wedding overview" lede="A quick summary of the money, what is coming up and how each event is going."
        actions={<button className="btn btn-secondary" type="button" onClick={() => void reload()} disabled={loading}><RefreshCw size={15} /> Refresh</button>} />

      {error && <p className="feedback error" style={{ marginBottom: 16 }}>{error}</p>}
      {t.overBudget && (
        <p className="feedback warning" style={{ marginBottom: 16, display: 'flex', gap: 10, alignItems: 'center' }}>
          <AlertTriangle size={17} /> Spending is <strong>{money(t.committed - t.budget)}</strong> over the wedding budget.
        </p>
      )}

      <div className="stat-grid dash-stats">
        <StatCard tone="highlight" icon={<PiggyBank size={18} />} label="Budget" value={money(t.budget)} foot={`${money(t.remaining)} left`} />
        <StatCard icon={<Wallet size={18} />} label="Total expenses" value={money(t.committed)} foot={t.budget ? `${pct(t.committed, t.budget)}% of budget` : 'No budget set'} />
        <StatCard icon={<CreditCard size={18} />} label="Paid so far" value={money(t.paid)} tone="good" foot={`${pct(t.paid, t.committed)}% of expenses`} />
        <StatCard icon={<Banknote size={18} />} label="Still to pay" value={money(t.outstanding)} tone={t.outstanding > 0 ? 'danger' : 'default'} />
        <StatCard icon={<Users size={18} />} label="Guests" value={view.guests.totalGuests} foot={`${view.guests.confirmed} confirmed · ${view.guests.notInvited} not invited yet`} />
        <StatCard icon={<CheckSquare size={18} />} label="Tasks to do" value={openTasks} tone={view.tasks.overdue.length ? 'danger' : 'default'} foot={view.tasks.overdue.length ? `${view.tasks.overdue.length} overdue` : 'Nothing overdue'} />
      </div>

      <div className="card-grid grid-2 dash-row">
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">COMING UP</p><h3>Next {NEXT_UP} things</h3></div></div>
          {view.next.length === 0 ? <p className="muted">Nothing due in the next 30 days.</p> : (
            <div className="list">
              {view.next.map((d) => (
                <button key={d.id} type="button" className="list-row dash-next" onClick={() => onNavigate(d.section)}>
                  <span className={`dot ${d.overdue ? 'urgent' : 'medium'}`} />
                  <span className="list-row-main"><strong>{d.title}</strong><span>{d.kind === 'payment' ? `${money(Number(d.sub))} to pay` : d.sub}</span></span>
                  <span className={`dash-when${d.overdue ? ' over' : ''}`}>{relativeDue(d.date)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><div><p className="eyebrow">WHO PAID</p><h3>Paid by</h3></div></div>
          {payers.length === 0 ? <p className="muted">Add a “Paid by” name when you record a payment to see who has paid how much.</p> : (
            <div className="stack-sm">
              {shownPayers.map((x) => (
                <Progress key={x.name} label={x.name} value={pct(Math.max(0, x.paid), Math.max(1, t.paid))} right={money(x.paid)} tone={x.name === NO_PAYER ? 'warn' : undefined} />
              ))}
              {hiddenPayers > 0 && <p className="muted" style={{ fontSize: 13 }}>+ {hiddenPayers} more · see Reports</p>}
            </div>
          )}
        </section>
      </div>

      <section className="card dash-row">
        <div className="card-head"><div><p className="eyebrow">EVENT BY EVENT</p><h3>Where each event stands</h3></div></div>
        {events.length === 0 ? <p className="muted">Create your events to see them here.</p> : (
          <div className="table-wrap responsive" style={{ border: 0 }}>
            <table className="data-table">
              <thead><tr><th>Event</th><th className="right">Spent</th><th className="right">Tasks done</th><th className="right">Guests invited</th></tr></thead>
              <tbody>
                {events.map((e) => {
                  const f = finance.byEvent.find((x) => x.eventId === e.id)
                  const tasks = data.tasks.filter((x) => inEvent(x, e.id, data.events))
                  const done = tasks.filter((x) => x.status === 'completed').length
                  const g = view.guests.byEvent.find((x) => x.eventId === e.id)
                  return (
                    <tr key={e.id}>
                      <td className="cell-title" data-label="Event"><span className="cell-main">{e.name}</span><span className="cell-sub">{e.event_date ? `${formatDate(e.event_date)} · ${relativeDue(e.event_date)}` : 'Date not set'}</span></td>
                      <td data-label="Spent" className="dash-spent right">
                        <span className="num">{money(f?.committed)}{e.budget > 0 ? <span className="muted"> of {money(e.budget)}</span> : ''}</span>
                        {e.budget > 0 && <Progress value={pct(f?.committed ?? 0, e.budget)} tone={f?.overBudget ? 'danger' : undefined} />}
                      </td>
                      <td className="right num" data-label="Tasks done">{tasks.length ? `${done}/${tasks.length}` : '—'}</td>
                      <td className="right num" data-label="Guests invited">{g?.invited ?? 0}{g && g.confirmed ? <span className="muted"> · {g.confirmed} confirmed</span> : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
