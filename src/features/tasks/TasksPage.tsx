import { useMemo, useState } from 'react'
import { eventsLabel, inEvent, isGeneral } from '../../lib/eventLinks'
import { AlertTriangle, CalendarClock, CheckCircle2, ListChecks, Plus, RefreshCw, Search, Sun } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState, PageHeader, Progress, StatCard } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useConfirm } from '../../hooks/uiContext'
import { label } from '../../lib/constants'
import { taskStats } from '../../lib/stats'
import { addDaysISO, pct, todayISO } from '../../lib/utils/format'
import { TASK_PRIORITIES, type Task } from '../../types'
import TaskCard from './TaskCard'
import TaskDetail from './TaskDetail'
import TaskForm from './TaskForm'
import { deleteTask, saveTask, setTaskStatus, type TaskFormValues } from './taskService'
import './tasks.css'

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
type DueFilter = '' | 'overdue' | 'today' | 'week' | 'later' | 'none'

export default function TasksPage() {
  const { canEdit } = useAuth()
  const { data, loading, loaded, error, reload } = useWedding()
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<Task | null | undefined>(undefined)
  const [viewId, setViewId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [event, setEvent] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [due, setDue] = useState<DueFilter>('')

  const today = todayISO()
  const stats = taskStats(data.tasks, today)

  const filtered = useMemo(() => data.tasks.filter((t) => {
    if (q && !`${t.title} ${t.description ?? ''}`.toLowerCase().includes(q.toLowerCase())) return false
    if (event && (event === 'none' ? !isGeneral(t, data.events) : !inEvent(t, event, data.events))) return false
    if (status && t.status !== status) return false
    if (priority && t.priority !== priority) return false
    if (due) {
      const d = t.due_date
      if (due === 'none') return !d
      if (!d) return false
      if (due === 'overdue') return d < today && t.status !== 'completed'
      if (due === 'today') return d === today
      if (due === 'week') return d >= today && d <= addDaysISO(today, 7)
      if (due === 'later') return d > addDaysISO(today, 7)
    }
    return true
  }), [data.tasks, data.events, q, event, status, priority, due, today])

  const sortOpen = (a: Task, b: Task) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  const open = filtered.filter((t) => t.status !== 'completed').sort(sortOpen)
  const groups = [
    { id: 'overdue', title: 'Overdue', icon: <AlertTriangle size={18} color="var(--danger)" />, tasks: open.filter((t) => t.due_date && t.due_date < today) },
    { id: 'today', title: "Today's tasks", icon: <Sun size={18} color="var(--gold)" />, tasks: open.filter((t) => t.due_date === today) },
    { id: 'upcoming', title: 'Upcoming', icon: <CalendarClock size={18} color="var(--berry)" />, tasks: open.filter((t) => t.due_date && t.due_date > today) },
    { id: 'nodate', title: 'No due date', icon: <ListChecks size={18} color="var(--muted)" />, tasks: open.filter((t) => !t.due_date) },
    { id: 'done', title: 'Completed', icon: <CheckCircle2 size={18} color="var(--success)" />, tasks: filtered.filter((t) => t.status === 'completed').sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')) },
  ].filter((g) => g.tasks.length)

  const save = async (v: TaskFormValues) => {
    if (await run(() => saveTask(editing?.id ?? null, v), editing ? 'Task updated.' : 'Task created.')) setEditing(undefined)
  }
  const toggle = (t: Task) => void run(() => setTaskStatus(t, t.status === 'completed' ? 'not_started' : 'completed'), t.status === 'completed' ? 'Task reopened.' : 'Task completed. 🎉')
  const remove = async (t: Task) => {
    if (await confirm({ title: 'Delete this task?', message: `"${t.title}" and its checklist and comments will be removed. This cannot be undone.`, danger: true, confirmLabel: 'Delete task' })) {
      if (await run(() => deleteTask(t.id), 'Task deleted.')) setViewId(null)
    }
  }

  const viewing = data.tasks.find((t) => t.id === viewId) ?? null
  const hasFilter = Boolean(q || event || status || priority || due)

  if (!loaded && loading) return <div className="page"><LoadingState text="Loading tasks…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  return (
    <div className="page">
      <PageHeader eyebrow="NOTHING FORGOTTEN" title="Tasks & checklists" lede="Plan what needs to happen, by when, for which celebration."
        actions={<>
          <button className="icon-btn" type="button" onClick={() => void reload()} disabled={loading} aria-label="Refresh tasks"><RefreshCw size={17} /></button>
          {canEdit && <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add task</button>}
        </>} />

      <div className="stat-grid">
        <StatCard icon={<ListChecks size={18} />} tone="highlight" label="Progress" value={`${stats.progress}%`} foot={`${stats.completed} of ${stats.total} completed`} />
        <StatCard icon={<AlertTriangle size={18} />} label="Overdue" value={stats.overdue.length} tone={stats.overdue.length ? 'danger' : 'default'} />
        <StatCard icon={<Sun size={18} />} label="Due today" value={stats.today.length} />
        <StatCard icon={<CalendarClock size={18} />} label="Upcoming (14 days)" value={stats.upcoming.length} foot={`${stats.pending} pending in total`} />
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head"><div><p className="eyebrow">EVENT-WISE</p><h3>Task breakdown</h3></div></div>
        <div className="card-grid grid-2">
          {data.events.map((e) => { const l = data.tasks.filter((t) => inEvent(t, e.id, data.events)); const d = l.filter((t) => t.status === 'completed').length
            return <Progress key={e.id} label={e.name} value={pct(d, l.length)} right={`${d}/${l.length}`} /> })}
          {(() => { const l = data.tasks.filter((t) => isGeneral(t, data.events)); const d = l.filter((t) => t.status === 'completed').length
            return l.length ? <Progress label="General" value={pct(d, l.length)} right={`${d}/${l.length}`} /> : null })()}
        </div>
        {data.events.length === 0 && data.tasks.length === 0 && <p className="muted">Add events and tasks to see the breakdown.</p>}
      </section>

      <div className="toolbar" style={{ marginTop: 24 }}>
        <div className="search"><Search size={16} /><input type="search" placeholder="Search tasks…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tasks" /></div>
        <select value={event} onChange={(e) => setEvent(e.target.value)} aria-label="Filter by event"><option value="">All events</option>{data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}<option value="none">General</option></select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="">All statuses</option><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority"><option value="">All priorities</option>{TASK_PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}</select>
        <select value={due} onChange={(e) => setDue(e.target.value as DueFilter)} aria-label="Filter by due date"><option value="">Any due date</option><option value="overdue">Overdue</option><option value="today">Today</option><option value="week">Next 7 days</option><option value="later">Later</option><option value="none">No due date</option></select>
        {hasFilter && <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setQ(''); setEvent(''); setStatus(''); setPriority(''); setDue('') }}>Clear filters</button>}
      </div>

      {data.tasks.length === 0 ? (
        <EmptyState icon={<ListChecks size={26} />} title="No tasks yet" action={canEdit ? <button className="btn btn-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add your first task</button> : undefined}>Break the planning into tasks and checklists so nothing is missed.</EmptyState>
      ) : groups.length === 0 ? <EmptyState compact title="No tasks match these filters" /> : groups.map((g) => (
        <section className="task-group" key={g.id}>
          <h3>{g.icon}{g.title} <span className="pill-count">{g.tasks.length}</span></h3>
          <div className="task-list">
            {g.tasks.map((t) => (
              <TaskCard key={t.id} task={t} eventName={isGeneral(t, data.events) ? undefined : eventsLabel(t, data.events, { short: true })} canEdit={canEdit} busy={busy}
                checklist={data.checklist.filter((c) => c.task_id === t.id)} onToggle={() => toggle(t)}
                onOpen={() => setViewId(t.id)} onEdit={() => setEditing(t)} onDelete={() => void remove(t)} />
            ))}
          </div>
        </section>
      ))}

      {viewing && editing === undefined && <TaskDetail task={viewing} eventName={isGeneral(viewing, data.events) ? undefined : eventsLabel(viewing, data.events)} onClose={() => setViewId(null)} onEdit={() => setEditing(viewing)} />}
      {editing !== undefined && <TaskForm task={editing} events={data.events} saving={busy} onClose={() => setEditing(undefined)} onSave={save} />}
    </div>
  )
}
