-- =====================================================================================
-- AV's Wedding — migration 6 of 6: services that cover one, several or all events
--  * vendors.all_events            : service applies to every event
--  * vendor_events (new table)     : which events a service covers (many-to-many)
--  * contact details optional      : drops NOT NULL on vendors contact columns if your table had it
-- The "vendors" table keeps its name (it holds the services/bookings); only the app wording changed.
-- Additive and safe to run more than once. Existing vendors.event_id values are copied across.
-- =====================================================================================

alter table if exists public.vendors add column if not exists all_events boolean not null default false;

-- Contact details must never be forced -------------------------------------------------
do $$
declare c text;
begin
  if to_regclass('public.vendors') is null then return; end if;
  foreach c in array array['contact_person','phone','email','address','category','notes'] loop
    if exists (select 1 from information_schema.columns
               where table_schema='public' and table_name='vendors' and column_name=c and is_nullable='NO') then
      execute format('alter table public.vendors alter column %I drop not null', c);
      raise notice 'vendors.% is now optional', c;
    end if;
  end loop;
end $$;

-- Which events does a service cover? ----------------------------------------------------
do $$
begin
  if to_regclass('public.vendors') is null or to_regclass('public.events') is null then
    raise notice 'vendors or events table missing: skipping vendor_events';
    return;
  end if;

  create table if not exists public.vendor_events (
    id         uuid primary key default gen_random_uuid(),
    vendor_id  uuid not null references public.vendors(id) on delete cascade,
    event_id   uuid not null references public.events(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (vendor_id, event_id)
  );
  create index if not exists idx_vendor_events_event on public.vendor_events(event_id);

  -- Copy the old single-event link, once.
  insert into public.vendor_events (vendor_id, event_id)
  select v.id, v.event_id from public.vendors v
  where v.event_id is not null
  on conflict (vendor_id, event_id) do nothing;

  alter table public.vendor_events enable row level security;
  drop policy if exists vendor_events_select on public.vendor_events;
  drop policy if exists vendor_events_insert on public.vendor_events;
  drop policy if exists vendor_events_update on public.vendor_events;
  drop policy if exists vendor_events_delete on public.vendor_events;
  create policy vendor_events_select on public.vendor_events for select to authenticated using (public.is_wedding_member());
  create policy vendor_events_insert on public.vendor_events for insert to authenticated with check (public.can_edit_wedding());
  create policy vendor_events_update on public.vendor_events for update to authenticated using (public.can_edit_wedding()) with check (public.can_edit_wedding());
  create policy vendor_events_delete on public.vendor_events for delete to authenticated using (public.can_edit_wedding());
  revoke all on public.vendor_events from anon;
  grant select, insert, update, delete on public.vendor_events to authenticated;
end $$;
