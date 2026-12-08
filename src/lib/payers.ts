import { signedAmount } from './finance'
import type { Payment } from '../types'

export const NO_PAYER = 'Not recorded'

export type PayerTotal = { name: string; paid: number; count: number }

const clean = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ')

/** Names already used for "Paid by", most-used first, so the form can suggest consistent spellings. */
export function knownPayers(payments: Payment[]): string[] {
  const counts = new Map<string, { name: string; n: number }>()
  for (const p of payments) {
    const name = clean(p.payer_name)
    if (!name) continue
    const k = name.toLowerCase()
    const cur = counts.get(k)
    if (cur) cur.n += 1
    else counts.set(k, { name, n: 1 })
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((x) => x.name)
}

/** Net money paid by each person (refunds reduce it). Names are matched ignoring case and extra spaces. */
export function paidByPerson(payments: Payment[]): PayerTotal[] {
  const map = new Map<string, PayerTotal>()
  for (const p of payments) {
    const name = clean(p.payer_name) || NO_PAYER
    const k = name.toLowerCase()
    const cur = map.get(k) ?? { name, paid: 0, count: 0 }
    cur.paid += signedAmount(p)
    cur.count += 1
    map.set(k, cur)
  }
  return [...map.values()]
    .map((x) => ({ ...x, paid: Math.round(x.paid * 100) / 100 }))
    .sort((a, b) => (a.name === NO_PAYER ? 1 : b.name === NO_PAYER ? -1 : b.paid - a.paid))
}

/** Comma-separated names of the people who paid, e.g. "Vishal, Akshara". Empty string when nothing is recorded. */
export function payerNames(payments: Payment[]): string {
  const seen = new Map<string, string>()
  for (const p of payments) {
    if (p.payment_type === 'refund') continue
    const name = clean(p.payer_name)
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name)
  }
  return [...seen.values()].join(', ')
}
