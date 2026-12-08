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
