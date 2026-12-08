-- =====================================================================================
-- AV's Wedding — migration 9: the old single "event_id" must not be forced
-- Expenses, tasks and services can now cover one, several, all or no events (link tables +
-- all_events), so the legacy event_id column has to accept NULL. Fixes:
--   null value in column "event_id" of relation "expenses" violates not-null constraint
-- Only relaxes a constraint (never drops data). Safe to run more than once.
-- =====================================================================================
do $$
declare t text;
begin
  foreach t in array array['expenses','tasks','vendors'] loop
    if exists (select 1 from information_schema.columns
               where table_schema='public' and table_name=t and column_name='event_id' and is_nullable='NO') then
      execute format('alter table public.%I alter column event_id drop not null', t);
      raise notice '%.event_id is now optional', t;
    end if;
  end loop;
end $$;
