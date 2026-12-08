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
