import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react'
import Modal from '../../components/modals/Modal'
import { Progress, StatusBadge } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useConfirm } from '../../hooks/uiContext'
import { label } from '../../lib/constants'
import { checklistProgress } from '../../lib/stats'
import { formatDate, formatDateTime, relativeDue } from '../../lib/utils/format'
import { errorMessage } from '../../lib/validations'
import type { Task, TaskComment } from '../../types'
import { addChecklistItem, addComment, deleteChecklistItem, deleteComment, listComments, toggleChecklistItem } from './taskService'

type Props = { task: Task; eventName?: string; onEdit: () => void; onClose: () => void }

export default function TaskDetail({ task, eventName, onEdit, onClose }: Props) {
  const { canEdit, email } = useAuth()
  const { data } = useWedding()
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const [comments, setComments] = useState<TaskComment[]>([])
  const [commentError, setCommentError] = useState('')
  const [newItem, setNewItem] = useState('')
  const [newComment, setNewComment] = useState('')
  const items = data.checklist.filter((c) => c.task_id === task.id)
  const prog = checklistProgress(items)

  const [version, setVersion] = useState(0)
  const loadComments = useCallback(async () => { setVersion((v) => v + 1) }, [])
  useEffect(() => {
    let on = true
    listComments(task.id)
      .then((list) => { if (on) { setComments(list); setCommentError('') } })
      .catch((e) => { if (on) setCommentError(`Comments unavailable: ${errorMessage(e)}`) })
    return () => { on = false }
  }, [task.id, version])

  const submitItem = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => addChecklistItem(task.id, newItem, items.length), undefined)) setNewItem('')
  }
  const submitComment = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => addComment(task.id, newComment, email), 'Comment added.')) { setNewComment(''); await loadComments() }
  }
  const removeComment = async (c: TaskComment) => {
    if (await confirm({ title: 'Delete comment?', message: 'This comment will be removed.', danger: true, confirmLabel: 'Delete' })) {
      if (await run(() => deleteComment(c.id), 'Comment deleted.')) await loadComments()
    }
  }

  return (
    <Modal size="lg" eyebrow="TASK DETAILS" title={task.title} onClose={onClose}
      subtitle={`${eventName ?? 'General'} · ${task.due_date ? `${formatDate(task.due_date)} (${relativeDue(task.due_date)})` : 'No due date'}`}
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose}>Close</button>
        {canEdit && <button className="btn btn-primary" type="button" onClick={onEdit}><Pencil size={15} /> Edit task</button>}
      </>}>
      <div className="row" style={{ marginBottom: 14 }}><StatusBadge status={task.status} /><StatusBadge status={task.priority} text={`${label(task.priority)} priority`} /></div>
      {task.description && <p className="pre-wrap" style={{ marginBottom: 20 }}>{task.description}</p>}

      <div className="card-grid grid-2">
        <section>
          <p className="eyebrow" style={{ marginBottom: 8 }}>CHECKLIST</p>
          {items.length > 0 && <Progress value={prog.total ? (prog.done / prog.total) * 100 : 0} label={`${prog.done} of ${prog.total} done`} />}
          <div className="list" style={{ marginTop: 10 }}>
            {items.map((i) => (
              <div className="list-row" key={i.id} style={{ padding: '6px 0' }}>
                <label className="check list-row-main"><input type="checkbox" checked={i.is_completed} disabled={!canEdit || busy} onChange={(e) => void run(() => toggleChecklistItem(i.id, e.target.checked))} />
                  <span style={{ textDecoration: i.is_completed ? 'line-through' : 'none', color: i.is_completed ? 'var(--muted)' : undefined }}>{i.title}</span></label>
                {canEdit && <button className="icon-btn plain" type="button" aria-label={`Delete ${i.title}`} disabled={busy} onClick={() => void run(() => deleteChecklistItem(i.id))}><Trash2 size={15} /></button>}
              </div>
            ))}
          </div>
          {items.length === 0 && <p className="muted" style={{ fontSize: 13 }}>No checklist items yet.</p>}
          {canEdit && (
            <form className="row" style={{ marginTop: 10, flexWrap: 'nowrap' }} onSubmit={submitItem}>
              <input className="input" value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add a checklist item" aria-label="New checklist item" />
              <button className="btn btn-secondary" type="submit" disabled={busy || !newItem.trim()}><Plus size={16} /> Add</button>
            </form>
          )}
        </section>

        <section>
          <p className="eyebrow" style={{ marginBottom: 8 }}>COMMENTS</p>
          {commentError && <p className="feedback warning">{commentError}</p>}
          {!commentError && comments.length === 0 && <p className="muted" style={{ fontSize: 13 }}><MessageSquare size={14} style={{ display: 'inline', verticalAlign: -2 }} /> No comments yet.</p>}
          <div className="list">
            {comments.map((c) => (
              <div className="list-row" key={c.id} style={{ alignItems: 'flex-start' }}>
                <span className="list-row-main"><strong style={{ fontWeight: 600 }} className="pre-wrap">{c.body}</strong><span>{c.author_email ?? 'Someone'} · {formatDateTime(c.created_at)}</span></span>
                {canEdit && <button className="icon-btn plain" type="button" aria-label="Delete comment" onClick={() => void removeComment(c)}><Trash2 size={15} /></button>}
              </div>
            ))}
          </div>
          {canEdit && (
            <form className="stack-sm" style={{ marginTop: 10 }} onSubmit={submitComment}>
              <div className="field"><textarea rows={2} value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Write a comment…" aria-label="New comment" /></div>
              <button className="btn btn-secondary btn-sm" type="submit" disabled={busy || !newComment.trim()} style={{ alignSelf: 'flex-end' }}>Post comment</button>
            </form>
          )}
        </section>
      </div>
    </Modal>
  )
}
