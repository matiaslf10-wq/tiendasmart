-- Additive migration: no storefront, stock or existing membership changes.
create unique index if not exists community_products_store_key on public.products(id, store_id);

create table public.community_profiles (
  store_id uuid primary key references public.stores(id) on delete cascade,
  description text not null default '' check (length(description) <= 2000),
  roles text[] not null default '{}' check (roles <@ array['manufacturer','reseller','supplier']::text[]),
  province text not null default '' check (length(province) <= 100),
  city text not null default '' check (length(city) <= 100),
  neighborhood text not null default '' check (length(neighborhood) <= 100),
  latitude numeric,
  longitude numeric,
  delivery_areas text[] not null default '{}',
  pickup boolean not null default false,
  sells_retail boolean not null default true,
  sells_wholesale boolean not null default false,
  published boolean not null default false,
  updated_at timestamptz not null default now(),
  check (cardinality(delivery_areas) <= 30),
  check ((latitude is null and longitude is null) or
    (latitude is not null and longitude is not null and latitude between -90 and 90
      and longitude between -180 and 180 and latitude=round(latitude,2) and longitude=round(longitude,2))),
  check (not published or (length(trim(city)) > 0 and length(trim(province)) > 0 and cardinality(roles)>0))
);

create table public.community_materials (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null
);

create table public.community_needs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid,
  material_id uuid not null references public.community_materials(id),
  specification text not null default '' check (length(specification) <= 1000),
  quantity numeric check (quantity > 0 and quantity <= 1000000000),
  unit text not null default '' check (length(unit) <= 60),
  frequency text not null default 'occasional' check (frequency in ('weekly','monthly','occasional')),
  created_at timestamptz not null default now(),
  foreign key (product_id,store_id) references public.products(id,store_id) on delete cascade
);
create index community_needs_store_material_idx on public.community_needs(store_id,material_id);
create index community_needs_material_idx on public.community_needs(material_id);
create index community_needs_product_idx on public.community_needs(product_id,store_id);

create table public.community_offers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null,
  material_id uuid not null references public.community_materials(id),
  presentation text not null check (length(trim(presentation)) between 1 and 200),
  minimum_quantity numeric check (minimum_quantity > 0 and minimum_quantity <= 1000000000),
  unit text not null default '' check (length(unit) <= 60),
  terms text not null default '' check (length(terms) <= 1000),
  wholesale boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id,material_id),
  foreign key (product_id,store_id) references public.products(id,store_id) on delete cascade
);
create index community_offers_store_idx on public.community_offers(store_id);
create index community_offers_material_idx on public.community_offers(material_id) where published;

create table public.community_saved_suppliers (
  store_id uuid not null references public.stores(id) on delete cascade,
  supplier_id uuid not null references public.community_profiles(store_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(store_id,supplier_id),
  check (store_id <> supplier_id)
);
create index community_saved_supplier_idx on public.community_saved_suppliers(supplier_id);

-- Invoker helpers: existing membership RLS applies; no privileged access.
create function public.community_can_manage(target_store uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select 1 from public.store_users su join public.stores s on s.id=su.store_id
    where su.store_id=target_store and su.user_id=(select auth.uid()) and su.role in ('owner','admin') and s.is_active);
$$;
create function public.community_is_member() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select 1 from public.store_users su join public.stores s on s.id=su.store_id
    where su.user_id=(select auth.uid()) and su.role in ('owner','admin') and s.is_active);
$$;
revoke all on function public.community_can_manage(uuid), public.community_is_member() from public, anon;
grant execute on function public.community_can_manage(uuid), public.community_is_member() to authenticated;

alter table public.community_profiles enable row level security;
alter table public.community_materials enable row level security;
alter table public.community_needs enable row level security;
alter table public.community_offers enable row level security;
alter table public.community_saved_suppliers enable row level security;
revoke all on public.community_profiles,public.community_materials,public.community_needs,public.community_offers,public.community_saved_suppliers from anon;
grant select,insert,update,delete on public.community_profiles,public.community_needs,public.community_offers,public.community_saved_suppliers to authenticated;
grant select on public.community_materials to authenticated;

create policy community_profile_read on public.community_profiles for select to authenticated using (
  public.community_can_manage(store_id) or (published and (select public.community_is_member())
    and exists(select 1 from public.stores s where s.id=store_id and s.is_active))
);
create policy community_profile_write on public.community_profiles for all to authenticated
  using (public.community_can_manage(store_id)) with check (public.community_can_manage(store_id));
create policy community_materials_read on public.community_materials for select to authenticated
  using ((select public.community_is_member()));
-- Needs, recipe associations and quantities are always private in v1.
create policy community_needs_owner on public.community_needs for all to authenticated
  using (public.community_can_manage(store_id)) with check (public.community_can_manage(store_id));
create policy community_offers_read on public.community_offers for select to authenticated using (
  public.community_can_manage(store_id) or (published and (select public.community_is_member())
    and exists(select 1 from public.community_profiles cp where cp.store_id=community_offers.store_id and cp.published)
    and exists(select 1 from public.products p join public.stores s on s.id=p.store_id
      where p.id=product_id and p.store_id=community_offers.store_id and p.is_active and s.is_active))
);
create policy community_offers_write on public.community_offers for all to authenticated
  using (public.community_can_manage(store_id)) with check (public.community_can_manage(store_id));
create policy community_saved_owner on public.community_saved_suppliers for all to authenticated
  using (public.community_can_manage(store_id)) with check (public.community_can_manage(store_id)
    and exists(select 1 from public.community_profiles cp where cp.store_id=supplier_id and cp.published));

insert into public.community_materials(slug,name,category) values
 ('harina-0000','Harina de trigo 0000','Alimentos'),('harina-000','Harina de trigo 000','Alimentos'),
 ('huevos','Huevos','Alimentos'),('azucar','Azúcar','Alimentos'),('manteca','Manteca','Alimentos'),
 ('leche','Leche','Alimentos'),('chocolate','Chocolate','Alimentos'),('crema','Crema de leche','Alimentos'),
 ('aceite','Aceite','Alimentos'),('frutas','Frutas','Alimentos'),('cajas-tortas','Cajas para tortas','Envases'),
 ('envases','Envases y frascos','Envases'),('bolsas','Bolsas','Envases'),('etiquetas','Etiquetas','Envases'),
 ('madera','Madera','Fabricación'),('tela','Tela','Fabricación'),('hilo','Hilo','Fabricación'),
 ('ceramica','Arcilla para cerámica','Fabricación'),('cera-soja','Cera de soja','Fabricación'),
 ('esencias','Esencias aromáticas','Fabricación'),('limpieza','Insumos de limpieza','Generales'),
 ('otro','Otro insumo (detallar)','Generales');
