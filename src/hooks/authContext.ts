import { createContext, useContext } from 'react'
import type { Member } from '../types'

export type AuthStatus = 'loading' | 'signedOut' | 'otp' | 'pending' | 'ready'

export type AuthApi = {
  status: AuthStatus
  email: string
  member: Member | null
  canEdit: boolean
  isAdmin: boolean
  userId: string | null
  displayName: string
  error: string
  notice: string
  busy: boolean
  sendOtp: (email: string) => Promise<void>
  verifyOtp: (code: string) => Promise<void>
  backToLogin: () => void
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthApi | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
