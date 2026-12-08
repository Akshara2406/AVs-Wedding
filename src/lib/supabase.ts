import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ??
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

/**
 * Only the public (anon / publishable) key is ever used in the browser.
 * Never put the service-role key in any VITE_ variable.
 */
export const supabase = createClient(
  supabaseUrl ?? 'http://localhost:54321',
  supabaseKey ?? 'missing-key',
  { auth: { persistSession: true, autoRefreshToken: true } },
)

export const FILES_BUCKET = 'wedding-files'
