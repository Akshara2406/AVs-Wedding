import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Heart } from 'lucide-react'
import ThemeProvider from './components/common/ThemeProvider'
import UIProvider from './components/common/UIProvider'
import AppShell from './components/layout/AppShell'
import AuthProvider from './features/auth/AuthProvider'
import AuthScreen from './features/auth/AuthScreen'
import OtpScreen from './features/auth/OtpScreen'
import PendingAccess from './features/auth/PendingAccess'
const BudgetPage = lazy(() => import('./features/finance/BudgetPage'))
const Dashboard = lazy(() => import('./features/dashboard/Dashboard'))
import EventsPage from './features/events/EventsPage'
import GuestsPage from './features/guests/GuestsPage'
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'))
import SettingsPage from './features/settings/SettingsPage'
import TasksPage from './features/tasks/TasksPage'
import VendorsPage from './features/vendors/VendorsPage'
import { DataProvider } from './hooks/DataProvider'
import { useAuth } from './hooks/authContext'
import { useReminders } from './hooks/useReminders'
import { NAV_ITEMS, type SectionId } from './lib/constants'
import { isSupabaseConfigured } from './lib/supabase'
import { LoadingState } from './components/common/ui'

// A fresh launch (new tab / app open / installed PWA) always lands on Overview, even if the
// browser remembered an older #/guests style address. Later reloads in the same session keep the page.
if (typeof window !== 'undefined' && !window.sessionStorage.getItem('av-session-started')) {
  window.sessionStorage.setItem('av-session-started', '1')
  if (window.location.hash !== '#/overview') window.location.hash = '/overview'
}

const sectionFromHash = (): SectionId => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return (NAV_ITEMS.find((n) => n.id === id)?.id ?? 'overview') as SectionId
}

function Workspace() {
  const [section, setSection] = useState<SectionId>(sectionFromHash)
  useReminders()

  useEffect(() => {
    const onHash = () => setSection(sectionFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = useCallback((s: SectionId) => {
    if (window.location.hash !== `#/${s}`) window.location.hash = `/${s}`
    setSection(s)
  }, [])

  return (
    <AppShell section={section} onNavigate={navigate}>
      <Suspense fallback={<div className="page"><LoadingState /></div>}>
      {section === 'overview' && <Dashboard onNavigate={navigate} />}
      {section === 'events' && <EventsPage />}
      {section === 'vendors' && <VendorsPage />}
      {section === 'tasks' && <TasksPage />}
      {section === 'guests' && <GuestsPage />}
      {section === 'budget' && <BudgetPage />}
      {section === 'reports' && <ReportsPage />}
      {section === 'settings' && <SettingsPage />}
      </Suspense>
    </AppShell>
  )
}

function Splash({ children }: { children?: ReactNode }) {
  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ textAlign: 'center' }}>
        <span className="brand-mark" style={{ display: 'inline-flex', width: 52, height: 52, background: 'linear-gradient(145deg,#913d5d,#d17a89)', color: '#fff', borderRadius: '50%', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Heart size={22} /></span>
        {children ?? <div className="spinner" style={{ margin: '0 auto' }} role="status" aria-label="Loading" />}
      </div>
    </div>
  )
}

function Gate() {
  const auth = useAuth()
  if (auth.status === 'loading') return <Splash />
  if (auth.status === 'signedOut') return <AuthScreen />
  if (auth.status === 'otp') return <OtpScreen />
  if (auth.status === 'pending') return <PendingAccess />
  return <DataProvider><Workspace /></DataProvider>
}

export default function App() {
  if (!isSupabaseConfigured) {
    return (
      <ThemeProvider>
        <div className="simple-auth-card" style={{ width: 'min(100% - 40px, 520px)', margin: '10vh auto', padding: 32, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18 }}>
          <AlertTriangle size={26} color="var(--danger)" />
          <h2 style={{ margin: '12px 0 8px' }}>Supabase isn't configured</h2>
          <p className="muted">Create a file named <code>.env</code> in the project folder (copy <code>.env.example</code>) and set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then restart <code>npm run dev</code>.</p>
        </div>
      </ThemeProvider>
    )
  }
  return (
    <ThemeProvider>
      <UIProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </UIProvider>
    </ThemeProvider>
  )
}
