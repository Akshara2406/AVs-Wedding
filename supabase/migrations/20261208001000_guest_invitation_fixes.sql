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
