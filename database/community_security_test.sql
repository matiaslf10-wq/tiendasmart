begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
  pa uuid:=gen_random_uuid(); pb uuid:=gen_random_uuid(); pc uuid:=gen_random_uuid(); ua uuid; ub uuid; m uuid;
begin
  select id into ua from auth.users order by created_at limit 1;
  select id into ub from auth.users where id<>ua order by created_at limit 1;
  if ua is null or ub is null then raise exception 'Two existing accounts needed for isolation test'; end if;
  select id into m from public.community_materials where slug='harina-0000';
  perform set_config('community.qa.a',a::text,true); perform set_config('community.qa.b',b::text,true);
  perform set_config('community.qa.c',c::text,true); perform set_config('community.qa.pa',pa::text,true);
  perform set_config('community.qa.pb',pb::text,true); perform set_config('community.qa.m',m::text,true);
  perform set_config('community.qa.ua',ua::text,true);
  insert into public.stores(id,name,slug,plan) values (a,'QA Pastelería','qa-community-'||a,'pro'),(b,'QA Harina','qa-community-'||b,'pro'),(c,'QA Huevos privado','qa-community-'||c,'pro');
  insert into public.store_users(store_id,user_id,role) values(a,ua,'owner'),(b,ub,'owner'),(c,ub,'owner');
  insert into public.products(id,store_id,name,slug,price) values(pa,a,'QA Torta','qa-torta',100),(pb,b,'QA Harina','qa-harina',50),(pc,c,'QA Huevos','qa-huevos',20);
  insert into public.community_profiles(store_id,roles,province,city,published,latitude,longitude) values
    (a,array['manufacturer'],'Buenos Aires','San Martín',false,-34.58,-58.54),
    (b,array['supplier'],'Buenos Aires','San Martín',true,-34.60,-58.56),
    (c,array['supplier'],'Buenos Aires','San Martín',false,null,null);
  insert into public.community_needs(store_id,product_id,material_id,specification,quantity,unit) values
    (a,pa,m,'Receta privada A',2,'kg'),(b,pb,m,'Receta privada B',999,'kg');
  insert into public.community_offers(store_id,product_id,material_id,presentation,published) values
    (b,pb,m,'Bolsa de 25 kg',true),(c,pc,m,'Oferta de perfil oculto',true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ua,'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('community.qa.a')::uuid; b uuid:=current_setting('community.qa.b')::uuid;
  c uuid:=current_setting('community.qa.c')::uuid; m uuid:=current_setting('community.qa.m')::uuid;
begin
  if (select count(*) from public.community_profiles where store_id in(a,b,c))<>2 then raise exception 'Profile visibility failure'; end if;
  if (select count(*) from public.community_needs where store_id in(a,b))<>1 then raise exception 'Private needs leaked'; end if;
  if (select count(*) from public.community_offers where store_id in(b,c))<>1 then raise exception 'Unpublished supplier leaked'; end if;
  begin
    insert into public.community_needs(store_id,material_id) values(b,m);
    raise exception 'Cross-tenant insertion accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.community_needs(store_id,product_id,material_id) values(a,current_setting('community.qa.pb')::uuid,m);
    raise exception 'Cross-tenant product association accepted';
  exception when foreign_key_violation then null; end;
  begin
    update public.community_needs set store_id=b where store_id=a;
    raise exception 'Tenant reassignment accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.community_materials(slug,name,category) values('qa-injection','Altered catalog','QA');
    raise exception 'Client can alter shared catalog';
  exception when insufficient_privilege then null; end;
  begin
    update public.community_profiles set latitude=-34.123456 where store_id=a;
    raise exception 'Precise location accepted';
  exception when check_violation then null; end;
  insert into public.community_saved_suppliers(store_id,supplier_id) values(a,b);
  update public.community_needs set specification='Editada' where store_id=a;
  if not exists(select 1 from public.community_needs where store_id=a and specification='Editada') then raise exception 'Owner edit failed'; end if;
end $$;
reset role;
update public.community_profiles set published=false where store_id=current_setting('community.qa.b')::uuid;
set local role authenticated;
do $$ begin
  if exists(select 1 from public.community_offers where store_id=current_setting('community.qa.b')::uuid) then raise exception 'Unpublishing did not hide offers'; end if;
end $$;
reset role;
update public.community_profiles set published=true where store_id=current_setting('community.qa.b')::uuid;
update public.products set is_active=false where id=current_setting('community.qa.pb')::uuid;
set local role authenticated;
do $$ begin
  if exists(select 1 from public.community_offers where store_id=current_setting('community.qa.b')::uuid) then raise exception 'Inactive product leaked'; end if;
end $$;
reset role;
update public.store_users set role='staff' where store_id=current_setting('community.qa.a')::uuid;
set local role authenticated;
do $$ begin
  if exists(select 1 from public.community_needs where store_id=current_setting('community.qa.a')::uuid) then raise exception 'Staff can read private needs'; end if;
  begin
    update public.community_profiles set published=true where store_id=current_setting('community.qa.a')::uuid;
    if found then raise exception 'Staff can publish profile'; end if;
  end;
end $$;
reset role;
set local role anon;
do $$ begin
  if has_table_privilege('anon','public.community_needs','SELECT') or has_table_privilege('anon','public.community_profiles','SELECT')
    or has_table_privilege('anon','public.community_offers','SELECT') then raise exception 'Anonymous community access'; end if;
end $$;
reset role;
select 'PASS: private needs, tenant/product isolation, curated catalog, rounded location, publication, inactive products, staff and anonymous protection; fixtures rolled back' as result;
rollback;
