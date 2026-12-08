-- =====================================================================================
-- AV's Wedding — migration 7 of 7: tasks & expenses that cover one, several or all events,
-- plus optional dates.
--  * tasks.all_events / task_events (new)         : a task can belong to several events or be common to all
--  * expenses.all_events / expense_events (new)   : same for expenses
--  * dates & attachments optional                 : drops NOT NULL on due/expense/payment-due dates if your table forced them
-- Additive and safe to run more than once. Existing single-event links (event_id) are copied across.
-- =====================================================================================

alter table if exists public.tasks    add column if not exists all_events boolean not null default false;
alter table if exists public.expenses add column if not exists all_events boolean not null default false;

-- Optional fields must never be forced by the database ----------------------------------
do $$
declare spec text[]; c text;
begin
  foreach spec slice 1 in array array[
    array['tasks','due_date'], array['tasks','description'],
    array['expenses','expense_date'], array['expenses','payment_due_date'], array['expenses','category'],
    array['expenses','notes'], array['expenses','receipt_path'],
    array['vendors','payment_due_date']
  ] loop
    if exists (select 1 from information_schema.columns
               where table_schema='public' and table_name=spec[1] and column_name=spec[2] and is_nullable='NO') then
      execute format('alter table public.%I alter column %I drop not null', spec[1], spec[2]);
      raise notice '%.% is now optional', spec[1], spec[2];
    end if;
  end loop;
end $$;

-- Link tables ------------------------------------------------------------------------------
do $$
declare t text;
begin
  if to_regclass('public.events') is null then
    raise notice 'events table missing: skipping task_events / expense_events';
    return;
  end if;

  if to_regclass('public.tasks') is not null then
    create table if not exists public.task_events (
      id         uuid primary key default gen_random_uuid(),
      task_id    uuid not null references public.tasks(id) on delete cascade,
      event_id   uuid not null references public.events(id) on delete cascade,
      created_at timestamptz not null default now(),
      unique (task_id, event_id)
    );
    create index if not exists idx_task_events_event on public.task_events(event_id);
    insert into public.task_events (task_id, event_id)
      select id, event_id from public.tasks where event_id is not null
      on conflict (task_id, event_id) do nothing;
  end if;

  if to_regclass('public.expenses') is not null then
    create table if not exists public.expense_events (
      id         uuid primary key default gen_random_uuid(),
      expense_id uuid not null references public.expenses(id) on delete cascade,
      event_id   uuid not null references public.events(id) on delete cascade,
      created_at timestamptz not null default now(),
      unique (expense_id, event_id)
    );
    create index if not exists idx_expense_events_event on public.expense_events(event_id);
    insert into public.expense_events (expense_id, event_id)
      select id, event_id from public.expenses where event_id is not null
      on conflict (expense_id, event_id) do nothing;
  end if;

  foreach t in array array['task_events','expense_events'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_wedding_member())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.can_edit_wedding())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_edit_wedding()) with check (public.can_edit_wedding())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.can_edit_wedding())', t || '_delete', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
