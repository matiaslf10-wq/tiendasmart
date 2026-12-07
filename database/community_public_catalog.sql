-- Merchants need the same public storefront reads as signed-out visitors.
-- Keep private analytics keys outside cross-store reads.
revoke select on public.stores from authenticated;
revoke select(analytics_api_key) on public.stores from authenticated;
grant select(id,name,slug,plan,is_active,created_at,subdomain,custom_domain,whatsapp_number,
  logo_url,cover_url,google_analytics_id,google_analytics_property_id) on public.stores to authenticated;
create policy community_public_stores on public.stores for select to authenticated using (is_active);
create policy community_public_products on public.products for select to authenticated using (
  is_active and exists(select 1 from public.stores s where s.id=products.store_id and s.is_active)
);
