import type { ReactNode } from 'react'
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import { toneFor, type BadgeTone } from '../../lib/badges'
import { label } from '../../lib/constants'

export function PageHeader({ eyebrow, title, lede, actions }: { eyebrow: string; title: string; lede?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {lede && <p className="lede">{lede}</p>}
      </div>
      {actions && <div className="page-actions no-print">{actions}</div>}
    </header>
  )
}

type StatProps = {
  icon: ReactNode
  label: string
  value: ReactNode
  foot?: ReactNode
  tone?: 'default' | 'danger' | 'good' | 'highlight'
}
export function StatCard({ icon, label: text, value, foot, tone = 'default' }: StatProps) {
  return (
    <article className={`stat-card${tone === 'highlight' ? ' highlight' : ''}${tone === 'danger' ? ' is-danger' : ''}${tone === 'good' ? ' is-good' : ''}`}>
      <div className="stat-top"><span className="stat-icon">{icon}</span><span className="stat-label">{text}</span></div>
      <strong className="stat-value">{value}</strong>
      {foot && <span className="stat-foot">{foot}</span>}
    </article>
  )
}

export function Progress({ value, tone, label: text, right }: { value: number; tone?: 'warn' | 'danger' | 'good'; label?: string; right?: ReactNode }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div>
      {(text || right) && <div className="progress-label"><span>{text}</span><strong>{right ?? `${Math.round(v)}%`}</strong></div>}
      <div className={`progress ${tone ?? ''}`} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={text ?? 'Progress'}><span style={{ width: `${v}%` }} /></div>
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={`badge${tone === 'neutral' ? '' : ` badge-${tone}`}`}>{children}</span>
}

export function StatusBadge({ status, text }: { status: string; text?: string }) {
  return <Badge tone={toneFor(status)}>{text ?? label(status)}</Badge>
}

export function EmptyState({ icon, title, children, action, compact }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={`state-box${compact ? ' compact' : ''}`}>
      {icon ?? <Inbox size={26} />}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-box error" role="alert">
      <AlertTriangle size={26} />
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && <button className="btn btn-secondary" type="button" onClick={onRetry}><RefreshCw size={15} /> Try again</button>}
    </div>
  )
}

export function LoadingState({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <div className="spinner" />
      <p>{text}</p>
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" className="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}{t.count !== undefined && <> <span className="muted">({t.count})</span></>}
        </button>
      ))}
    </div>
  )
}
