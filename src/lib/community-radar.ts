import { available, distanceKm, normalizePlace } from './community';
import type { CommunityProfile, Listing, Material, Need, Offer, Supplier } from './community';

export type RadarSignal = { material: Material; direction: 'need' | 'offer'; origin: 'description' | 'suggestion' | 'manual'; evidence: string };
export type RadarOpportunity = { key: string; kind: 'supplier' | 'customer'; business: Supplier; signal: RadarSignal; reason: string; distance: number | null; delivery: boolean; listing?: Listing };
const aliases: Record<string, string> = {
  'harina-0000': 'harina(?: de trigo)?(?: tipo)? 0000', 'harina-000': 'harina(?: de trigo)?(?: tipo)? 000',
  huevos: 'huevos?|maples?', azucar: 'azucar', manteca: 'manteca', leche: 'leche', chocolate: 'chocolate', crema: 'crema', aceite: 'aceite', frutas: 'frutas?',
  'cajas-tortas': 'cajas? (?:para |de )?tortas?', envases: 'envases?', bolsas: 'bolsas', etiquetas: 'etiquetas?', madera: 'madera', tela: 'telas?', hilo: 'hilos?', ceramica: 'ceramica', 'cera-soja': 'cera (?:de )?soja', esencias: 'esencias?', limpieza: 'productos? de limpieza',
};
const needVerb = /\b(necesito|necesitamos|busco|buscamos|compro|compramos|utilizo|utilizamos|uso|usamos|requiere|requerimos)\b/;
const offerVerb = /\b(vendo|vendemos|ofrezco|ofrecemos|distribuyo|distribuimos|comercializo|comercializamos|proveemos|suministramos)\b/;
const negative = /\b(no|sin|excepto|evito|evitamos|dejamos de|deje de)\b/;
function hasMaterial(text: string, slug: string) {
  return !!aliases[slug] && new RegExp(`\\b(?:${aliases[slug]})\\b`).test(text);
}
function clauses(text: string) {
  return text.slice(0, 2000).split(/[.;!\n]|\bpero\b/i).map(s => s.trim()).filter(Boolean);
}
/** Local conservative rules. No model calls, no disclosure and no writes. */
export function analyzeBusiness(description: string, materials: Material[], roles: string[] = []): RadarSignal[] {
  const signals: RadarSignal[] = [];
  const parts = clauses(description);
  for (const evidence of parts) {
    const text = normalizePlace(evidence);
    // Ambiguous negative clauses are deliberately skipped instead of asserting an offer.
    if (negative.test(text)) continue;
    // Mixed buying/selling in one clause is ambiguous; ask for separate sentences.
    if (needVerb.test(text) && offerVerb.test(text)) continue;
    const direction = needVerb.test(text) ? 'need' : offerVerb.test(text) ? 'offer' : null;
    if (!direction) continue;
    for (const material of materials) if (hasMaterial(text, material.slug)) signals.push({ material, direction, origin: 'description', evidence });
  }
  const normalized = normalizePlace(description);
  const fabrication = parts.find(part => {
    const text = normalizePlace(part);
    return !negative.test(text) && /\b(elaboro|elaboramos|fabrico|fabricamos|produzco|producimos|hacemos|hago)\b/.test(text) && /\b(tortas?|pasteleria|reposteria)\b/.test(text);
  });
  // A reseller is not assumed to manufacture. Only explicit fabrication triggers the recipe hints.
  if (fabrication && (!roles.includes('reseller') || roles.includes('manufacturer'))) {
    const excluded = (slug: string) => parts.some(p => negative.test(normalizePlace(p)) && hasMaterial(normalizePlace(p), slug));
    let suggestions = ['harina-0000', 'huevos', 'azucar', 'cajas-tortas'];
    if (/\b(vegan[oa]s?|vegetal)\b/.test(normalized)) suggestions = suggestions.filter(s => s !== 'huevos');
    if (/\b(sin gluten|sin tacc|celiac[oa]s?)\b/.test(normalized)) suggestions = suggestions.filter(s => !s.startsWith('harina'));
    for (const slug of suggestions) {
      const material = materials.find(m => m.slug === slug);
      if (material && !excluded(slug) && !signals.some(s => s.direction === 'need' && s.material.id === material.id)) signals.push({ material, direction: 'need', origin: 'suggestion', evidence: fabrication });
    }
  }
  return signals.filter((s, i, all) => all.findIndex(x => x.material.id === s.material.id && x.direction === s.direction) === i);
}
export function ownRadarSignals(profile: CommunityProfile | null, materials: Material[], needs: Need[], offers: Offer[]): RadarSignal[] {
  const manual: RadarSignal[] = [];
  for (const [direction, entries] of [['need', needs], ['offer', offers]] as const) for (const entry of entries) {
    const material = materials.find(m => m.id === entry.material_id && m.slug !== 'otro');
    if (material) manual.push({ material, direction, origin: 'manual', evidence: direction === 'need' ? 'Cargado en Mis necesidades' : 'Cargado en Ofrezco insumos' });
  }
  return [...manual, ...analyzeBusiness(profile?.description ?? '', materials, profile?.roles)].filter((s, i, all) => all.findIndex(x => x.material.id === s.material.id && x.direction === s.direction) === i);
}
export function buildRadar(profile: CommunityProfile | null, signals: RadarSignal[], listings: Listing[], businesses: Supplier[], materials: Material[]): RadarOpportunity[] {
  const results: RadarOpportunity[] = [];
  const location = (business: Supplier, kind: 'supplier' | 'customer') => {
    const sender = kind === 'supplier' ? business : profile;
    const receiver = kind === 'supplier' ? profile : business;
    return { distance: profile ? distanceKm(profile, business) : null, delivery: !!sender && !!receiver && sender.delivery_areas.some(a => [receiver.city, receiver.neighborhood].filter(Boolean).map(normalizePlace).includes(normalizePlace(a))) };
  };
  for (const signal of signals) {
    if (signal.material.slug === 'otro') continue;
    if (signal.direction === 'need') {
      for (const listing of listings) if (listing.store_id !== profile?.store_id && listing.published && listing.supplier.published && listing.material_id === signal.material.id && available(listing.product)) {
        results.push({ key: `supplier:${listing.id}:${signal.material.id}`, kind: 'supplier', business: listing.supplier, signal, listing, reason: `Publicó una oferta de ${signal.material.name}. Consultá presentación, stock y condiciones.`, ...location(listing.supplier, 'supplier') });
      }
    }
    for (const business of businesses) {
      if (!business.published || business.store_id === profile?.store_id) continue;
      // Only literal needs/offers in a published description. Never infer another shop's recipe or read private needs.
      const publicSignals = analyzeBusiness(business.description, materials, []).filter(s => s.origin === 'description');
      const match = publicSignals.find(s => s.material.id === signal.material.id && s.direction !== signal.direction);
      if (!match) continue;
      const kind = signal.direction === 'need' ? 'supplier' : 'customer';
      if (kind === 'supplier' && results.some(r => r.kind === kind && r.business.store_id === business.store_id && r.signal.material.id === signal.material.id)) continue;
      results.push({ key: `${kind}:profile:${business.store_id}:${signal.material.id}:${business.description}`, kind, business, signal, reason: `En su descripción pública dice: «${match.evidence}». Es una coincidencia de texto; confirmá que siga vigente.`, ...location(business, kind) });
    }
  }
  return results.sort((a, b) => Number(b.delivery) - Number(a.delivery) || (a.distance ?? Infinity) - (b.distance ?? Infinity) || Number(!!b.listing) - Number(!!a.listing) || a.business.name.localeCompare(b.business.name, 'es'));
}
