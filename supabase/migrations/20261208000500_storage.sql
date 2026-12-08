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
