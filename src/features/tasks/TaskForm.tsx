import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import EventPicker from '../../components/common/EventPicker'
import Field from '../../components/common/Field'
import Modal from '../../components/modals/Modal'
import { label } from '../../lib/constants'
import { TASK_PRIORITIES, TASK_STATUSES, type EventRecord, type Task } from '../../types'
import type { TaskFormValues } from './taskService'

type Props = { task: Task | null; events: EventRecord[]; defaultEventId?: string; saving: boolean; onClose: () => void; onSave: (v: TaskFormValues) => Promise<void> }

export default function TaskForm({ task, events, defaultEventId = '', saving, onClose, onSave }: Props) {
  const [v, setV] = useState<TaskFormValues>({
    title: task?.title ?? '', description: task?.description ?? '', all_events: task?.all_events ?? false,
    event_ids: task ? task.event_ids : defaultEventId ? [defaultEventId] : [],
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
        <Field label="Which events is this for?" full hint="Pick one, several, or All events (common to everything). Leave empty for a general task.">
          <EventPicker events={events} value={{ all_events: v.all_events, event_ids: v.event_ids }} onChange={(x) => setV((c) => ({ ...c, ...x }))} allLabel="All events (common)" noneHint="Nothing selected: this is a general task." />
        </Field>
        <Field label="Due date (optional)"><input type="date" value={v.due_date} onChange={(e) => set('due_date', e.target.value)} /></Field>
        <Field label="Priority"><select value={v.priority} onChange={(e) => set('priority', e.target.value as TaskFormValues['priority'])}>{TASK_PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}</select></Field>
        <Field label="Status"><select value={v.status} onChange={(e) => set('status', e.target.value as TaskFormValues['status'])}>{TASK_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        <Field label="Description" full><textarea rows={3} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="Details, links, who to call…" /></Field>
      </form>
    </Modal>
  )
}
