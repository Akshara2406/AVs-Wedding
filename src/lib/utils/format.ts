let activeCurrency = 'INR'
let formatter = build('INR')

function build(code: string) {
  const locale = code === 'INR' ? 'en-IN' : 'en-US'
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code, maximumFractionDigits: 0 })
  } catch {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
  }
}

export function setActiveCurrency(code: string) {
  activeCurrency = code
  formatter = build(code)
}
export const getActiveCurrency = () => activeCurrency

export const money = (value: number | null | undefined) => formatter.format(Number(value ?? 0))

export const compactMoney = (value: number) => {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (activeCurrency === 'INR') {
    if (abs >= 1e7) return `${sign}${(abs / 1e7).toFixed(1)}Cr`
    if (abs >= 1e5) return `${sign}${(abs / 1e5).toFixed(1)}L`
    if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(0)}k`
    return `${sign}${abs}`
  }
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(0)}k`
  return `${sign}${abs}`
}

export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

/** Local-date ISO string (YYYY-MM-DD) — avoids the UTC off-by-one of toISOString(). */
export const toISODate = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export const todayISO = () => toISODate(new Date())

export const addDaysISO = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export const daysUntil = (iso: string | null | undefined, from = todayISO()) => {
  if (!iso) return null
  const a = new Date(`${from}T00:00:00`).getTime()
  const b = new Date(`${iso.slice(0, 10)}T00:00:00`).getTime()
  return Math.round((b - a) / 86400000)
}

export const formatDate = (iso: string | null | undefined, fallback = '—') =>
  iso
    ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
      })
    : fallback

export const formatDateLong = (iso: string | null | undefined, fallback = 'Date to be decided') =>
  iso
    ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : fallback

export const formatTime = (value: string | null | undefined, fallback = '') => {
  if (!value) return fallback
  const [h, m] = value.split(':')
  const d = new Date()
  d.setHours(Number(h), Number(m), 0, 0)
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
      })
    : ''

export const relativeDue = (iso: string | null | undefined) => {
  const d = daysUntil(iso)
  if (d === null) return 'No date'
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d < 0) return `${Math.abs(d)} days overdue`
  return `In ${d} days`
}
