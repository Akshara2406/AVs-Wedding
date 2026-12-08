-- AV's Wedding — ALL MIGRATIONS in order (1→10). Paste this whole file into Supabase → SQL Editor → Run.
-- Idempotent: safe to run again. Equivalent to running the ten files in supabase/migrations one by one.


-- >>>>>>>>>> 20261208000100_additive_columns.sql
-- =====================================================================================
-- AV's Wedding — migration 1 of 5: additive columns
-- Safe to run more than once. Adds ONLY what is missing; never drops, renames or rewrites
-- existing columns or data. Every statement is "if not exists".
-- =====================================================================================

-- events ---------------------------------------------------------------------------
alter table if exists public.events add column if not exists description text;
alter table if exists public.events add column if not exists status text not null default 'planned';
alter table if exists public.events add column if not exists created_at timestamptz not null default now();

-- vendors --------------------------------------------------------------------------
alter table if exists public.vendors add column if not exists contact_person text;
alter table if exists public.vendors add column if not exists address text;
alter table if exists public.vendors add column if not exists payment_due_date date;
alter table if exists public.vendors add column if not exists created_at timestamptz not null default now();

-- vendor_deliverables ----------------------------------------------------------------
alter table if exists public.vendor_deliverables add column if not exists description text;
alter table if exists public.vendor_deliverables add column if not exists notes text;
alter table if exists public.vendor_deliverables add column if not exists delivered_at timestamptz;
alter table if exists public.vendor_deliverables add column if not exists created_at timestamptz not null default now();

-- expenses (must exist before payments.expense_id can reference it) -------------------
alter table if exists public.expenses add column if not exists title text;
alter table if exists public.expenses add column if not exists category text;
alter table if exists public.expenses add column if not exists event_id uuid references public.events(id) on delete set null;
alter table if exists public.expenses add column if not exists vendor_id uuid references public.vendors(id) on delete cascade;
alter table if exists public.expenses add column if not exists estimated_amount numeric(14,2) not null default 0;
alter table if exists public.expenses add column if not exists actual_amount numeric(14,2);
alter table if exists public.expenses add column if not exists expense_date date;
alter table if exists public.expenses add column if not exists payment_due_date date;
alter table if exists public.expenses add column if not exists payment_status text not null default 'unpaid';
alter table if exists public.expenses add column if not exists notes text;
alter table if exists public.expenses add column if not exists receipt_path text;
alter table if exists public.expenses add column if not exists created_at timestamptz not null default now();

-- payments -------------------------------------------------------------------------
alter table if exists public.payments add column if not exists expense_id uuid references public.expenses(id) on delete cascade;
alter table if exists public.payments add column if not exists receipt_path text;
alter table if exists public.payments add column if not exists created_at timestamptz not null default now();
-- The app stores the payment date in payments.payment_date. If your table used another name
-- (date / paid_on / paid_at) the value is copied across; the old column is left untouched.
alter table if exists public.payments add column if not exists payment_date date;
do $$
declare c text;
begin
  if to_regclass('public.payments') is null then return; end if;
  foreach c in array array['date','paid_on','paid_at'] loop
    if exists (select 1 from information_schema.columns where table_schema='public' and table_name='payments' and column_name=c) then
      execute format('update public.payments set payment_date = %I::date where payment_date is null', c);
    end if;
  end loop;
  update public.payments set payment_date = coalesce(created_at::date, current_date) where payment_date is null;
end $$;

-- tasks ----------------------------------------------------------------------------
alter table if exists public.tasks add column if not exists event_id uuid references public.events(id) on delete set null;
alter table if exists public.tasks add column if not exists description text;
alter table if exists public.tasks add column if not exists priority text not null default 'medium';
alter table if exists public.tasks add column if not exists status text not null default 'not_started';
alter table if exists public.tasks add column if not exists due_date date;
alter table if exists public.tasks add column if not exists completed_at timestamptz;
alter table if exists public.tasks add column if not exists created_at timestamptz not null default now();

