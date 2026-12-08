import { Clock3 } from 'lucide-react'
import { useAuth } from '../../hooks/authContext'
import './auth.css'

export default function PendingAccess() {
  const auth = useAuth()
  return (
    <section className="simple-auth-card">
      <div className="auth-icon pending-icon"><Clock3 size={22} /></div>
      <p className="eyebrow">ACCESS REQUESTED</p>
      <h2>You're on the list</h2>
      <p className="auth-description">Your sign-in was successful, but your email hasn't been approved for the wedding workspace yet. The admin can review your access request in Settings → Access requests.</p>
      <button className="btn btn-secondary btn-block btn-lg" type="button" onClick={auth.backToLogin}>Back to sign in</button>
    </section>
  )
}
