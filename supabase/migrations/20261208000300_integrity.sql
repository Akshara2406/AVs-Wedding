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
