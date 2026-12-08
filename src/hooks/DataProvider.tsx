import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { loadWeddingData } from '../lib/api'
import { computeFinance } from '../lib/finance'
import { defaultSettings } from '../lib/normalize'
import { setActiveCurrency } from '../lib/utils/format'
import { errorMessage } from '../lib/validations'
import type { WeddingData } from '../types'
import { DataContext, type DataApi } from './dataContext'
import { useOnline } from './useOnline'

const empty: WeddingData = {
  events: [], vendors: [], deliverables: [], payments: [], expenses: [], tasks: [],
  checklist: [], guests: [], invitations: [], categoryBudgets: [], settings: defaultSettings,
}

const STALE_MS = 60_000

/**
 * Loads every wedding table once and derives all totals from those records, so every module
 * (dashboard, events, vendors, finance, reports) reads exactly the same numbers.
 * Data lives only in memory — nothing private is written to the service-worker cache.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<WeddingData>(empty)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  const online = useOnline()
  const inflight = useRef<Promise<void> | null>(null)
  const syncedAt = useRef(0)

  const reload = useCallback(async (silent = false) => {
    if (inflight.current) return inflight.current
    const job = (async () => {
      if (!silent) setLoading(true)
      try {
        const result = await loadWeddingData()
        setData(result.data)
        setWarnings(result.warnings)
        setError('')
        setActiveCurrency(result.data.settings.currency)
        const now = new Date()
        setLastSynced(now)
        syncedAt.current = now.getTime()
        setLoaded(true)
      } catch (e) {
        setError(errorMessage(e, 'Unable to load wedding data.'))
      } finally {
        setLoading(false)
        inflight.current = null
      }
    })()
    inflight.current = job
    return job
  }, [])

  useEffect(() => { void reload() }, [reload])

  useEffect(() => {
    const refreshIfStale = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - syncedAt.current > STALE_MS) {
        void reload(true)
      }
    }
    document.addEventListener('visibilitychange', refreshIfStale)
    window.addEventListener('online', refreshIfStale)
    return () => {
      document.removeEventListener('visibilitychange', refreshIfStale)
      window.removeEventListener('online', refreshIfStale)
    }
  }, [reload])

  const finance = useMemo(
    () => computeFinance({
      events: data.events, vendors: data.vendors, expenses: data.expenses, payments: data.payments,
      settings: data.settings, categoryBudgets: data.categoryBudgets,
    }),
    [data],
  )

  const value: DataApi = { data, finance, loading, loaded, error, warnings, lastSynced, online, reload }
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
