import { createContext, useContext } from 'react'

export type ThemePref = 'light' | 'dark' | 'system'
export type ThemeApi = { pref: ThemePref; resolved: 'light' | 'dark'; setPref: (p: ThemePref) => void; toggle: () => void }

export const ThemeContext = createContext<ThemeApi>({ pref: 'light', resolved: 'light', setPref: () => {}, toggle: () => {} })
export const useTheme = () => useContext(ThemeContext)
