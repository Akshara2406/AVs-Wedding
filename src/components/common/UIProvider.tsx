import { useCallback, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import {
  ConfirmContext, ToastContext, type ConfirmOptions, type ToastKind,
} from '../../hooks/uiContext'
import Modal from '../modals/Modal'

type ToastItem = { id: number; kind: ToastKind; message: string }
type Pending = ConfirmOptions & { resolve: (v: boolean) => void }

const icons = { success: CheckCircle2, error: XCircle, info: Info }

export default function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [pending, setPending] = useState<Pending | null>(null)
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const toast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = ++seq.current
    setToasts((t) => [...t.slice(-3), { id, kind, message }])
    window.setTimeout(() => dismiss(id), kind === 'error' ? 7000 : 4000)
  }, [dismiss])

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  )

  const settle = (v: boolean) => {
    pending?.resolve(v)
    setPending(null)
  }

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <div className="toast-region" aria-live="polite" aria-atomic="false">
          {toasts.map((t) => {
            const Icon = icons[t.kind]
            return (
              <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
                <Icon size={18} />
                <span>{t.message}</span>
                <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss"><X size={15} /></button>
              </div>
            )
          })}
        </div>
        {pending && (
          <Modal title={pending.title} size="sm" onClose={() => settle(false)}
            footer={
              <>
                <button className="btn btn-secondary" type="button" onClick={() => settle(false)}>Cancel</button>
                <button className={`btn ${pending.danger ? 'btn-danger' : 'btn-primary'}`} type="button" autoFocus onClick={() => settle(true)}>
                  {pending.confirmLabel ?? 'Confirm'}
                </button>
              </>
            }>
            <p className="confirm-message">{pending.message}</p>
          </Modal>
        )}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  )
}
