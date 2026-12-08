import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Heart, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../hooks/authContext'
import './auth.css'

export default function AuthScreen() {
  const auth = useAuth()
  const [email, setEmail] = useState(auth.email)

  const submit = (e: FormEvent) => { e.preventDefault(); void auth.sendOtp(email) }

  return (
    <section className="auth-layout">
      <div className="auth-decoration">
        <div className="auth-brand"><span className="brand-mark"><Heart size={20} /></span><span>AV's Wedding</span></div>
        <div className="auth-message">
          <h1>Akshara <span>&</span> Vishal</h1>
          <p>Every event, service, guest and rupee of the celebration, planned in one place.</p>
        </div>
        <div className="auth-bottom-note"><Heart size={14} /> Made with love, for our favourite days.</div>
      </div>
      <div className="auth-panel">
        <div className="auth-form-wrap">
          <div className="mobile-brand"><span className="brand-mark"><Heart size={18} /></span> AV's Wedding</div>
          <h2>Welcome back</h2>
          <p className="auth-description">Enter your email and we will send you a 6-digit sign-in code. No password needed.</p>
          <form onSubmit={submit} className="auth-form">
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={auth.busy}>
              {auth.busy ? 'Sending code...' : 'Continue with email'} <ArrowUpRight size={17} />
            </button>
          </form>
          {auth.error && <p className="feedback error" role="alert">{auth.error}</p>}
          {auth.notice && <p className="feedback info" role="status">{auth.notice}</p>}
          <div className="secure-note"><ShieldCheck size={15} /> Private access for invited family and friends</div>
        </div>
      </div>
    </section>
  )
}
