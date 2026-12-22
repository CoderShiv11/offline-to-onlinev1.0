-- 011_platform_owner_only_storage.sql
-- Restricts all Supabase Storage mutations (INSERT, UPDATE, DELETE) on shop-media
-- strictly to authenticated platform_owner accounts.
-- Shop admins and anonymous users cannot upload, replace, or delete files.
-- Public image URLs remain readable because shop-media is a public bucket.

drop policy if exists "Admin can upload shop media" on storage.objects;
create policy "Admin can upload shop media"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'shop-media'
    and public.is_platform_owner()
  );

drop policy if exists "Admin can update shop media" on storage.objects;
create policy "Admin can update shop media"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'shop-media'
    and public.is_platform_owner()
  )
  with check (
    bucket_id = 'shop-media'
    and public.is_platform_owner()
  );

drop policy if exists "Admin can delete shop media" on storage.objects;
create policy "Admin can delete shop media"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'shop-media'
    and public.is_platform_owner()
  );

notify pgrst, 'reload schema';