alter table if exists public.task_checklist_items add column if not exists title text;
alter table if exists public.task_checklist_items add column if not exists is_completed boolean not null default false;
alter table if exists public.task_checklist_items add column if not exists sort_order integer not null default 0;
alter table if exists public.task_checklist_items add column if not exists created_at timestamptz not null default now();

alter table if exists public.task_comments add column if not exists body text;
alter table if exists public.task_comments add column if not exists author_email text;
alter table if exists public.task_comments add column if not exists user_id uuid default auth.uid();
alter table if exists public.task_comments add column if not exists created_at timestamptz not null default now();

-- guests & invitations ---------------------------------------------------------------
alter table if exists public.guests add column if not exists name text;
alter table if exists public.guests add column if not exists phone text;
alter table if exists public.guests add column if not exists email text;
alter table if exists public.guests add column if not exists address text;
alter table if exists public.guests add column if not exists family_group text;
alter table if exists public.guests add column if not exists accompanying_guests integer not null default 0;
alter table if exists public.guests add column if not exists notes text;
alter table if exists public.guests add column if not exists rsvp_status text not null default 'pending';
alter table if exists public.guests add column if not exists created_at timestamptz not null default now();

alter table if exists public.guest_event_invitations add column if not exists invitation_status text not null default 'not_sent';
alter table if exists public.guest_event_invitations add column if not exists rsvp_status text not null default 'pending';
alter table if exists public.guest_event_invitations add column if not exists attendee_count integer not null default 1;
alter table if exists public.guest_event_invitations add column if not exists dietary_preference text;
alter table if exists public.guest_event_invitations add column if not exists special_requirements text;
alter table if exists public.guest_event_invitations add column if not exists invitation_sent_date date;
alter table if exists public.guest_event_invitations add column if not exists created_at timestamptz not null default now();

-- access_requests ------------------------------------------------------------------
alter table if exists public.access_requests add column if not exists created_at timestamptz not null default now();


-- >>>>>>>>>> 20261208000200_new_tables.sql
-- =====================================================================================
-- AV's Wedding — migration 2 of 5: new tables
-- wedding_settings, category_budgets, vendor_documents. All "create ... if not exists".
-- =====================================================================================

-- Single-row configuration for the wedding (id is always 1).
create table if not exists public.wedding_settings (
  id                   integer primary key default 1 check (id = 1),
  wedding_name         text not null default 'AV''s Wedding',
  currency             text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  total_budget         numeric(14,2) check (total_budget is null or total_budget >= 0),
  notify_tasks         boolean not null default true,
  notify_payments      boolean not null default true,
  notify_deliverables  boolean not null default true,
  reminder_days        integer not null default 7 check (reminder_days between 1 and 90),
  updated_at           timestamptz not null default now()
);
insert into public.wedding_settings (id) values (1) on conflict (id) do nothing;

