'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserStore } from '@/lib/stores';
import { approximateCoordinate } from '@/lib/community';

export type CommunityResult = { success?: string; error?: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function value(data: FormData, key: string, max = 200) {
  const result = String(data.get(key) ?? '').trim();
  if (result.length > max) throw new Error(`El campo ${key} es demasiado largo.`);
  return result;
}
function id(data: FormData, key: string, optional = false) {
  const result = value(data, key, 36);
  if (optional && !result) return null;
  if (!uuid.test(result)) throw new Error('Seleccioná una opción válida.');
  return result;
}
function number(data: FormData, key: string, positive = false) {
  const raw = value(data, key, 30);
  if (!raw) return null;
  const result = Number(raw.replace(',', '.'));
  if (!Number.isFinite(result) || (positive && (result <= 0 || result > 1000000000))) throw new Error('Revisá las cantidades ingresadas.');
  return result;
}
async function authorized() {
  const membership = await getCurrentUserStore();
  if (!membership?.stores?.is_active || !['owner', 'admin'].includes(membership.role)) throw new Error('No tenés permisos para gestionar Comunidad.');
  return { store: membership.stores, db: await createClient() };
}
async function mutate(run: () => Promise<void>, message: string): Promise<CommunityResult> {
  try {
    await run();
    revalidatePath('/admin/comunidad');
    return { success: message };
  } catch (error) {
    unstable_rethrow(error);
    return { error: error instanceof Error ? error.message : 'No se pudo guardar. Intentá de nuevo.' };
  }
}
function check(error: { message: string } | null) {
  if (error) throw new Error('No se pudo guardar el cambio. Revisá los datos e intentá de nuevo.');
}

export async function saveCommunityProfile(_state: CommunityResult, data: FormData): Promise<CommunityResult> {
  return mutate(async () => {
    const { store, db } = await authorized();
    const roles = data.getAll('roles').map(String);
    if (roles.some(r => !['manufacturer', 'reseller', 'supplier'].includes(r))) throw new Error('Seleccioná roles válidos.');
    const province = value(data, 'province', 100), city = value(data, 'city', 100);
    const published = data.get('published') === 'on';
    if (published && (!province || !city || !roles.length)) throw new Error('Para publicar, completá provincia, localidad y al menos un rol.');
    const lat = number(data, 'latitude'), lon = number(data, 'longitude');
    if ((lat === null) !== (lon === null) || (lat !== null && Math.abs(lat) > 90) || (lon !== null && Math.abs(lon) > 180)) throw new Error('Completá ambas coordenadas o dejá las dos vacías.');
    const delivery = [...new Set(value(data, 'delivery_areas', 1500).split(',').map(s => s.trim()).filter(Boolean))];
    if (delivery.length > 30 || delivery.some(s => s.length > 100)) throw new Error('Ingresá hasta 30 zonas de entrega, separadas por comas.');
    const { error } = await db.from('community_profiles').upsert({ store_id: store.id,
      description: value(data, 'description', 2000), roles, province, city,
      neighborhood: value(data, 'neighborhood', 100), latitude: lat === null ? null : approximateCoordinate(lat),
      longitude: lon === null ? null : approximateCoordinate(lon), delivery_areas: delivery,
      pickup: data.get('pickup') === 'on', sells_retail: data.get('sells_retail') === 'on',
      sells_wholesale: data.get('sells_wholesale') === 'on', published, updated_at: new Date().toISOString(),
    }, { onConflict: 'store_id' });
    check(error);
  }, 'Perfil comercial guardado.');
}
async function ownedProduct(db: Awaited<ReturnType<typeof createClient>>, productId: string | null, storeId: string) {
  if (!productId) return;
  const { data, error } = await db.from('products').select('id').eq('id', productId).eq('store_id', storeId).maybeSingle();
  if (error || !data) throw new Error('El producto no pertenece a tu tienda.');
}
export async function saveCommunityNeed(_state: CommunityResult, data: FormData): Promise<CommunityResult> {
  return mutate(async () => {
    const { store, db } = await authorized();
    const productId = id(data, 'product_id', true);
    await ownedProduct(db, productId, store.id);
    const frequency = value(data, 'frequency');
    if (!['weekly', 'monthly', 'occasional'].includes(frequency)) throw new Error('Seleccioná una frecuencia válida.');
    const quantity = number(data, 'quantity', true), unit = value(data, 'unit', 60);
    if (quantity !== null && !unit) throw new Error('Indicá la unidad de la cantidad.');
    const record = { store_id: store.id,
      product_id: productId, material_id: id(data, 'material_id'), specification: value(data, 'specification', 1000),
      quantity, unit, frequency };
    const needId = id(data, 'id', true);
    const { data: rows, error } = needId
      ? await db.from('community_needs').update(record).eq('id', needId).eq('store_id', store.id).select('id')
      : await db.from('community_needs').insert(record).select('id');
    check(error);
    if (!rows?.length) throw new Error('La necesidad ya no está disponible.');
  }, 'Necesidad guardada de forma privada.');
}
export async function saveCommunityOffer(_state: CommunityResult, data: FormData): Promise<CommunityResult> {
  return mutate(async () => {
    const { store, db } = await authorized();
    const productId = id(data, 'product_id');
    await ownedProduct(db, productId, store.id);
    const presentation = value(data, 'presentation');
    if (!presentation) throw new Error('Indicá la presentación del insumo.');
    const minimum = number(data, 'minimum_quantity', true), unit = value(data, 'unit', 60);
    if (minimum !== null && !unit) throw new Error('Indicá la unidad de la compra mínima.');
    const { error } = await db.from('community_offers').upsert({ store_id: store.id,
      product_id: productId, material_id: id(data, 'material_id'), presentation,
      minimum_quantity: minimum, unit, terms: value(data, 'terms', 1000),
      wholesale: data.get('wholesale') === 'on', published: data.get('published') === 'on',
    }, { onConflict: 'product_id,material_id' });
    check(error);
  }, 'Oferta guardada. Se muestra si el perfil está publicado y el producto está activo.');
}
export async function deleteCommunityEntry(_state: CommunityResult, data: FormData): Promise<CommunityResult> {
  return mutate(async () => {
    const { store, db } = await authorized();
    const kind = value(data, 'kind');
    if (!['need', 'offer'].includes(kind)) throw new Error('Acción inválida.');
    const { data: rows, error } = await db.from(kind === 'need' ? 'community_needs' : 'community_offers')
      .delete().eq('id', id(data, 'id')!).eq('store_id', store.id).select('id');
    check(error);
    if (!rows?.length) throw new Error('El registro ya no está disponible.');
  }, 'Registro eliminado.');
}
export async function saveSupplier(_state: CommunityResult, data: FormData): Promise<CommunityResult> {
  return mutate(async () => {
    const { store, db } = await authorized();
    const supplier = id(data, 'supplier_id');
    if (supplier === store.id) throw new Error('No podés guardar tu propia tienda.');
    if (data.get('remove') === 'true') {
      const { error } = await db.from('community_saved_suppliers').delete().eq('store_id', store.id).eq('supplier_id', supplier!);
      check(error);
    } else {
      const { error } = await db.from('community_saved_suppliers').upsert({ store_id: store.id, supplier_id: supplier }, { onConflict: 'store_id,supplier_id' });
      check(error);
    }
  }, 'Lista de proveedores actualizada.');
}
