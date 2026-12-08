import { useMemo } from 'react'
import { inEvent } from '../../lib/eventLinks'
import { NO_PAYER, paidByPerson } from '../../lib/payers'
import {
  AlertTriangle, CalendarCheck, CalendarClock, CalendarDays, CheckCircle2, CreditCard, ListTodo,
  RefreshCw, Store, Users, Wallet, Banknote, PiggyBank,
} from 'lucide-react'
import { Donut, GroupedBars } from '../../components/charts/charts'
import { ErrorState, LoadingState, PageHeader, Progress, StatCard } from '../../components/common/ui'
import { useWedding } from '../../hooks/dataContext'
import { guestStats, isUpcomingEvent, effectiveEventStatus, taskStats } from '../../lib/stats'
import { formatDate, formatDateTime, money, pct, relativeDue } from '../../lib/utils/format'
import type { SectionId } from '../../lib/constants'
import { paymentDeadlines, recentActivity, upcomingDeadlines } from './dashboardUtils'

export default function Dashboard({ onNavigate }: { onNavigate: (s: SectionId) => void }) {
  const { data, finance, loading, loaded, error, reload } = useWedding()

  const payers = useMemo(() => paidByPerson(data.payments), [data.payments])

  const view = useMemo(() => {
    const tasks = taskStats(data.tasks)
    const guests = guestStats(data.guests, data.invitations, data.events)
    const outstandingOf = (kind: 'vendor' | 'expense', id: string) =>
      (kind === 'vendor' ? finance.vendors.get(id) : finance.expenses.get(id))?.outstanding ?? 0
    const deadlines = [...upcomingDeadlines(data), ...paymentDeadlines(data, outstandingOf)]
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8)
    return {
      tasks, guests, deadlines,
      activity: recentActivity(data, money),
      upcoming: data.events.filter((e) => isUpcomingEvent(e)).length,
      completed: data.events.filter((e) => effectiveEventStatus(e) === 'completed').length,
    }
  }, [data, finance])

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading your wedding overview…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  const t = finance.totals
  const eventRows = finance.byEvent.filter((e) => e.eventId !== null).map((e) => ({
    ...e, name: data.events.find((x) => x.id === e.eventId)?.name ?? 'Event',
  }))
  const shared = finance.byEvent.find((e) => e.eventId === null)
  if (shared && shared.committed > 0) eventRows.push({ ...shared, name: 'Shared' })

  const paidShare = pct(t.paid, t.committed)

  return (
    <div className="page">
      <PageHeader eyebrow="THE BIG PICTURE" title="Wedding overview"
        lede="Every figure here is calculated live from your events, services, expenses, payments, tasks and guests."
        actions={<button className="btn btn-secondary" type="button" onClick={() => void reload()} disabled={loading}><RefreshCw size={15} /> Refresh</button>} />

      {error && <p className="feedback error" style={{ marginBottom: 16 }}>{error}</p>}

      {t.overBudget && (
        <p className="feedback warning" style={{ marginBottom: 16, display: 'flex', gap: 10, alignItems: 'center' }}>
          <AlertTriangle size={17} /> Commitments of {money(t.committed)} are {money(t.committed - t.budget)} over the overall budget of {money(t.budget)}.
        </p>
      )}

      <div className="stat-grid">
        <StatCard tone="highlight" icon={<PiggyBank size={18} />} label="Wedding budget" value={money(t.budget)} foot={`${money(t.remaining)} remaining`} />
        <StatCard icon={<Wallet size={18} />} label="Total expenses" value={money(t.committed)} foot="Services + other expenses" />
        <StatCard icon={<CreditCard size={18} />} label="Paid so far" value={money(t.paid)} foot={`${paidShare}% of expenses`} tone="good" />
        <StatCard icon={<Banknote size={18} />} label="Outstanding" value={money(t.outstanding)} foot="Still to pay" tone={t.outstanding > 0 ? 'danger' : 'default'} />
        <StatCard icon={<CalendarDays size={18} />} label="Events" value={data.events.length} foot={`${view.upcoming} upcoming · ${view.completed} completed`} />
        <StatCard icon={<CalendarClock size={18} />} label="Upcoming events" value={view.upcoming} foot="Not yet completed" />
        <StatCard icon={<CalendarCheck size={18} />} label="Completed events" value={view.completed} foot="Finished celebrations" />
        <StatCard icon={<ListTodo size={18} />} label="Pending tasks" value={view.tasks.pending} foot={`${view.tasks.overdue.length} overdue · ${view.tasks.today.length} due today`} tone={view.tasks.overdue.length ? 'danger' : 'default'} />
        <StatCard icon={<Store size={18} />} label="Services" value={data.vendors.length} foot={`${data.deliverables.filter((d) => d.status === 'pending' || d.status === 'in_progress').length} deliverables open`} />
        <StatCard icon={<Users size={18} />} label="Guests" value={data.guests.length} foot={`${view.guests.confirmed} confirmed · ${view.guests.expectedAttendees} expected attendees`} />
      </div>

      <div className="card-grid grid-2" style={{ marginTop: 24 }}>
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">BUDGET VS ACTUAL</p><h3>Spending by event</h3></div></div>
          <GroupedBars data={eventRows} series={[{ key: 'budget', name: 'Budget' }, { key: 'committed', name: 'Expenses' }, { key: 'paid', name: 'Paid' }]} />
        </section>
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">WHERE THE MONEY GOES</p><h3>Expenses by category</h3></div></div>
          <Donut data={finance.byCategory.map((c) => ({ name: c.category, value: c.committed }))} />
        </section>
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">EVENT-WISE BREAKDOWN</p><h3>Services vs other expenses</h3></div></div>
          <GroupedBars stacked data={eventRows} series={[{ key: 'vendorContracts', name: 'Services' }, { key: 'otherExpenses', name: 'Other expenses' }]} />
        </section>
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">PAYMENT STATUS</p><h3>Paid vs outstanding</h3></div></div>
          <Donut data={[{ name: 'Paid', value: Math.max(0, t.paid) }, { name: 'Outstanding', value: t.outstanding }]} centre={`${paidShare}%`} />
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head"><div><p className="eyebrow">WHO PAID</p><h3>Paid by</h3></div>
          <span className="muted" style={{ fontSize: 13 }}>Total paid {money(t.paid)}</span></div>
        {payers.length === 0 ? <p className="muted">Once payments are recorded with a “Paid by” name, you will see how much each person has paid.</p> : (
          <div className="stack-sm">
            {payers.map((x) => (
              <Progress key={x.name} label={x.name} value={pct(Math.max(0, x.paid), Math.max(1, t.paid))} right={`${money(x.paid)} · ${x.count} payment${x.count > 1 ? 's' : ''}`} tone={x.name === NO_PAYER ? 'warn' : undefined} />
            ))}
          </div>
        )}
      </section>

      <div className="card-grid grid-main-side" style={{ marginTop: 20 }}>
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">PLANNING PROGRESS</p><h3>Task completion</h3></div>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate('tasks')}>Open tasks</button></div>
          <Progress value={view.tasks.progress} tone="good" label={`${view.tasks.completed} of ${view.tasks.total} tasks completed`} />
          <div className="stat-grid" style={{ marginTop: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
            <div className="kv"><span>Not started</span><strong>{view.tasks.notStarted}</strong></div>
            <div className="kv"><span>In progress</span><strong>{view.tasks.inProgress}</strong></div>
            <div className="kv"><span>Overdue</span><strong className={view.tasks.overdue.length ? 'over' : ''}>{view.tasks.overdue.length}</strong></div>
          </div>
          <div className="divider" />
          <p className="eyebrow" style={{ marginBottom: 10 }}>EVENT-WISE TASKS</p>
          <div className="stack-sm">
            {data.events.map((e) => {
              const list = data.tasks.filter((x) => inEvent(x, e.id, data.events))
              const done = list.filter((x) => x.status === 'completed').length
              return <Progress key={e.id} label={e.name} value={pct(done, list.length)} right={`${done}/${list.length}`} />
            })}
            {data.events.length === 0 && <p className="muted">Create an event to see its task progress.</p>}
          </div>
        </section>

        <section className="card">
          <div className="card-head"><div><p className="eyebrow">COMING UP</p><h3>Upcoming deadlines</h3></div></div>
          {view.deadlines.length === 0 ? <p className="muted">Nothing due in the next 30 days. 🎉</p> : (
            <div className="list">
              {view.deadlines.map((d) => (
                <button key={d.id} type="button" className="list-row link-btn" style={{ textDecoration: 'none', width: '100%' }} onClick={() => onNavigate(d.section)}>
                  <span className={`dot ${d.overdue ? 'urgent' : 'medium'}`} />
                  <span className="list-row-main"><strong>{d.title}</strong><span>{d.kind === 'payment' ? `${money(Number(d.sub))} outstanding` : d.sub}</span></span>
                  <span className="list-row-side"><span className={d.overdue ? 'over' : 'muted'} style={{ fontSize: 12, fontWeight: 700 }}>{relativeDue(d.date)}</span><span className="muted" style={{ fontSize: 11, display: 'block' }}>{formatDate(d.date)}</span></span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head"><div><p className="eyebrow">WHAT'S NEW</p><h3>Recent activity</h3></div></div>
        {view.activity.length === 0 ? <p className="muted">Activity will appear here as you add services, payments, tasks and guests.</p> : (
          <div className="list">
            {view.activity.map((a) => (
              <div key={a.id} className="list-row">
                <CheckCircle2 size={17} style={{ color: 'var(--berry)', flex: 'none' }} />
                <span className="list-row-main"><strong>{a.text}</strong>{a.sub && <span>{a.sub}</span>}</span>
                <span className="list-row-side muted" style={{ fontSize: 12 }}>{formatDateTime(a.at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
