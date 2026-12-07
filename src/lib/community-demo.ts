import type { CommunityProfile, Listing, Material, Need, Supplier } from './community';

export function communityExample(materials: Material[]) {
  const base: CommunityProfile = { store_id: 'demo-pasteleria', description: 'Ejemplo ficticio', roles: ['manufacturer'],
    province: 'Buenos Aires', city: 'San Martín', neighborhood: 'Centro', latitude: -34.58, longitude: -58.54,
    delivery_areas: [], pickup: true, sells_retail: true, sells_wholesale: false, published: false };
  const flour = materials.find(m => m.slug === 'harina-0000');
  const eggs = materials.find(m => m.slug === 'huevos');
  const needs: Need[] = [flour, eggs].filter((m): m is Material => !!m).map(m => ({ id: `demo-need-${m.id}`,
    store_id: base.store_id, product_id: null, material_id: m.id, specification: '', quantity: null, unit: '', frequency: 'weekly' }));
  const listings: Listing[] = [];
  for (const [i, material] of [flour, eggs].entries()) {
    if (!material) continue;
    const supplier: Supplier = { ...base, store_id: `demo-proveedor-${i}`, roles: ['supplier'], published: true,
      name: i === 0 ? 'Distribuidora del Sur · Ejemplo' : 'Huevos del Barrio · Ejemplo', slug: '', whatsapp_number: null,
      latitude: i === 0 ? -34.61 : -34.57, longitude: i === 0 ? -58.56 : -58.55,
      delivery_areas: ['San Martín'], sells_wholesale: true };
    listings.push({ id: `demo-offer-${i}`, store_id: supplier.store_id, product_id: `demo-product-${i}`,
      material_id: material.id, material, supplier, demo: true, published: true, wholesale: true,
      presentation: i === 0 ? 'Bolsa de harina 0000 de 25 kg' : 'Maple de 30 huevos',
      minimum_quantity: i === 0 ? 1 : 5, unit: i === 0 ? 'bolsas' : 'maples', terms: 'Oferta ficticia para probar la búsqueda.',
      product: { id: `demo-product-${i}`, store_id: supplier.store_id, name: material.name, slug: '', price: i === 0 ? 18500 : 6500,
        image_url: null, is_active: true, track_stock: false, stock_quantity: 0, allow_backorder: false } });
  }
  return { profile: base, needs, listings };
}
