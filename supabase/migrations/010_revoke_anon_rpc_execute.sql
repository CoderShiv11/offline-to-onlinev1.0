-- 010_revoke_anon_rpc_execute.sql
-- Explicitly revokes anonymous (anon) execution privileges from admin-only RPCs
-- while preserving execution for authenticated users.
-- Verified signatures from 005_multi_tenant_platform.sql & 006_security_hardening.sql:
--   public.assign_shop_admin(p_profile_id uuid, p_email text)
--   public.claim_shop_admin_access()

revoke execute on function public.assign_shop_admin(uuid, text) from anon;
revoke execute on function public.claim_shop_admin_access() from anon;

grant execute on function public.assign_shop_admin(uuid, text) to authenticated;
grant execute on function public.claim_shop_admin_access() to authenticated;

notify pgrst, 'reload schema';
