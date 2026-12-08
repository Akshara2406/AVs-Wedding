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
