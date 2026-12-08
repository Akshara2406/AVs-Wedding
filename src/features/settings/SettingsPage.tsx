import { useEffect, useState, type FormEvent } from 'react'
import { Bell, CheckCircle2, Database, Download, Heart, LogOut, Moon, Palette, Save, ShieldCheck, Sun, User, XCircle } from 'lucide-react'
import { Badge, PageHeader, StatusBadge } from '../../components/common/ui'
import Field from '../../components/common/Field'
import { useAction } from '../../hooks/useAction'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useTheme, type ThemePref } from '../../hooks/themeContext'
import { useToast } from '../../hooks/uiContext'
import { CURRENCIES, EVENT_STATUS_OPTIONS, label } from '../../lib/constants'
import { EXPORT_TABLES } from '../../lib/schema'
import { formatDate } from '../../lib/utils/format'
import { errorMessage } from '../../lib/validations'
import {
  approveAccess, exportEverythingJson, exportTableCsv, listAccessRequests, rejectAccess, runSchemaCheck,
  saveNotificationPrefs, saveProfileName, saveWeddingConfig, setEventStatus,
  type AccessRequest, type CheckRow,
} from './settingsService'

import './settings.css'

export default function SettingsPage() {
  const auth = useAuth()
  const { data, online } = useWedding()
  const theme = useTheme()
  const toast = useToast()
  const { run, busy } = useAction()
  const s = data.settings

  const [name, setName] = useState(auth.displayName)
  const [cfg, setCfg] = useState({ wedding_name: s.wedding_name, currency: s.currency, reminder_days: String(s.reminder_days) })
  const [requests, setRequests] = useState<AccessRequest[] | null>(null)
  const [reqError, setReqError] = useState('')
  const [check, setCheck] = useState<CheckRow[] | null>(null)
  const [checking, setChecking] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [notifPerm, setNotifPerm] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission))

  const [reqVersion, setReqVersion] = useState(0)
  const loadRequests = async () => { setReqVersion((v) => v + 1) }
  useEffect(() => {
    if (!auth.isAdmin) return
    let on = true
    listAccessRequests()
      .then((list) => { if (on) { setRequests(list.filter((r) => r.status === 'pending')); setReqError('') } })
      .catch((e) => { if (on) setReqError(errorMessage(e)) })
    return () => { on = false }
  }, [auth.isAdmin, reqVersion])

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => saveProfileName(name), 'Profile saved.')) await auth.refreshProfile()
  }
  const saveConfig = (e: FormEvent) => { e.preventDefault(); void run(() => saveWeddingConfig(cfg), 'Wedding settings saved.') }
  const togglePref = (key: 'notify_tasks' | 'notify_payments' | 'notify_deliverables', value: boolean) =>
    void run(() => saveNotificationPrefs({ notify_tasks: s.notify_tasks, notify_payments: s.notify_payments, notify_deliverables: s.notify_deliverables, [key]: value }), 'Notification preferences saved.')

  const askBrowser = async () => {
    if (typeof Notification === 'undefined') return
    const p = await Notification.requestPermission()
    setNotifPerm(p)
    if (p === 'granted') toast('Browser reminders enabled on this device.', 'success')
  }

  const doExportAll = async () => {
    setExporting(true)
    try { await exportEverythingJson(); toast('Backup downloaded.', 'success') } catch (e) { toast(errorMessage(e), 'error') } finally { setExporting(false) }
  }
  const doCheck = async () => { setChecking(true); try { setCheck(await runSchemaCheck()) } finally { setChecking(false) } }
  const decide = async (r: AccessRequest, approve: boolean, role = 'editor') => {
    if (await run(() => (approve ? approveAccess(r, role) : rejectAccess(r)), approve ? `${r.email} approved as ${role}.` : 'Request declined.')) await loadRequests()
  }
  const dirtyCfg = cfg.wedding_name !== s.wedding_name || cfg.currency !== s.currency || cfg.reminder_days !== String(s.reminder_days)

  return (
    <div className="page" key={`${s.wedding_name}|${s.currency}|${s.reminder_days}|${auth.displayName}`}>
      <PageHeader eyebrow="MAKE IT YOURS" title="Settings" lede="Your profile, wedding details, appearance, reminders and data." />
      <div className="settings-grid">
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">ACCOUNT</p><h3><User size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Profile</h3></div><Badge tone="berry">{auth.member?.role}</Badge></div>
          <form className="form" onSubmit={saveProfile}>
            <Field label="Email"><input value={auth.email} readOnly disabled /></Field>
            <Field label="Display name" hint="Shown on comments and the account menu."><input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
            <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy || name.trim() === auth.displayName}><Save size={16} /> Save profile</button></div>
          </form>
        </section>

        <section className="card">
          <div className="card-head"><div><p className="eyebrow">WEDDING</p><h3><Heart size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Wedding configuration</h3></div></div>
          <form className="form" onSubmit={saveConfig}>
            <Field label="Wedding name"><input value={cfg.wedding_name} onChange={(e) => setCfg({ ...cfg, wedding_name: e.target.value })} disabled={!auth.canEdit} maxLength={80} /></Field>
            <Field label="Currency" hint="Changes how amounts are displayed everywhere. Stored amounts are not converted."><select value={cfg.currency} onChange={(e) => setCfg({ ...cfg, currency: e.target.value })} disabled={!auth.canEdit}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select></Field>
            <Field label="Reminder window (days)" hint="How far ahead deadlines count as “due soon”."><input type="number" min="1" max="90" value={cfg.reminder_days} onChange={(e) => setCfg({ ...cfg, reminder_days: e.target.value })} disabled={!auth.canEdit} /></Field>
            {auth.canEdit ? <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy || !dirtyCfg}><Save size={16} /> Save wedding settings</button></div> : <p className="muted">Only editors and admins can change wedding settings.</p>}
          </form>
        </section>

        <section className="card">
          <div className="card-head"><div><p className="eyebrow">APPEARANCE</p><h3><Palette size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Theme</h3></div></div>
          <div className="chips" role="radiogroup" aria-label="Theme">
            {([['light', 'Light', <Sun size={14} key="s" />], ['dark', 'Dark', <Moon size={14} key="m" />], ['system', 'Match device', null]] as [ThemePref, string, React.ReactNode][]).map(([id, text, icon]) => (
              <button key={id} type="button" role="radio" aria-checked={theme.pref === id} aria-pressed={theme.pref === id} className="chip row" style={{ gap: 6 }} onClick={() => theme.setPref(id)}>{icon}{text}</button>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 12, fontSize: 13 }}>Saved on this device.</p>
        </section>

        <section className="card">
          <div className="card-head"><div><p className="eyebrow">REMINDERS</p><h3><Bell size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Notification preferences</h3></div></div>
          <div className="stack-sm">
            <label className="check"><input type="checkbox" checked={s.notify_tasks} disabled={!auth.canEdit || busy} onChange={(e) => togglePref('notify_tasks', e.target.checked)} /> Task deadlines</label>
            <label className="check"><input type="checkbox" checked={s.notify_payments} disabled={!auth.canEdit || busy} onChange={(e) => togglePref('notify_payments', e.target.checked)} /> Payment deadlines</label>
            <label className="check"><input type="checkbox" checked={s.notify_deliverables} disabled={!auth.canEdit || busy} onChange={(e) => togglePref('notify_deliverables', e.target.checked)} /> Service deliverables</label>
          </div>
          <p className="muted" style={{ margin: '12px 0', fontSize: 13 }}>Reminders appear when you open the app. Enable browser notifications to also get a summary pop-up on this device. Email and background push are not included.</p>
          {notifPerm === 'unsupported' ? <Badge>Not supported in this browser</Badge> : notifPerm === 'granted' ? <Badge tone="success">Browser reminders enabled</Badge> : notifPerm === 'denied' ? <Badge tone="warning">Blocked in browser settings</Badge> : <button className="btn btn-secondary btn-sm" type="button" onClick={() => void askBrowser()}>Enable browser reminders</button>}
        </section>

        <section className="card settings-wide">
          <div className="card-head"><div><p className="eyebrow">EVENTS</p><h3>Event settings</h3></div></div>
          {data.events.length === 0 ? <p className="muted">No events yet.</p> : (
            <div className="list">{data.events.map((e) => (
              <div className="list-row" key={e.id}><span className="list-row-main"><strong>{e.name}</strong><span>{formatDate(e.event_date, 'No date')} · {e.venue ?? 'No venue'}</span></span>
                {auth.canEdit ? <select className="input compact-select" aria-label={`Status for ${e.name}`} value={e.status} disabled={busy} onChange={(ev) => void run(() => setEventStatus(e.id, ev.target.value), 'Event status updated.')}>{EVENT_STATUS_OPTIONS.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select> : <StatusBadge status={e.status} />}</div>
            ))}</div>
          )}
          <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>Dates, venues and budgets are edited on the Events page.</p>
        </section>

        <section className="card settings-wide">
          <div className="card-head"><div><p className="eyebrow">YOUR DATA</p><h3><Download size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Data export</h3></div></div>
          <p className="muted" style={{ marginBottom: 12, fontSize: 13 }}>Download a full backup (JSON) or any table as CSV. Exports contain private wedding data — keep them safe.</p>
          <div className="row" style={{ marginBottom: 14 }}><button className="btn btn-primary" type="button" onClick={() => void doExportAll()} disabled={exporting || !online}><Download size={16} /> {exporting ? 'Preparing…' : 'Full backup (JSON)'}</button></div>
          <div className="chips">{EXPORT_TABLES.map((t) => <button key={t} type="button" className="chip" disabled={!online} onClick={() => void exportTableCsv(t).catch((e) => toast(errorMessage(e), 'error'))}>{t.replace(/_/g, ' ')}</button>)}</div>
        </section>

        {auth.isAdmin && (
          <section className="card settings-wide">
            <div className="card-head"><div><p className="eyebrow">ADMIN</p><h3><ShieldCheck size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Access requests</h3></div></div>
            {reqError && <p className="feedback warning">{reqError}</p>}
            {requests && requests.length === 0 && <p className="muted">No pending requests.</p>}
            <div className="list">{(requests ?? []).map((r) => (
              <div className="list-row" key={r.id}><span className="list-row-main"><strong>{r.email}</strong><span>Waiting for approval</span></span>
                <span className="row" style={{ gap: 6 }}>
                  <button className="btn btn-primary btn-sm" type="button" disabled={busy} onClick={() => void decide(r, true, 'editor')}>Approve as editor</button>
                  <button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={() => void decide(r, true, 'viewer')}>Viewer</button>
                  <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => void decide(r, false)}>Decline</button>
                </span></div>
            ))}</div>
          </section>
        )}

        <section className="card settings-wide">
          <div className="card-head"><div><p className="eyebrow">DIAGNOSTICS</p><h3><Database size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Database check</h3></div>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => void doCheck()} disabled={checking || !online}>{checking ? 'Checking…' : 'Run check'}</button></div>
          <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>Confirms every table and column this app uses is reachable with your permissions. If a row fails, run the migrations in <code>supabase/migrations</code>.</p>
          {check && <div className="list">{check.map((r) => (
            <div className="list-row" key={r.table} style={{ padding: '8px 0' }}>{r.ok ? <CheckCircle2 size={17} color="var(--success)" /> : <XCircle size={17} color="var(--danger)" />}<span className="list-row-main"><strong>{r.table}</strong><span>{r.message}</span></span></div>
          ))}</div>}
        </section>

        <section className="card settings-wide">
          <div className="row-between"><div><p className="eyebrow">SESSION</p><h3>Sign out</h3><p className="muted" style={{ fontSize: 13, marginTop: 4 }}>You'll sign back in with a new email code.</p></div>
            <button className="btn btn-outline-danger" type="button" onClick={() => void auth.signOut()}><LogOut size={16} /> Sign out</button></div>
        </section>
      </div>
    </div>
  )
}
