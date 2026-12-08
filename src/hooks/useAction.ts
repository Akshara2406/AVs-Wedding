import { useCallback, useState } from 'react'
import { errorMessage } from '../lib/validations'
import { useToast } from './uiContext'
import { useWedding } from './dataContext'

/**
 * Runs a write operation with consistent behaviour: blocks while offline, prevents double
 * submission, shows a toast on success/failure and refreshes shared data afterwards.
 */
export function useAction() {
  const toast = useToast()
  const { reload, online } = useWedding()
  const [busy, setBusy] = useState(false)

  const run = useCallback(
    async (fn: () => Promise<unknown>, success?: string): Promise<boolean> => {
      if (busy) return false
      if (!online) {
        toast('You are offline. Reconnect to save changes.', 'error')
        return false
      }
      setBusy(true)
      try {
        await fn()
        if (success) toast(success, 'success')
        await reload(true)
        return true
      } catch (e) {
        toast(errorMessage(e), 'error')
        return false
      } finally {
        setBusy(false)
      }
    },
    [busy, online, reload, toast],
  )

  return { run, busy }
}
