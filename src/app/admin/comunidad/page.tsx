import Link from 'next/link';
import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import CommunityForm from '@/components/admin/community/CommunityForm';
import LocationFields from '@/components/admin/community/LocationFields';
import CommunityRadar from '@/components/admin/community/CommunityRadar';
import CommunityExplorer from '@/components/admin/community/CommunityExplorer';
import { getCurrentUserStore } from '@/lib/stores';
import { loadCommunity } from '@/lib/community-server';
import { communityExample } from '@/lib/community-demo';
import { saveCommunityProfile, saveCommunityNeed, saveCommunityOffer, deleteCommunityEntry, saveSupplier } from './actions';
import type { CommunityProduct, Material, Need, Offer } from '@/lib/community';

const input = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm';
const section = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6';
function Text({ label, name, value = '', maxLength = 200, required = false }: { label: string; name: string; value?: string; maxLength?: number; required?: boolean }) {
  return <label className="block space-y-2 text-sm"><span>{label}</span><input name={name} defaultValue={value} className={input} maxLength={maxLength} required={required} /></label>;
}
function Notes({ label, name, value = '', maxLength = 1000 }: { label: string; name: string; value?: string; maxLength?: number }) {
  return <label className="block space-y-2 text-sm"><span>{label}</span><textarea name={name} defaultValue={value} className={`${input} min-h-28 resize-y`} maxLength={maxLength} /></label>;
}
function Toggle({ label, name, checked = false }: { label: string; name: string; checked?: boolean }) {
  return <label className="flex items-center gap-3 py-2 text-sm"><input type="checkbox" name={name} defaultChecked={checked} className="h-4 w-4" />{label}</label>;
}
function ProductSelect({ products, value = '', optional = false }: { products: CommunityProduct[]; value?: string; optional?: boolean }) {
  return <label className="block space-y-2 text-sm"><span>{optional ? 'Para qué producto (opcional)' : 'Producto de tu vidriera'}</span><select name="product_id" defaultValue={value} required={!optional} className={input}><option value="">{optional ? 'Necesidad general del negocio' : 'Seleccioná un producto'}</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}{!p.is_active ? ' (inactivo)' : ''}</option>)}</select></label>;
}
function MaterialSelect({ materials, value = '' }: { materials: Material[]; value?: string }) {
  return <label className="block space-y-2 text-sm"><span>Insumo</span><select name="material_id" defaultValue={value} className={input} required><option value="">Seleccioná un insumo</option>{materials.map(m => <option key={m.id} value={m.id}>{m.category} · {m.name}</option>)}</select></label>;
}
function NeedFields({ materials, products, need, productId, materialId }: { materials: Material[]; products: CommunityProduct[]; need?: Need; productId?: string; materialId?: string }) {
  return <>
    {need && <input type="hidden" name="id" value={need.id} />}
    <div className="grid gap-4 sm:grid-cols-2"><ProductSelect products={products} value={need?.product_id ?? productId ?? ''} optional /><MaterialSelect materials={materials} value={need?.material_id ?? materialId} /></div>
    <Notes label="Características que necesitás (si elegís Otro insumo, detallalo aquí)" name="specification" value={need?.specification} />
    <div className="grid gap-4 sm:grid-cols-3"><label className="space-y-2 text-sm"><span>Cantidad opcional</span><input type="number" name="quantity" step="any" min="0.001" max="1000000000" defaultValue={need?.quantity ?? ''} className={input} /></label><Text label="Unidad (kg, bolsas, maples…)" name="unit" value={need?.unit} maxLength={60} /><label className="space-y-2 text-sm"><span>Frecuencia</span><select name="frequency" className={input} defaultValue={need?.frequency ?? 'occasional'}><option value="weekly">Semanal</option><option value="monthly">Mensual</option><option value="occasional">Ocasional</option></select></label></div>
  </>;
}
function OfferFields({ materials, products, offer, productId, materialId }: { materials: Material[]; products: CommunityProduct[]; offer?: Offer; productId?: string; materialId?: string }) {
  return <>
    {offer ? <><input type="hidden" name="product_id" value={offer.product_id} /><input type="hidden" name="material_id" value={offer.material_id} /></> : <div className="grid gap-4 sm:grid-cols-2"><ProductSelect products={products} value={productId} /><MaterialSelect materials={materials} value={materialId} /></div>}
    <Text label="Presentación (ej.: bolsa de 25 kg o maple de 30 huevos)" name="presentation" value={offer?.presentation} required />
    <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm"><span>Compra mínima (opcional)</span><input type="number" name="minimum_quantity" step="any" min="0.001" max="1000000000" defaultValue={offer?.minimum_quantity ?? ''} className={input} /></label><Text label="Unidad de la compra mínima" name="unit" value={offer?.unit} maxLength={60} /></div>
    <Notes label="Condiciones mayoristas, entrega y aclaraciones" name="terms" value={offer?.terms} />
    <Toggle label="Esta oferta tiene condiciones mayoristas" name="wholesale" checked={offer?.wholesale} />
    <Toggle label="Publicar esta oferta en Comunidad cuando mi perfil esté publicado" name="published" checked={offer?.published} />
  </>;
}

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ tab?: string; producto?: string; ejemplo?: string; material?: string }> }) {
  const membership = await getCurrentUserStore();
  if (!membership?.stores) redirect('/login');
  const store = membership.stores;
  if (!store.is_active || !['owner', 'admin'].includes(membership.role)) return <AdminShell title="Comunidad" storeName={store.name} storeSlug={store.slug} plan={store.plan} current="comunidad"><p>Comunidad está disponible para propietarios y administradores de tiendas activas.</p></AdminShell>;
  const params = await searchParams;
  const tabs = [['radar', 'Radar de oportunidades'], ['perfil', 'Mi perfil comercial'], ['insumos', 'Mis necesidades'], ['ofertas', 'Ofrezco insumos'], ['buscar', 'Buscar proveedores'], ['guardados', 'Proveedores guardados']];
  const tab = tabs.some(([key]) => key === params.tab) ? params.tab : 'radar';
  let data;
  try { data = await loadCommunity(store.id, tab === 'radar' && params.ejemplo !== '1'); }
  catch { return <AdminShell title="Comunidad" storeName={store.name} storeSlug={store.slug} plan={store.plan} current="comunidad"><div role="alert" className={section}><h2 className="font-semibold">No pudimos cargar Comunidad</h2><p>Actualizá la página en unos momentos. Tus productos y pedidos siguen disponibles en sus secciones.</p><Link href="/admin/comunidad" className="underline">Volver a intentar</Link></div></AdminShell>; }
  const { profile, materials, needs, products, ownOffers, listings, savedIds } = data;
  const example = (tab === 'buscar' || tab === 'radar') && params.ejemplo === '1';
  const demo = example ? communityExample(materials) : null;
  const materialName = (id: string) => materials.find(m => m.id === id)?.name ?? 'Insumo';
  const productName = (id: string | null) => products.find(p => p.id === id)?.name ?? 'Negocio en general';
  const materialId = materials.some(m => m.id === params.material) ? params.material : undefined;
  const productId = products.some(p => p.id === params.producto) ? params.producto : undefined;
  return <AdminShell title="Comunidad TiendaSmart" subtitle="Conectá lo que tu negocio necesita con lo que otros ofrecen." storeName={store.name} storeSlug={store.slug} plan={store.plan} current="comunidad">
    <div className="rounded-2xl bg-emerald-50 p-5 text-sm leading-6 text-emerald-950">Empezá por tu perfil y tus insumos. Podés comprar al público, fabricar y ser proveedor al mismo tiempo. Tus necesidades son privadas; solo tu perfil y las ofertas que elijas publicar se muestran a otros comercios de TiendaSmart.</div>
    <nav aria-label="Secciones de Comunidad" className="flex flex-wrap gap-2">{tabs.map(([key, label]) => <Link key={key} href={`/admin/comunidad?tab=${key}`} aria-current={tab === key ? 'page' : undefined} className={`rounded-xl border px-4 py-3 text-sm ${tab === key ? 'bg-emerald-800 text-white' : 'bg-white text-slate-700'}`}>{label}</Link>)}</nav>
    {tab === 'radar' && <section className={section}><CommunityRadar key={example ? 'demo' : 'real'} profile={demo ? { ...demo.profile, description: 'Elaboro tortas. Necesito harina 0000 y huevos.' } : profile} materials={materials} needs={demo ? [] : needs} offers={example ? [] : ownOffers} listings={demo?.listings ?? listings} businesses={example ? [] : data.radarBusinesses} limited={!example && (data.limited || data.radarLimited)} demo={example} /></section>}
    {tab === 'perfil' && <section className={section}><h2 className="text-xl font-semibold">Tu perfil comercial</h2><p className="text-sm text-slate-600">La vidriera sigue usando el nombre y el contacto de tu tienda. Publicar es opcional y podés desactivarlo cuando quieras.</p>
      <CommunityForm action={saveCommunityProfile} label="Guardar perfil comercial">
        <Notes label="Contá qué hace tu negocio" name="description" value={profile?.description} maxLength={2000} />
        <p className="text-sm leading-6 text-slate-600">El Radar analiza este texto con reglas locales al guardar y abrir su pantalla. Ejemplo: «Elaboro tortas. Necesito harina 0000 y huevos». Las sugerencias son privadas; si publicás tu perfil, esta descripción será visible para otros negocios. No incluyas información confidencial.</p>
        <fieldset className="space-y-1"><legend className="text-sm font-medium">Cómo participa tu negocio (podés elegir varios)</legend>{[['manufacturer', 'Fabrico productos'], ['reseller', 'Revendo productos'], ['supplier', 'Ofrezco insumos a otros negocios']].map(([role, label]) => <label key={role} className="flex items-center gap-3 py-2 text-sm"><input type="checkbox" name="roles" value={role} defaultChecked={profile?.roles.includes(role)} />{label}</label>)}</fieldset>
        <div className="grid gap-4 sm:grid-cols-3"><Text label="Provincia" name="province" value={profile?.province} maxLength={100} /><Text label="Localidad (ej.: CABA, San Martín)" name="city" value={profile?.city} maxLength={100} /><Text label="Barrio (opcional)" name="neighborhood" value={profile?.neighborhood} maxLength={100} /></div>
        <LocationFields key={`${profile?.latitude}-${profile?.longitude}`} latitude={profile?.latitude} longitude={profile?.longitude} />
        <Notes label="Zonas donde entregás, separadas por comas (ej.: CABA, San Martín, Caseros)" name="delivery_areas" value={profile?.delivery_areas.join(', ')} maxLength={1500} />
        <div className="grid gap-2 sm:grid-cols-3"><Toggle label="Permito retiro" name="pickup" checked={profile?.pickup} /><Toggle label="Vendo al público" name="sells_retail" checked={profile?.sells_retail ?? true} /><Toggle label="Vendo por mayor" name="sells_wholesale" checked={profile?.sells_wholesale} /></div>
        <Toggle label="Publicar mi perfil comercial para otros negocios de TiendaSmart" name="published" checked={profile?.published} />
      </CommunityForm>
    </section>}
    {tab === 'insumos' && <>
      <section className={section}><h2 className="text-xl font-semibold">Materiales e insumos que necesitás</h2><p className="text-sm text-slate-600">Solo vos y los administradores de tu tienda pueden ver estos datos. Las cantidades son opcionales: no hace falta cargar una receta.</p><CommunityForm action={saveCommunityNeed} label="Agregar necesidad"><NeedFields materials={materials} products={products} productId={productId} materialId={materialId} /></CommunityForm></section>
      <section className={section}><h2 className="text-xl font-semibold">Tus necesidades privadas ({needs.length})</h2>{!needs.length && <p className="text-sm text-slate-600">Todavía no cargaste insumos. Elegí uno del catálogo para empezar.</p>}{needs.map(need => <article key={need.id} className="space-y-3 rounded-xl border p-4"><h3 className="font-semibold">{materialName(need.material_id)}</h3><p className="text-sm">{productName(need.product_id)} · {need.quantity ?? 'Cantidad a definir'} {need.unit} · {{ weekly: 'Semanal', monthly: 'Mensual', occasional: 'Ocasional' }[need.frequency]}</p><p className="whitespace-pre-wrap text-sm text-slate-600">{need.specification}</p><details><summary className="cursor-pointer py-2 text-sm font-medium">Editar necesidad</summary><CommunityForm action={saveCommunityNeed} label="Guardar necesidad"><NeedFields materials={materials} products={products} need={need} /></CommunityForm></details><details><summary className="cursor-pointer py-2 text-sm text-red-700">Eliminar necesidad</summary><CommunityForm action={deleteCommunityEntry} label="Confirmar eliminación"><input type="hidden" name="kind" value="need" /><input type="hidden" name="id" value={need.id} /><p className="text-sm">Se quitará este insumo de tus necesidades.</p></CommunityForm></details></article>)}</section>
    </>}
    {tab === 'ofertas' && <>
      <section className={section}><h2 className="text-xl font-semibold">Ofrecer un producto como insumo</h2><p className="text-sm text-slate-600">Elegí un producto que ya vendés: conserva su stock y su precio de vidriera. Las condiciones mayoristas se consultan aparte. Guardar otra vez el mismo producto e insumo actualiza su oferta.</p>{!profile?.published && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Tu perfil todavía no está publicado. Podés preparar ofertas, pero no aparecerán en las búsquedas hasta que publiques el perfil.</p>}{products.length ? <CommunityForm action={saveCommunityOffer} label="Guardar oferta"><OfferFields materials={materials} products={products} productId={productId} materialId={materialId} /></CommunityForm> : <Link href="/admin/productos" className="underline">Primero creá un producto en tu tienda</Link>}</section>
      <section className={section}><h2 className="text-xl font-semibold">Tus ofertas ({ownOffers.length})</h2>{!ownOffers.length && <p className="text-sm text-slate-600">Todavía no ofrecés productos como insumos.</p>}{ownOffers.map(offer => <article key={offer.id} className="space-y-3 rounded-xl border p-4"><h3 className="font-semibold">{productName(offer.product_id)} · {materialName(offer.material_id)}</h3><p className="text-sm">{offer.published && profile?.published && products.find(p => p.id === offer.product_id)?.is_active ? 'Publicada en Comunidad' : 'Sin publicar en Comunidad'}</p><details><summary className="cursor-pointer py-2 text-sm font-medium">Editar presentación y condiciones</summary><CommunityForm action={saveCommunityOffer} label="Guardar oferta"><OfferFields materials={materials} products={products} offer={offer} /></CommunityForm></details><details><summary className="cursor-pointer py-2 text-sm text-red-700">Eliminar oferta</summary><CommunityForm action={deleteCommunityEntry} label="Confirmar eliminación"><input type="hidden" name="kind" value="offer" /><input type="hidden" name="id" value={offer.id} /><p className="text-sm">Solo se elimina la oferta de Comunidad. El producto sigue en tu vidriera.</p></CommunityForm></details></article>)}</section>
    </>}
    {(tab === 'buscar' || tab === 'guardados') && <>
      <section className={section}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{tab === 'guardados' ? 'Tus proveedores guardados' : 'Encontrá proveedores para tu negocio'}</h2>{tab === 'buscar' && <Link href={`/admin/comunidad?tab=buscar${example ? '' : '&ejemplo=1'}`} className="rounded-xl border px-4 py-2 text-sm">{example ? 'Volver a proveedores reales' : 'Ver ejemplo de una pastelería'}</Link>}</div>
      {example && <p className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">Ejemplo ficticio: Pastelería Dulce Encuentro, en San Martín, necesita harina 0000 y huevos. Probá buscar y filtrar a sus dos proveedores de ejemplo. Los precios son ficticios; no se guardan vínculos ni se envían consultas reales.</p>}
      {data.limited && !example && <p className="text-sm text-amber-900">Se muestran las 500 ofertas más recientes. Los filtros se aplican a ese conjunto.</p>}
      <CommunityExplorer key={`${tab}-${example}`} listings={demo?.listings ?? listings} profile={demo?.profile ?? profile} needs={demo?.needs ?? needs} savedIds={example ? [] : savedIds} storeName={example ? 'Pastelería Dulce Encuentro' : store.name} savedOnly={tab === 'guardados'} />
      </section>
      {tab === 'guardados' && savedIds.length > 0 && <section className={section}><h3 className="font-semibold">Gestionar guardados</h3><p className="text-sm text-slate-600">Si un proveedor deja de publicar, sus ofertas no aparecen. Podés quitarlo igualmente.</p>{savedIds.map(id => <CommunityForm key={id} action={saveSupplier} label="Quitar de mis proveedores"><input type="hidden" name="supplier_id" value={id} /><input type="hidden" name="remove" value="true" /><p className="text-sm">{listings.find(l => l.store_id === id)?.supplier.name ?? 'Proveedor sin ofertas publicadas'}</p></CommunityForm>)}</section>}
    </>}
  </AdminShell>;
}
