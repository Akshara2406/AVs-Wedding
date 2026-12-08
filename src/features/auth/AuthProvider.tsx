import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { errorMessage } from '../../lib/validations'
import { AuthContext, type AuthApi, type AuthStatus } from '../../hooks/authContext'
import type { Member } from '../../types'
import { confirmOtp, requestOtp, resolveAccess } from './authService'
import { OTP_LENGTH } from './authTypes'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [email, setEmail] = useState('')
  const [member, setMember] = useState<Member | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const manualSignOut = useRef(false)
  const checking = useRef<string | null>(null)
  const statusRef = useRef<AuthStatus>('loading')

  const apply = useCallback((s: AuthStatus) => { statusRef.current = s; setStatus(s) }, [])

  const checkMember = useCallback(async (uid: string, userEmail: string, name: string) => {
    if (checking.current === uid) return
    checking.current = uid
    try {
      const access = await resolveAccess(uid, userEmail)
      if (access.kind === 'member') {
        setMember(access.member)
        setUserId(uid)
        setEmail(userEmail.trim().toLowerCase())
        setDisplayName(name)
        setError('')
        apply('ready')
      } else {
        setMember(null)
        apply('pending')
        manualSignOut.current = true
        await supabase.auth.signOut()
      }
    } catch (e) {
      setError(errorMessage(e))
      apply('signedOut')
      manualSignOut.current = true
      await supabase.auth.signOut()
    } finally {
      checking.current = null
    }
  }, [apply])

  useEffect(() => {
    let active = true
    const nameOf = (u: { user_metadata?: Record<string, unknown> }) => String(u.user_metadata?.full_name ?? '')

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      const user = data.session?.user
      if (sessionError) setNotice('Your session could not be restored. Please sign in again.')
      if (user?.id && user.email) void checkMember(user.id, user.email, nameOf(user))
      else if (statusRef.current === 'loading') apply('signedOut')
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (session?.user?.id && session.user.email) {
        const user = session.user
        if (event === 'USER_UPDATED') setDisplayName(nameOf(user))
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
          window.setTimeout(() => { if (active) void checkMember(user.id, user.email!, nameOf(user)) }, 0)
        }
      } else if (event === 'SIGNED_OUT') {
        setMember(null)
        setUserId(null)
        if (statusRef.current === 'pending') return
        if (!manualSignOut.current && statusRef.current === 'ready') {
          setNotice('Your session has expired. Please sign in again.')
        }
        manualSignOut.current = false
        apply('signedOut')
      }
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [apply, checkMember])

  const sendOtp = useCallback(async (raw: string) => {
    const clean = raw.trim().toLowerCase()
    setError(''); setNotice('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError('Please enter a valid email address.'); return }
    setBusy(true)
    try {
      await requestOtp(clean)
      setEmail(clean)
      setNotice('Your verification code is on its way. Please check your inbox.')
      apply('otp')
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }, [apply])

  const verifyOtp = useCallback(async (code: string) => {
    setError('')
    if (code.trim().length !== OTP_LENGTH) { setError(`Please enter the complete ${OTP_LENGTH}-digit verification code.`); return }
    setBusy(true)
    try {
      const user = await confirmOtp(email, code.trim())
      if (!user?.id || !user.email) throw new Error('Unable to verify your account. Please try again.')
      await checkMember(user.id, user.email, String(user.user_metadata?.full_name ?? ''))
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }, [email, checkMember])

  const backToLogin = useCallback(() => { setError(''); setNotice(''); apply('signedOut') }, [apply])

  const signOut = useCallback(async () => {
    manualSignOut.current = true
    const { error: e } = await supabase.auth.signOut()
    if (e) { manualSignOut.current = false; setError(e.message); return }
    setMember(null); setUserId(null); setError(''); setNotice('')
    apply('signedOut')
  }, [apply])

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser()
    setDisplayName(String(data.user?.user_metadata?.full_name ?? ''))
  }, [])

  const canEdit = member?.role === 'admin' || member?.role === 'editor'
  const value: AuthApi = useMemo(() => ({
    status, email, member, canEdit, isAdmin: member?.role === 'admin', userId, displayName,
    error, notice, busy, sendOtp, verifyOtp, backToLogin, signOut, refreshProfile,
  }), [status, email, member, canEdit, userId, displayName, error, notice, busy, sendOtp, verifyOtp, backToLogin, signOut, refreshProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
