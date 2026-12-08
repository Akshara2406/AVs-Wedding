export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
export const isPhone = (v: string) => /^[+\d][\d\s()-]{5,19}$/.test(v.trim())

/** Parse a user-entered amount. Returns NaN for blanks/invalid so callers can decide. */
export const parseAmount = (v: string) => {
  const t = v.trim().replace(/,/g, '')
  if (t === '') return NaN
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

export const amountOrZero = (v: string) => (v.trim() === '' ? 0 : parseAmount(v))

export function requireText(value: string, message: string) {
  if (!value.trim()) throw new ValidationError(message)
  return value.trim()
}

export function requireAmount(value: string, label: string, { min = 0, allowEmpty = false } = {}) {
  if (allowEmpty && value.trim() === '') return null
  const n = parseAmount(value)
  if (Number.isNaN(n)) throw new ValidationError(`Enter a valid number for ${label}.`)
  if (n < min) throw new ValidationError(`${label} cannot be less than ${min}.`)
  if (n > 1e11) throw new ValidationError(`${label} is unrealistically large.`)
  return n
}

export function optionalEmail(value: string) {
  const v = value.trim()
  if (v && !isEmail(v)) throw new ValidationError('Enter a valid email address.')
  return v || null
}

export function optionalPhone(value: string) {
  const v = value.trim()
  if (v && !isPhone(v)) throw new ValidationError('Enter a valid phone number.')
  return v || null
}

export function validTimeRange(start: string, end: string) {
  if (start && end && end < start) throw new ValidationError('End time cannot be earlier than start time.')
}

export class ValidationError extends Error {}

export const nullable = (v: string) => (v.trim() === '' ? null : v.trim())

export function errorMessage(e: unknown, fallback = 'Something went wrong.') {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return fallback
}
