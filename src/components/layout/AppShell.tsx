import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BarChart3, CalendarRange, Heart, LayoutDashboard, ListChecks, LogOut, Menu, Moon, MoreHorizontal,
  Settings as SettingsIcon, Store, Sun, Users, Wallet, WifiOff, X,
} from 'lucide-react'
import { NAV_ITEMS, type SectionId } from '../../lib/constants'
import { useAuth } from '../../hooks/authContext'
import { useWedding } from '../../hooks/dataContext'
import { useTheme } from '../../hooks/themeContext'

const ICONS: Record<SectionId, ReactNode> = {
  overview: <LayoutDashboard size={19} />, events: <CalendarRange size={19} />, vendors: <Store size={19} />,
  tasks: <ListChecks size={19} />, guests: <Users size={19} />, budget: <Wallet size={19} />,
  reports: <BarChart3 size={19} />, settings: <SettingsIcon size={19} />,
}
const PRIMARY_MOBILE: SectionId[] = ['overview', 'events', 'vendors', 'tasks']

function NavList({ section, onPick }: { section: SectionId; onPick: (s: SectionId) => void }) {
  return (
    <ul className="nav-list">
      {NAV_ITEMS.map((n) => (
        <li key={n.id}>
          <a className="nav-link" href={`#/${n.id}`} aria-current={n.id === section ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); onPick(n.id) }}>{ICONS[n.id]}{n.label}</a>
        </li>
      ))}
    </ul>
  )
}

type Props = { section: SectionId; onNavigate: (s: SectionId) => void; children: ReactNode }

export default function AppShell({ section, onNavigate, children }: Props) {
  const auth = useAuth()
  const { data, online, lastSynced, loading } = useWedding()
  const theme = useTheme()
  const [drawer, setDrawer] = useState(false)
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!menu) return
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menu])

  useEffect(() => { window.scrollTo({ top: 0 }); mainRef.current?.focus({ preventScroll: true }) }, [section])

  const go = (s: SectionId) => { setDrawer(false); setMenu(false); onNavigate(s) }
  const current = NAV_ITEMS.find((n) => n.id === section)
  const name = auth.displayName || auth.email
  const initials = (auth.displayName || auth.email).slice(0, 2)
  const syncText = lastSynced ? `Synced ${lastSynced.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : 'Not synced'

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand"><span className="brand-mark"><Heart size={18} /></span><span>{data.settings.wedding_name}</span></div>
        <nav><NavList section={section} onPick={go} /></nav>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-btn menu-btn" type="button" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div className="topbar-title"><h1>{current?.label}</h1></div>
          <div className="topbar-actions">
            <span className={`sync-pill${online ? '' : ' is-offline'}`} title={online ? 'Data loaded from the database' : 'Offline — figures may be out of date'}>
              {online ? <span className="sync-dot" /> : <WifiOff size={14} />}
              <span className="sync-text">{online ? (loading ? 'Syncing…' : syncText) : 'Offline'}</span>
            </span>
            <button className="icon-btn" type="button" onClick={theme.toggle} aria-label={theme.resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              {theme.resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="user-menu" ref={menuRef}>
              <button className="avatar" type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)} aria-label="Account menu">{initials}</button>
              {menu && (
                <div className="menu-panel" role="menu">
                  <div className="menu-head"><strong>{name}</strong><span>{auth.member?.role} · {auth.email}</span></div>
                  <button className="menu-item" role="menuitem" type="button" onClick={() => go('settings')}><SettingsIcon size={16} /> Profile &amp; settings</button>
                  <button className="menu-item" role="menuitem" type="button" onClick={() => void auth.signOut()}><LogOut size={16} /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        {!online && (
          <div className="offline-banner" role="status">
            <WifiOff size={16} />
            <span>You're offline. {lastSynced ? `Showing data last synced at ${lastSynced.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} — it may be out of date.` : ''} Changes can't be saved until you reconnect.</span>
          </div>
        )}

        <main ref={mainRef} tabIndex={-1} style={{ outline: 'none' }}>{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Quick navigation">
        {PRIMARY_MOBILE.map((id) => (
          <a key={id} href={`#/${id}`} aria-current={id === section ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(id) }}>
            {ICONS[id]}{NAV_ITEMS.find((n) => n.id === id)?.label}
          </a>
        ))}
        <button type="button" onClick={() => setDrawer(true)} aria-label="More sections"><MoreHorizontal size={19} />More</button>
      </nav>

      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <aside className="drawer" aria-label="All sections">
            <div className="drawer-head">
              <div className="brand" style={{ paddingBottom: 0 }}><span className="brand-mark"><Heart size={18} /></span><span>{data.settings.wedding_name}</span></div>
              <button className="icon-btn" type="button" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <NavList section={section} onPick={go} />
            <div className="divider" />
            <button className="nav-link" type="button" onClick={() => void auth.signOut()}><LogOut size={19} /> Sign out</button>
          </aside>
        </>
      )}
    </div>
  )
}
