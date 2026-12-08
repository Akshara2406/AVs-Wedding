import { deleteRow, insertRow, updateRow } from '../../lib/api'
import { supabase } from '../../lib/supabase'
import { toComment } from '../../lib/normalize'
import { nullable, requireText, ValidationError } from '../../lib/validations'
import { TASK_PRIORITIES, TASK_STATUSES, type Task, type TaskPriority, type TaskStatus } from '../../types'

export type TaskFormValues = {
  title: string; description: string; event_ids: string[]; all_events: boolean; priority: TaskPriority; status: TaskStatus; due_date: string
}

export async function saveTask(id: string | null, v: TaskFormValues) {
  if (!(TASK_PRIORITIES as readonly string[]).includes(v.priority)) throw new ValidationError('Choose a priority.')
  if (!(TASK_STATUSES as readonly string[]).includes(v.status)) throw new ValidationError('Choose a status.')
  const payload = {
    title: requireText(v.title, 'Please enter a task title.'),
    description: nullable(v.description),
    all_events: v.all_events,
    event_id: !v.all_events && v.event_ids.length === 1 ? v.event_ids[0] : null,
    priority: v.priority,
    status: v.status,
    due_date: v.due_date || null,
    completed_at: v.status === 'completed' ? new Date().toISOString() : null,
  }
  let taskId = id
  if (id) await updateRow('tasks', id, payload)
  else taskId = String((await insertRow('tasks', payload)).id)
  await syncTaskEvents(taskId!, v.all_events ? [] : v.event_ids)
}

async function syncTaskEvents(taskId: string, eventIds: string[]) {
  const { error: delErr } = await supabase.from('task_events').delete().eq('task_id', taskId)
  if (delErr) throw new Error(delErr.message)
  if (!eventIds.length) return
  const { error } = await supabase.from('task_events').insert(eventIds.map((event_id) => ({ task_id: taskId, event_id })))
  if (error) throw new Error(error.message)
}

export async function setTaskStatus(task: Task, status: TaskStatus) {
  await updateRow('tasks', task.id, { status, completed_at: status === 'completed' ? new Date().toISOString() : null })
}

export const deleteTask = (id: string) => deleteRow('tasks', id)

export async function addChecklistItem(taskId: string, title: string, order: number) {
  await insertRow('task_checklist_items', { task_id: taskId, title: requireText(title, 'Enter the checklist item.'), is_completed: false, sort_order: order })
}
export const toggleChecklistItem = (id: string, done: boolean) => updateRow('task_checklist_items', id, { is_completed: done })
export const deleteChecklistItem = (id: string) => deleteRow('task_checklist_items', id)

export async function listComments(taskId: string) {
  const { data, error } = await supabase.from('task_comments').select('*').eq('task_id', taskId).order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []).map(toComment)
}
export async function addComment(taskId: string, body: string, authorEmail: string) {
  await insertRow('task_comments', { task_id: taskId, body: requireText(body, 'Write a comment first.'), author_email: authorEmail })
}
export const deleteComment = (id: string) => deleteRow('task_comments', id)
