-- Supabase default privileges may grant table writes: keep catalog curated.
revoke all on public.community_profiles, public.community_materials, public.community_needs,
  public.community_offers, public.community_saved_suppliers from public, anon;
revoke all on public.community_materials from authenticated;
grant select on public.community_materials to authenticated;
