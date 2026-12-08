import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Mail } from 'lucide-react'
import { useAuth } from '../../hooks/authContext'
import { OTP_LENGTH } from './authTypes'
import './auth.css'

export default function OtpScreen() {
  const auth = useAuth()
  const [otp, setOtp] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); void auth.verifyOtp(otp) }

  return (
    <section className="simple-auth-card">
      <div className="auth-icon"><Mail size={22} /></div>
      <p className="eyebrow">ONE LITTLE STEP</p>
      <h2>Check your inbox</h2>
      <p className="auth-description">We sent an {OTP_LENGTH}-digit verification code to <strong>{auth.email}</strong>. Enter it below to continue.</p>
      <form onSubmit={submit} className="auth-form">
        <label htmlFor="otp">Verification code</label>
        <input id="otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={OTP_LENGTH}
          placeholder={`Enter ${OTP_LENGTH}-digit code`} value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))} required autoFocus />
        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={auth.busy}>
          {auth.busy ? 'Verifying...' : 'Verify and sign in'} <ArrowUpRight size={17} />
        </button>
      </form>
      {auth.error && <p className="feedback error" role="alert">{auth.error}</p>}
      <button className="text-button" type="button" onClick={auth.backToLogin}>Use a different email address</button>
    </section>
  )
}