-- Optional per-category budgets (category names match the app's category list).
create table if not exists public.category_budgets (
  category    text primary key check (length(trim(category)) > 0),
  amount      numeric(14,2) not null check (amount >= 0),
  updated_at  timestamptz not null default now()
);

-- Contracts and other documents attached to a vendor (the file itself lives in Storage).
create table if not exists public.vendor_documents (
  id          uuid primary key default gen_random_uuid(),
  vendor_id   uuid not null references public.vendors(id) on delete cascade,
  name        text not null,
  file_path   text not null,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);


-- >>>>>>>>>> 20261208000300_integrity.sql
-- =====================================================================================
-- AV's Wedding — migration 3 of 5: data integrity
--  * check constraints (added NOT VALID: enforced for new/changed rows, existing rows untouched)
--  * indexes and duplicate-prevention indexes
--  * foreign-key delete behaviour
--  * trigger that keeps expenses.payment_status consistent with recorded payments
-- Every step is wrapped so that a problem with legacy data produces a NOTICE instead of
-- aborting the whole migration. Read the NOTICE lines in the SQL editor output.
-- =====================================================================================

create or replace function pg_temp.av_add_check(tbl text, cname text, expr text) returns void
language plpgsql as $$
begin
  if to_regclass('public.' || tbl) is null then return; end if;
  if exists (select 1 from pg_constraint where conname = cname and conrelid = ('public.' || tbl)::regclass) then return; end if;
  execute format('alter table public.%I add constraint %I check (%s) not valid', tbl, cname, expr);
exception when others then
  raise notice 'Skipped check % on %: %', cname, tbl, sqlerrm;
end $$;

create or replace function pg_temp.av_try(stmt text) returns void
language plpgsql as $$
begin
  execute stmt;
exception when others then
  raise notice 'Skipped (%): %', left(stmt, 90), sqlerrm;
end $$;

-- ---- Check constraints -------------------------------------------------------------
do $do$ begin
perform pg_temp.av_add_check('events', 'events_status_check', $$status in ('planned','in_progress','completed','cancelled')$$);
perform pg_temp.av_add_check('events', 'events_budget_nonneg', $$budget is null or budget >= 0$$);
perform pg_temp.av_add_check('vendors', 'vendors_amount_nonneg', $$agreed_amount is null or agreed_amount >= 0$$);
perform pg_temp.av_add_check('vendor_deliverables', 'vendor_deliverables_status_check', $$status in ('pending','in_progress','delivered','accepted')$$);
perform pg_temp.av_add_check('payments', 'payments_amount_positive', $$amount > 0$$);
perform pg_temp.av_add_check('payments', 'payments_type_check', $$payment_type in ('advance','partial','final','refund','other')$$);
end $do$;
-- A payment belongs to a vendor OR an expense, never both (prevents double counting).
do $do$ begin
perform pg_temp.av_add_check('payments', 'payments_single_target', $$not (vendor_id is not null and expense_id is not null)$$);
perform pg_temp.av_add_check('expenses', 'expenses_amounts_nonneg', $$estimated_amount >= 0 and (actual_amount is null or actual_amount >= 0)$$);
perform pg_temp.av_add_check('expenses', 'expenses_payment_status_check', $$payment_status in ('unpaid','partial','paid')$$);
perform pg_temp.av_add_check('tasks', 'tasks_priority_check', $$priority in ('low','medium','high','urgent')$$);
perform pg_temp.av_add_check('tasks', 'tasks_status_check', $$status in ('not_started','in_progress','completed')$$);
perform pg_temp.av_add_check('guests', 'guests_rsvp_check', $$rsvp_status in ('pending','confirmed','declined','maybe')$$);
perform pg_temp.av_add_check('guests', 'guests_accompanying_nonneg', $$accompanying_guests >= 0$$);
perform pg_temp.av_add_check('guest_event_invitations', 'invitations_rsvp_check', $$rsvp_status in ('pending','confirmed','declined','maybe')$$);
perform pg_temp.av_add_check('guest_event_invitations', 'invitations_status_check', $$invitation_status in ('not_sent','sent')$$);
perform pg_temp.av_add_check('guest_event_invitations', 'invitations_attendees_nonneg', $$attendee_count >= 0$$);

end $do$;
-- ---- Indexes ---------------------------------------------------------------------
do $do$ begin
perform pg_temp.av_try('create index if not exists idx_vendors_event on public.vendors(event_id)');
perform pg_temp.av_try('create index if not exists idx_deliverables_vendor on public.vendor_deliverables(vendor_id)');
perform pg_temp.av_try('create index if not exists idx_deliverables_due on public.vendor_deliverables(due_date)');
perform pg_temp.av_try('create index if not exists idx_payments_vendor on public.payments(vendor_id)');
perform pg_temp.av_try('create index if not exists idx_payments_expense on public.payments(expense_id)');
perform pg_temp.av_try('create index if not exists idx_expenses_event on public.expenses(event_id)');
perform pg_temp.av_try('create index if not exists idx_expenses_vendor on public.expenses(vendor_id)');
perform pg_temp.av_try('create index if not exists idx_tasks_event on public.tasks(event_id)');
perform pg_temp.av_try('create index if not exists idx_tasks_due on public.tasks(due_date)');
perform pg_temp.av_try('create index if not exists idx_checklist_task on public.task_checklist_items(task_id)');
perform pg_temp.av_try('create index if not exists idx_comments_task on public.task_comments(task_id)');
perform pg_temp.av_try('create index if not exists idx_invitations_guest on public.guest_event_invitations(guest_id)');
perform pg_temp.av_try('create index if not exists idx_invitations_event on public.guest_event_invitations(event_id)');
perform pg_temp.av_try('create index if not exists idx_vendor_documents_vendor on public.vendor_documents(vendor_id)');

end $do$;
-- ---- Duplicate prevention --------------------------------------------------------------
-- One invitation per guest per event.
do $do$ begin
perform pg_temp.av_try('create unique index if not exists uq_invitation_guest_event on public.guest_event_invitations(guest_id, event_id)');
end $do$;
-- The same payment reference cannot be recorded twice against the same vendor / expense.
do $do$ begin
perform pg_temp.av_try($$create unique index if not exists uq_payment_vendor_ref on public.payments(vendor_id, lower(btrim(reference_number))) where vendor_id is not null and nullif(btrim(reference_number), '') is not null$$);
perform pg_temp.av_try($$create unique index if not exists uq_payment_expense_ref on public.payments(expense_id, lower(btrim(reference_number))) where expense_id is not null and nullif(btrim(reference_number), '') is not null$$);

end $do$;
-- ---- Foreign-key delete behaviour ------------------------------------------------------
-- Deleting an event keeps vendors / expenses / tasks (they become "shared"), and removes only the
-- event's guest invitations. Deleting a vendor/expense/guest/task removes what hangs off it.
do $$
declare
  spec record;
  fk record;
begin
  for spec in
    select * from (values
      ('vendors','event_id','events','set null'),
      ('expenses','event_id','events','set null'),
      ('tasks','event_id','events','set null'),
      ('guest_event_invitations','event_id','events','cascade'),
      ('guest_event_invitations','guest_id','guests','cascade'),
      ('vendor_deliverables','vendor_id','vendors','cascade'),
      ('vendor_documents','vendor_id','vendors','cascade'),
      ('payments','vendor_id','vendors','cascade'),
      ('payments','expense_id','expenses','cascade'),
      ('expenses','vendor_id','vendors','cascade'),
      ('task_checklist_items','task_id','tasks','cascade'),
      ('task_comments','task_id','tasks','cascade')
    ) as t(tbl, col, ref, action)
  loop
    continue when to_regclass('public.' || spec.tbl) is null or to_regclass('public.' || spec.ref) is null;
    begin
      for fk in
        select c.conname, c.confdeltype
        from pg_constraint c
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
        where c.contype = 'f' and c.conrelid = ('public.' || spec.tbl)::regclass
          and c.confrelid = ('public.' || spec.ref)::regclass and a.attname = spec.col and array_length(c.conkey, 1) = 1
      loop
        continue when (spec.action = 'cascade' and fk.confdeltype = 'c') or (spec.action = 'set null' and fk.confdeltype = 'n');
        execute format('alter table public.%I drop constraint %I', spec.tbl, fk.conname);
        execute format('alter table public.%I add constraint %I foreign key (%I) references public.%I(id) on delete %s',
                       spec.tbl, fk.conname, spec.col, spec.ref, spec.action);
      end loop;
    exception when others then
      raise notice 'Left foreign key on %.% unchanged: %', spec.tbl, spec.col, sqlerrm;
    end;
  end loop;
end $$;

-- ---- Keep expenses.payment_status in step with payments -----------------------------
create or replace function public.av_sync_expense_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  exp_id uuid;
  committed numeric;
  net numeric;
  new_status text;
begin
  for exp_id in
    select distinct x from unnest(array[
      case when tg_op in ('INSERT','UPDATE') then new.expense_id end,
      case when tg_op in ('UPDATE','DELETE') then old.expense_id end
    ]) as x where x is not null
  loop
    select coalesce(actual_amount, estimated_amount, 0) into committed from public.expenses where id = exp_id;
    if not found then continue; end if;
    select coalesce(sum(case when payment_type = 'refund' then -amount else amount end), 0)
      into net from public.payments where expense_id = exp_id;
    new_status := case when net <= 0 then 'unpaid' when committed > 0 and net + 0.005 >= committed then 'paid' else 'partial' end;
    update public.expenses set payment_status = new_status where id = exp_id and payment_status is distinct from new_status;
  end loop;
  return null;
end $$;

drop trigger if exists trg_payments_sync_expense on public.payments;
create trigger trg_payments_sync_expense
  after insert or update or delete on public.payments
  for each row execute function public.av_sync_expense_payment_status();


-- >>>>>>>>>> 20261208000400_rls_policies.sql
-- =====================================================================================
-- AV's Wedding — migration 4 of 5: Row Level Security
-- Uses your existing helper functions: is_wedding_member(), can_edit_wedding().
--  * NEW tables get explicit policies (read: members, write: editors/admins).
--  * EXISTING tables keep the policies you already configured. A default policy set is added
--    only to an existing table that currently has NO policy at all.
-- RLS is never disabled.
-- =====================================================================================

-- New tables ------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['wedding_settings','category_budgets','vendor_documents'] loop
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

-- Existing tables: make sure RLS is ON; add default policies only where none exist ------------
do $$
declare t text;
begin
  foreach t in array array[
    'events','vendors','vendor_deliverables','payments','expenses','tasks',
    'task_checklist_items','task_comments','guests','guest_event_invitations'
  ] loop
    continue when to_regclass('public.' || t) is null;
    execute format('alter table public.%I enable row level security', t);
    -- "permission denied for table X" means the signed-in role has no table privilege at all.
    -- GRANT only lets the request reach RLS; the policies still decide which rows are visible/editable.
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
      execute format('create policy %I on public.%I for select to authenticated using (public.is_wedding_member())', t || '_select', t);
      execute format('create policy %I on public.%I for insert to authenticated with check (public.can_edit_wedding())', t || '_insert', t);
      execute format('create policy %I on public.%I for update to authenticated using (public.can_edit_wedding()) with check (public.can_edit_wedding())', t || '_update', t);
      execute format('create policy %I on public.%I for delete to authenticated using (public.can_edit_wedding())', t || '_delete', t);
      raise notice 'Added default RLS policies to existing table %', t;
    end if;
  end loop;
end $$;

-- Membership / access-request tables and helper functions: grants only (your existing RLS decides access) ----
grant usage on schema public to authenticated;
do $$
begin
  if to_regclass('public.wedding_members') is not null then
    execute 'grant select on public.wedding_members to authenticated';
    -- Writing members is admin-only. Only grant it when RLS is ON, otherwise any user could add themselves.
    if exists (select 1 from pg_class where oid = 'public.wedding_members'::regclass and relrowsecurity) then
      execute 'grant insert, update on public.wedding_members to authenticated';
    else
      raise notice 'wedding_members has RLS OFF: not granting write access. Enable RLS and add admin-only policies first.';
    end if;
  end if;
  if to_regclass('public.access_requests') is not null then
    execute 'grant select, insert, update on public.access_requests to authenticated';
  end if;
  if to_regprocedure('public.is_wedding_member()') is not null then
    execute 'grant execute on function public.is_wedding_member() to authenticated';
  end if;
  if to_regprocedure('public.can_edit_wedding()') is not null then
    execute 'grant execute on function public.can_edit_wedding() to authenticated';
  end if;
  if to_regprocedure('public.is_wedding_admin()') is not null then
    execute 'grant execute on function public.is_wedding_admin() to authenticated';
  end if;
end $$;


-- >>>>>>>>>> 20261208000500_storage.sql
-- =====================================================================================
-- AV's Wedding — migration 5 of 5: private file storage (receipts, contracts)
-- Creates ONE private bucket, "wedding-files". Nothing is public. The app opens files through
-- short-lived signed URLs, and only wedding members can read / editors can write.
-- =====================================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wedding-files', 'wedding-files', false, 10485760,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "wedding_files_select" on storage.objects;
drop policy if exists "wedding_files_insert" on storage.objects;
drop policy if exists "wedding_files_update" on storage.objects;
drop policy if exists "wedding_files_delete" on storage.objects;

create policy "wedding_files_select" on storage.objects for select to authenticated
  using (bucket_id = 'wedding-files' and public.is_wedding_member());
create policy "wedding_files_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'wedding-files' and public.can_edit_wedding());
create policy "wedding_files_update" on storage.objects for update to authenticated
  using (bucket_id = 'wedding-files' and public.can_edit_wedding())
  with check (bucket_id = 'wedding-files' and public.can_edit_wedding());
create policy "wedding_files_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'wedding-files' and public.can_edit_wedding());


-- >>>>>>>>>> 20261208000600_services.sql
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


-- >>>>>>>>>> 20261208000700_tasks_expenses_events.sql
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


-- >>>>>>>>>> 20261208000800_guest_relation.sql
-- =====================================================================================
-- AV's Wedding — migration 8 of 8: optional "relation / side" on guests
-- (e.g. Dad's side, Mom's side, My friend). Free text, optional. Additive; safe to re-run.
-- =====================================================================================
alter table if exists public.guests add column if not exists relation text;


-- >>>>>>>>>> 20261208000900_optional_event_link.sql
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


-- >>>>>>>>>> 20261208001000_guest_invitation_fixes.sql
-- =====================================================================================
-- AV's Wedding — migration 10: guest invitations
--  * fixes: new row for relation "guest_event_invitations" violates check constraint
--    "guest_event_invitations_invitation_status_check"  (an older constraint in your database
--    allowed different words than the app uses; it is replaced by one that matches the app)
--  * adds guests.invite_in_person (the "Invite in person" toggle)
-- Only relaxes / replaces constraints and adds a column. Never deletes data. Safe to re-run.
-- =====================================================================================
alter table if exists public.guests add column if not exists invite_in_person boolean not null default false;

do $$
declare c record;
begin
  if to_regclass('public.guest_event_invitations') is not null then
    -- drop any other CHECK that restricts invitation_status / rsvp_status
    for c in
      select conname from pg_constraint
      where conrelid = 'public.guest_event_invitations'::regclass and contype = 'c'
        and (pg_get_constraintdef(oid) ilike '%invitation_status%' or pg_get_constraintdef(oid) ilike '%rsvp_status%')
        and conname not in ('invitations_status_check', 'invitations_rsvp_check')
    loop
      execute format('alter table public.guest_event_invitations drop constraint %I', c.conname);
      raise notice 'dropped old constraint %', c.conname;
    end loop;
    if not exists (select 1 from pg_constraint where conname = 'invitations_status_check' and conrelid = 'public.guest_event_invitations'::regclass) then
      alter table public.guest_event_invitations add constraint invitations_status_check
        check (invitation_status in ('not_sent','sent')) not valid;
    end if;
    if not exists (select 1 from pg_constraint where conname = 'invitations_rsvp_check' and conrelid = 'public.guest_event_invitations'::regclass) then
      alter table public.guest_event_invitations add constraint invitations_rsvp_check
        check (rsvp_status in ('pending','confirmed','declined','maybe')) not valid;
    end if;
  end if;
  if to_regclass('public.guests') is not null then
    for c in
      select conname from pg_constraint
      where conrelid = 'public.guests'::regclass and contype = 'c'
        and pg_get_constraintdef(oid) ilike '%rsvp_status%' and conname <> 'guests_rsvp_check'
    loop
      execute format('alter table public.guests drop constraint %I', c.conname);
      raise notice 'dropped old constraint %', c.conname;
    end loop;
    if not exists (select 1 from pg_constraint where conname = 'guests_rsvp_check' and conrelid = 'public.guests'::regclass) then
      alter table public.guests add constraint guests_rsvp_check
        check (rsvp_status in ('pending','confirmed','declined','maybe')) not valid;
    end if;
  end if;
end $$;

