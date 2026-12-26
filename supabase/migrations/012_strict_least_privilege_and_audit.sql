-- 012_strict_least_privilege_and_audit.sql
-- Enforces strict least-privilege separation between the public Storefront (anon)
-- and the Admin Frontend (authenticated admins + server-side service role),
-- and creates an immutable append-only admin_audit_logs table for accountability & config rollbacks.

-- 1. Explicitly revoke all write/truncate privileges from anon on all application tables.
-- Storefront only needs SELECT on published profiles/links/appearance (enforced by RLS)
-- and EXECUTE on public.record_link_click(uuid).
revoke insert, update, delete, truncate on table public.profiles from anon;
revoke insert, update, delete, truncate on table public.links from anon;
revoke insert, update, delete, truncate on table public.appearance from anon;
revoke all on table public.click_events from anon;
revoke all on table public.admin_users from anon;
revoke all on table public.shop_admins from anon;
revoke all on table public.pending_media_deletions from anon;

grant select on table public.profiles to anon;
grant select on table public.links to anon;
grant select on table public.appearance to anon;

-- 2. Immutable append-only Admin Audit Log table
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  actor_email text not null default '',
  actor_role text not null default '',
  action text not null,
  resource_type text not null,
  resource_id text,
  profile_id uuid,
  ip_address text not null default '',
  user_agent text not null default '',
  before_state jsonb,
  after_state jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created_at
  on public.admin_audit_logs (created_at desc);

create index if not exists idx_admin_audit_logs_profile_id
  on public.admin_audit_logs (profile_id, created_at desc);

create index if not exists idx_admin_audit_logs_actor_user_id
  on public.admin_audit_logs (actor_user_id, created_at desc);

alter table public.admin_audit_logs enable row level security;

revoke all on table public.admin_audit_logs from public;
revoke all on table public.admin_audit_logs from anon;
grant select, insert on table public.admin_audit_logs to authenticated;

drop policy if exists "Platform owner can read audit logs" on public.admin_audit_logs;
create policy "Platform owner can read audit logs"
  on public.admin_audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = auth.uid()
        and au.role = 'platform_owner'
    )
  );

drop policy if exists "Authenticated admins can append audit logs" on public.admin_audit_logs;
create policy "Authenticated admins can append audit logs"
  on public.admin_audit_logs
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = auth.uid()
        and au.role in ('platform_owner', 'shop_admin')
    )
    and (actor_user_id is null or actor_user_id = auth.uid())
  );

-- No UPDATE or DELETE policies are created on admin_audit_logs so logs remain immutable.

notify pgrst, 'reload schema';
