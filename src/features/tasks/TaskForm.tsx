import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { label } from '../../lib/constants'
import { TASK_PRIORITIES, TASK_STATUSES, type EventRecord, type Task } from '../../types'
import type { TaskFormValues } from './taskService'

type Props = { task: Task | null; events: EventRecord[]; defaultEventId?: string; saving: boolean; onClose: () => void; onSave: (v: TaskFormValues) => Promise<void> }

export default function TaskForm({ task, events, defaultEventId = '', saving, onClose, onSave }: Props) {
  const [v, setV] = useState<TaskFormValues>({
    title: task?.title ?? '', description: task?.description ?? '', event_id: task?.event_id ?? defaultEventId,
    priority: task?.priority ?? 'medium', status: task?.status ?? 'not_started', due_date: task?.due_date ?? '',
  })
  const set = <K extends keyof TaskFormValues>(k: K, val: TaskFormValues[K]) => setV((c) => ({ ...c, [k]: val }))
  const submit = (e: FormEvent) => { e.preventDefault(); void onSave(v) }
  return (
    <Modal eyebrow="TASKS & CHECKLISTS" title={task ? 'Edit task' : 'Add a task'} onClose={onClose} locked={saving}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="task-form" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save task'}</button>
      </>}>
      <form id="task-form" className="form form-grid" onSubmit={submit}>
        <Field label="Task" required full><input value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Finalise the guest list" required maxLength={200} /></Field>
        <Field label="Event"><select value={v.event_id} onChange={(e) => set('event_id', e.target.value)}><option value="">General (no event)</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}</select></Field>
        <Field label="Due date"><input type="date" value={v.due_date} onChange={(e) => set('due_date', e.target.value)} /></Field>
        <Field label="Priority"><select value={v.priority} onChange={(e) => set('priority', e.target.value as TaskFormValues['priority'])}>{TASK_PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}</select></Field>
        <Field label="Status"><select value={v.status} onChange={(e) => set('status', e.target.value as TaskFormValues['status'])}>{TASK_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        <Field label="Description" full><textarea rows={3} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="Details, links, who to call…" /></Field>
      </form>
    </Modal>
  )
}
