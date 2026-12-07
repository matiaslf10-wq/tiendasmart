import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { CommunityProduct, CommunityProfile, Listing, Material, Need, Offer, Supplier } from './community';

export async function loadCommunity(storeId: string, withRadar = false) {
  const db = await createClient();
  const [profiles, materials, needs, products, offers, saved, radarProfiles] = await Promise.all([
    db.from('community_profiles').select('*').eq('store_id', storeId).maybeSingle(),
    db.from('community_materials').select('id,slug,name,category').order('category').order('name'),
    db.from('community_needs').select('*').eq('store_id', storeId).order('created_at', { ascending: false }),
    db.from('products').select('id,store_id,name,slug,price,image_url,is_active,track_stock,stock_quantity,allow_backorder').eq('store_id', storeId).order('name'),
    db.from('community_offers').select('*', { count: 'exact' }).order('created_at', { ascending: false }).limit(500),
    db.from('community_saved_suppliers').select('supplier_id').eq('store_id', storeId),
    withRadar ? db.from('community_profiles').select('*', { count: 'exact' }).eq('published', true).neq('store_id', storeId).order('store_id').limit(200) : Promise.resolve({data: [], error: null, count: 0}),
  ]);
  if ([profiles, materials, needs, products, offers, saved, radarProfiles].some(result => result.error)) throw new Error('No se pudo cargar Comunidad. Intentá actualizar la página.');
  const allOffers = (offers.data ?? []) as Offer[];
  // Read the owner's offers separately so the directory limit never hides their editor.
  const remoteStoreIds = [...new Set(allOffers.filter(o => o.store_id !== storeId && o.published).map(o => o.store_id))];
  const [own, remoteProfiles] = await Promise.all([
    db.from('community_offers').select('*').eq('store_id', storeId).order('created_at', { ascending: false }),
    remoteStoreIds.length ? db.from('community_profiles').select('*').in('store_id', remoteStoreIds).eq('published', true) : Promise.resolve({ data: [], error: null }),
  ]);
  if (own.error) throw new Error('No se pudieron cargar tus ofertas.');
  if (remoteProfiles.error) throw new Error('No se pudieron cargar los perfiles.');
  const suppliers = (remoteProfiles.data ?? []) as CommunityProfile[];
  const radarCandidates = (radarProfiles.data ?? []) as CommunityProfile[];
  const supplierIds = [...new Set([...suppliers, ...radarCandidates].map(p => p.store_id))];
  const remote = allOffers.filter(o => o.store_id !== storeId && o.published && supplierIds.includes(o.store_id));
  const [stores, remoteProducts] = supplierIds.length ? await Promise.all([
    db.from('stores').select('id,name,slug,whatsapp_number').in('id', supplierIds).eq('is_active', true),
    remote.length ? db.from('products').select('id,store_id,name,slug,price,image_url,is_active,track_stock,stock_quantity,allow_backorder').in('id', remote.map(o => o.product_id)).eq('is_active', true) : Promise.resolve({ data: [], error: null }),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  if (stores.error || remoteProducts.error) throw new Error('No se pudieron cargar los proveedores.');
  const storeMap = new Map((stores.data ?? []).map(s => [s.id, s]));
  const productMap = new Map(((remoteProducts.data ?? []) as CommunityProduct[]).map(p => [p.id, p]));
  const materialMap = new Map(((materials.data ?? []) as Material[]).map(m => [m.id, m]));
  const profileMap = new Map(suppliers.map(p => [p.store_id, p]));
  const listings: Listing[] = [];
  for (const offer of remote) {
    const store = storeMap.get(offer.store_id), profile = profileMap.get(offer.store_id);
    const product = productMap.get(offer.product_id), material = materialMap.get(offer.material_id);
    if (store && profile && product && material) listings.push({ ...offer, product, material, supplier: { ...profile, name: store.name, slug: store.slug, whatsapp_number: store.whatsapp_number } as Supplier });
  }
  const radarBusinesses = radarCandidates.flatMap(p => {
    const business = storeMap.get(p.store_id);
    return business ? [{ ...p, name: business.name, slug: business.slug, whatsapp_number: business.whatsapp_number } as Supplier] : [];
  });
  return { radarBusinesses, radarLimited: (radarProfiles.count ?? 0) > 200, profile: profiles.data as CommunityProfile | null, materials: (materials.data ?? []) as Material[],
    needs: (needs.data ?? []) as Need[], products: (products.data ?? []) as CommunityProduct[], ownOffers: (own.data ?? []) as Offer[],
    savedIds: (saved.data ?? []).map(s => s.supplier_id as string), listings, limited: (offers.count ?? 0) > 500 };
}
