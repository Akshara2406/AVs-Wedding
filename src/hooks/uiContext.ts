import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error' | 'info'
export type ToastApi = (message: string, kind?: ToastKind) => void

export const ToastContext = createContext<ToastApi>(() => {})
export const useToast = () => useContext(ToastContext)

export type ConfirmOptions = {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
}
export type ConfirmApi = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<ConfirmApi>(() => Promise.resolve(false))
export const useConfirm = () => useContext(ConfirmContext)
