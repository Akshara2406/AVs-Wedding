import { useEffect, useRef } from 'react'
import { addDaysISO, todayISO } from '../lib/utils/format'
import { useToast } from './uiContext'
import { useWedding } from './dataContext'

/**
 * Opens-the-app reminders (honours the Settings → Notifications preferences).
 * One in-app toast per session, and — if the user granted permission — one browser notification per day.
 */
export function useReminders() {
  const { data, finance, loaded } = useWedding()
  const toast = useToast()
  const done = useRef(false)

  useEffect(() => {
    if (!loaded || done.current) return
    done.current = true
    const s = data.settings
    const today = todayISO()
    const limit = addDaysISO(today, s.reminder_days)
    const parts: string[] = []

    if (s.notify_tasks) {
      const overdue = data.tasks.filter((t) => t.status !== 'completed' && t.due_date && t.due_date < today).length
      const soon = data.tasks.filter((t) => t.status !== 'completed' && t.due_date && t.due_date >= today && t.due_date <= limit).length
      if (overdue) parts.push(`${overdue} overdue task${overdue > 1 ? 's' : ''}`)
      if (soon) parts.push(`${soon} task${soon > 1 ? 's' : ''} due soon`)
    }
    if (s.notify_deliverables) {
      const n = data.deliverables.filter((d) => (d.status === 'pending' || d.status === 'in_progress') && d.due_date && d.due_date <= limit).length
      if (n) parts.push(`${n} service deliverable${n > 1 ? 's' : ''} due or overdue`)
    }
    if (s.notify_payments) {
      const vendors = data.vendors.filter((v) => v.payment_due_date && v.payment_due_date <= limit && (finance.vendors.get(v.id)?.outstanding ?? 0) > 0).length
      const exp = data.expenses.filter((e) => !e.vendor_id && e.payment_due_date && e.payment_due_date <= limit && (finance.expenses.get(e.id)?.outstanding ?? 0) > 0).length
      if (vendors + exp) parts.push(`${vendors + exp} payment${vendors + exp > 1 ? 's' : ''} due`)
    }
    if (!parts.length) return
    const text = `Reminders: ${parts.join(' · ')}.`
    toast(text, 'info')

    const key = 'av-wedding-last-notified'
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem(key) !== today) {
      localStorage.setItem(key, today)
      try { new Notification(s.wedding_name, { body: text, icon: '/icons/icon-192.png' }) } catch { /* some browsers only allow notifications via the service worker */ }
    }
  }, [loaded, data, finance, toast])
}
