-- 008_universal_shop_redesign.sql
-- Non-destructive migration adding storefront_config JSONB to public.appearance
-- for multi-banner hero, category-specific image galleries, Why Choose Us highlights,
-- promotional CTA banner, and optional brand color overrides.

alter table public.appearance
  add column if not exists storefront_config jsonb default null;

notify pgrst, 'reload schema';
