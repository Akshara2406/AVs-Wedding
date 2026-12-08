import { supabase } from '../../lib/supabase'
import type { Member } from '../../types'

export type AccessResult =
  | { kind: 'member'; member: Member }
  | { kind: 'pending' }

/** Look up the signed-in user in wedding_members (by user id, then by email). */
export async function resolveAccess(userId: string, rawEmail: string): Promise<AccessResult> {
  const email = rawEmail.trim().toLowerCase()

  const byId = await supabase.from('wedding_members').select('email, user_id, role').eq('user_id', userId).maybeSingle()
  if (byId.error) throw new Error(`Unable to check access: ${byId.error.message}`)
  if (byId.data) return { kind: 'member', member: byId.data as Member }

  const byEmail = await supabase.from('wedding_members').select('email, user_id, role').eq('email', email).maybeSingle()
  if (byEmail.error) throw new Error(`Unable to check access: ${byEmail.error.message}`)
  if (byEmail.data) return { kind: 'member', member: byEmail.data as Member }

  const request = await supabase.from('access_requests').select('id').eq('email', email).maybeSingle()
  if (request.error) throw new Error(`Unable to check access request: ${request.error.message}`)
  if (!request.data) {
    const insert = await supabase.from('access_requests').insert({ email, requested_by: userId, status: 'pending' })
    if (insert.error) throw new Error(`Unable to submit access request: ${insert.error.message}`)
  }
  return { kind: 'pending' }
}

export async function requestOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
  if (error) throw new Error(error.message)
}

export async function confirmOtp(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw new Error(error.message)
  return data.user
}
