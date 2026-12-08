-- =====================================================================================
-- AV's Wedding — migration 8 of 8: optional "relation / side" on guests
-- (e.g. Dad's side, Mom's side, My friend). Free text, optional. Additive; safe to re-run.
-- =====================================================================================
alter table if exists public.guests add column if not exists relation text;
