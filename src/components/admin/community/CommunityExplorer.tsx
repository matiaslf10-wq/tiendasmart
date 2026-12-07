'use client';

import Link from 'next/link';
import { useState } from 'react';
import { available, contactUrl, deliversTo, distanceKm, matchesNeed, normalizePlace, rankListings, type CommunityProfile, type Listing, type Need } from '@/lib/community';
import { saveSupplier } from '@/app/admin/comunidad/actions';
import CommunityForm from './CommunityForm';

export default function CommunityExplorer({ listings, profile, needs, savedIds, storeName, savedOnly = false }: {
  listings: Listing[]; profile: CommunityProfile | null; needs: Need[]; savedIds: string[]; storeName: string; savedOnly?: boolean;
}) {
  const [query, setQuery] = useState(''), [zone, setZone] = useState('');
  const [onlyMatches, setOnlyMatches] = useState(false), [wholesale, setWholesale] = useState(false);
  const [radius, setRadius] = useState('');
  const filtered = rankListings(listings, profile, needs).filter(l => {
    const text = normalizePlace(`${l.material.name} ${l.product.name} ${l.presentation} ${l.supplier.name} ${l.terms}`);
    const location = normalizePlace(`${l.supplier.province} ${l.supplier.city} ${l.supplier.neighborhood} ${l.supplier.delivery_areas.join(' ')}`);
    const distance = profile ? distanceKm(profile, l.supplier) : null;
    return (!query || text.includes(normalizePlace(query))) && (!zone || location.includes(normalizePlace(zone)))
      && (!onlyMatches || matchesNeed(l, needs)) && (!wholesale || l.wholesale)
      && (!savedOnly || savedIds.includes(l.store_id)) && (!radius || (distance !== null && distance <= Number(radius)));
  });
  return <div className="space-y-5">
    <div className="grid gap-4 rounded-2xl border bg-white p-5 sm:grid-cols-2">
      <label className="space-y-2 text-sm"><span>Buscar insumo, producto o proveedor</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ej.: harina 0000, huevos, cajas" className="w-full rounded-xl border px-4 py-3" /></label>
      <label className="space-y-2 text-sm"><span>Zona del proveedor o de entrega</span><input value={zone} onChange={e => setZone(e.target.value)} placeholder="Ej.: CABA, San Martín" className="w-full rounded-xl border px-4 py-3" /></label>
      <label className="space-y-2 text-sm"><span>Distancia aproximada</span><select value={radius} onChange={e => setRadius(e.target.value)} disabled={profile?.latitude == null} className="w-full rounded-xl border px-4 py-3 disabled:bg-slate-100"><option value="">Todas las distancias</option><option value="5">Hasta 5 km</option><option value="10">Hasta 10 km</option><option value="25">Hasta 25 km</option><option value="50">Hasta 50 km</option><option value="100">Hasta 100 km</option></select>{profile?.latitude == null && <span className="block text-xs text-slate-500">Completá la ubicación aproximada de tu perfil para filtrar por distancia.</span>}</label>
      <div className="flex flex-col justify-center gap-3 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={onlyMatches} onChange={e => setOnlyMatches(e.target.checked)} />Solo insumos que necesito</label><label className="flex items-center gap-2"><input type="checkbox" checked={wholesale} onChange={e => setWholesale(e.target.checked)} />Solo ofertas mayoristas</label></div>
    </div>
    <p className="text-sm text-slate-600">{filtered.length} ofertas. Primero se muestran los insumos que necesitás, luego las zonas de reparto declaradas y la cercanía. Confirmá características, disponibilidad y entrega con cada proveedor.</p>
    {!filtered.length && <div className="rounded-2xl border border-dashed bg-white p-8 text-center"><h3 className="font-semibold">Todavía no hay ofertas para esta búsqueda</h3><p className="mt-2 text-sm text-slate-600">Probá ampliar la zona o quitar filtros. Si recién empezás, completá tu perfil y tus necesidades. Los proveedores deben publicar su perfil y sus ofertas para aparecer aquí.</p></div>}
    <div className="grid gap-4 xl:grid-cols-2">{filtered.map(l => {
      const distance = profile ? distanceKm(profile, l.supplier) : null;
      const contact = contactUrl(l.supplier.whatsapp_number, l.product.name, storeName);
      const saved = savedIds.includes(l.store_id);
      return <article key={l.id} className="space-y-4 rounded-2xl border bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-medium uppercase tracking-wide text-emerald-800">{l.material.name}</p><h3 className="mt-1 text-xl font-semibold">{l.product.name}</h3><p className="text-sm text-slate-600">{l.supplier.name} · {l.supplier.city}{l.supplier.neighborhood ? `, ${l.supplier.neighborhood}` : ''}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{l.wholesale ? 'Mayorista' : 'Venta de insumos'}</span></div>
        {l.supplier.description && <p className="whitespace-pre-wrap text-sm text-slate-600">{l.supplier.description}</p>}
        <div className="space-y-1 text-sm"><p>{l.presentation}</p><p>Precio de vidriera: <strong>{Number(l.product.price).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}</strong>. Confirmá el precio mayorista.</p><p>{l.minimum_quantity ? `Compra mínima: ${l.minimum_quantity} ${l.unit}` : 'Compra mínima: consultar'}</p><p className={available(l.product) ? 'text-emerald-800' : 'text-amber-800'}>{available(l.product) ? 'Disponible según la tienda' : 'Sin stock: consultá reposición'}</p>{l.terms && <p className="whitespace-pre-wrap">{l.terms}</p>}</div>
        <ul className="space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950">
          {matchesNeed(l, needs) && <li>Coincide con un insumo que necesitás. Revisá las características y la presentación.</li>}
          {deliversTo(l, profile) && <li>Declara una zona de reparto que coincide con tu localidad o barrio. Confirmá cobertura.</li>}
          <li>{distance === null ? 'Distancia sin datos suficientes.' : `Aproximadamente ${Math.round(distance)} km en línea recta.`}</li>
          <li>Entrega: {l.supplier.delivery_areas.join(', ') || 'consultar'}{l.supplier.pickup ? ' · Permite retiro' : ''}.</li>
        </ul>
        <div className="flex flex-wrap gap-2">
          {!l.demo && <Link href={`/${l.supplier.slug}/producto/${l.product.slug}`} className="rounded-xl border px-4 py-3 text-sm">Ver producto y tienda</Link>}
          {contact && !l.demo ? <a href={contact} target="_blank" rel="noreferrer" className="rounded-xl bg-emerald-800 px-4 py-3 text-sm text-white">Consultar por WhatsApp</a> : <span className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">{l.demo ? 'Ejemplo sin contacto real' : 'Consultá desde la tienda'}</span>}
        </div>
        {!l.demo && <CommunityForm action={saveSupplier} label={saved ? 'Quitar proveedor guardado' : 'Guardar proveedor'}><input type="hidden" name="supplier_id" value={l.store_id} /><input type="hidden" name="remove" value={String(saved)} /><p className="text-xs text-slate-500">Guardarlo es privado; no establece una relación pública entre negocios.</p></CommunityForm>}
      </article>;
    })}</div>
  </div>;
}
