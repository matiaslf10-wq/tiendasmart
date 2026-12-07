export type Material = { id: string; slug: string; name: string; category: string };
export type CommunityProfile = {
  store_id: string; description: string; roles: string[]; province: string; city: string;
  neighborhood: string; latitude: number | null; longitude: number | null;
  delivery_areas: string[]; pickup: boolean; sells_retail: boolean; sells_wholesale: boolean; published: boolean;
};
export type Need = {
  id: string; store_id: string; product_id: string | null; material_id: string;
  specification: string; quantity: number | null; unit: string; frequency: string;
};
export type Offer = {
  id: string; store_id: string; product_id: string; material_id: string;
  presentation: string; minimum_quantity: number | null; unit: string;
  terms: string; wholesale: boolean; published: boolean;
};
export type CommunityProduct = {
  id: string; store_id: string; name: string; slug: string; price: number;
  image_url: string | null; is_active: boolean; track_stock: boolean; stock_quantity: number; allow_backorder: boolean;
};
export type Supplier = CommunityProfile & { name: string; slug: string; whatsapp_number: string | null };
export type Listing = Offer & { supplier: Supplier; product: CommunityProduct; material: Material; demo?: boolean };

export function normalizePlace(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}
export function approximateCoordinate(value: number) { return Math.round(value * 100) / 100; }
export function distanceKm(a: Pick<CommunityProfile, 'latitude' | 'longitude'>, b: Pick<CommunityProfile, 'latitude' | 'longitude'>): number | null {
  if (a.latitude === null || a.longitude === null || b.latitude === null || b.longitude === null) return null;
  const rad = (n: number) => n * Math.PI / 180;
  const dlat = rad(Number(b.latitude) - Number(a.latitude));
  const dlon = rad(Number(b.longitude) - Number(a.longitude));
  const h = Math.sin(dlat/2)**2 + Math.cos(rad(Number(a.latitude))) * Math.cos(rad(Number(b.latitude))) * Math.sin(dlon/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function matchesNeed(listing: Listing, needs: Need[]) {
  // Generic 'other' is never a suggested match: its specifications may differ.
  return listing.material.slug !== 'otro' && needs.some(n => n.material_id === listing.material_id);
}
export function deliversTo(listing: Listing, profile: CommunityProfile | null) {
  if (!profile) return false;
  const targets = [profile.city, profile.neighborhood].filter(Boolean).map(normalizePlace);
  return listing.supplier.delivery_areas.some(area => targets.includes(normalizePlace(area)));
}
export function available(product: CommunityProduct) {
  return product.is_active && (!product.track_stock || Number(product.stock_quantity) > 0 || product.allow_backorder);
}
export function rankListings(listings: Listing[], profile: CommunityProfile | null, needs: Need[]) {
  return [...listings].sort((a, b) => {
    const match = Number(matchesNeed(b, needs)) - Number(matchesNeed(a, needs));
    if (match) return match;
    const delivery = Number(deliversTo(b, profile)) - Number(deliversTo(a, profile));
    if (delivery) return delivery;
    const da = profile ? distanceKm(profile, a.supplier) : null;
    const db = profile ? distanceKm(profile, b.supplier) : null;
    return (da ?? Infinity) - (db ?? Infinity) || a.supplier.name.localeCompare(b.supplier.name, 'es');
  });
}
export function contactUrl(phone: string | null, product: string, buyer: string) {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Hola, soy de ${buyer}. Vi tu oferta de ${product} en Comunidad TiendaSmart. Quisiera consultar disponibilidad, condiciones y entrega.`)}`;
}
