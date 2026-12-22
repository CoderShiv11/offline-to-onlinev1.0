-- 009_media_cleanup_queue.sql
-- Pending-deletion queue for failed or deferred Supabase Storage deletions
-- so orphaned files can be safely retried without losing DB consistency.

create table if not exists public.pending_media_deletions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  bucket_id text not null default 'shop-media',
  storage_path text not null,
  reason text not null default 'storage_delete_failed',
  attempts integer not null default 1,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  last_attempted_at timestamptz not null default now(),
  constraint pending_media_bucket_valid check (bucket_id = 'shop-media'),
  constraint pending_media_path_nonempty check (char_length(trim(storage_path)) > 0)
);

alter table public.pending_media_deletions enable row level security;

create unique index if not exists idx_pending_media_bucket_path
  on public.pending_media_deletions (bucket_id, storage_path);

create index if not exists idx_pending_media_profile_id
  on public.pending_media_deletions (profile_id);

drop policy if exists "Platform owner can manage pending media deletions"
  on public.pending_media_deletions;
create policy "Platform owner can manage pending media deletions"
  on public.pending_media_deletions
  for all
  to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

notify pgrst, 'reload schema';
