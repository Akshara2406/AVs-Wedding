import { createContext, useContext } from 'react'
import type { FinanceResult } from '../lib/finance'
import type { WeddingData } from '../types'

export type DataApi = {
  data: WeddingData
  finance: FinanceResult
  loading: boolean
  loaded: boolean
  error: string
  warnings: string[]
  lastSynced: Date | null
  online: boolean
  reload: (silent?: boolean) => Promise<void>
}

export const DataContext = createContext<DataApi | null>(null)

export function useWedding() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useWedding must be used inside DataProvider')
  return ctx
}
