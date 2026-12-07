'use client';

import { useId, useState } from 'react';
import { approximateCoordinate } from '@/lib/community';

export default function LocationFields({ latitude, longitude }: { latitude?: number | null; longitude?: number | null }) {
  const [lat, setLat] = useState(latitude == null ? '' : String(latitude));
  const [lon, setLon] = useState(longitude == null ? '' : String(longitude));
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const label = useId();
  function locate() {
    if (!navigator.geolocation) { setMessage('Este navegador no permite geolocalización. Podés completar la zona manualmente.'); return; }
    setPending(true);
    navigator.geolocation.getCurrentPosition(position => {
      setLat(String(approximateCoordinate(position.coords.latitude)));
      setLon(String(approximateCoordinate(position.coords.longitude)));
      setMessage('Ubicación aproximada obtenida. Guardá el perfil para conservarla.'); setPending(false);
    }, () => { setMessage('No se pudo obtener la ubicación. Podés ingresar coordenadas aproximadas o continuar solo con tu localidad.'); setPending(false); }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }
  return <div className="space-y-3 rounded-xl bg-slate-50 p-4">
    <p className="font-medium">Ubicación aproximada (opcional)</p>
    <p className="text-sm text-slate-600">Se redondea a dos decimales, aproximadamente un kilómetro. Sirve para estimar cercanía, no recorridos de reparto. Solo usá tu ubicación actual si estás en la zona del negocio. No ingreses una dirección exacta.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} onClick={locate} className="min-h-11 rounded-xl border px-4 py-2 text-sm">{pending ? 'Obteniendo ubicación…' : 'Usar mi ubicación aproximada'}</button>
      <button type="button" onClick={() => { setLat(''); setLon(''); setMessage('Coordenadas quitadas. Guardá el perfil para aplicar el cambio.'); }} className="min-h-11 rounded-xl border px-4 py-2 text-sm">Quitar coordenadas</button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label htmlFor={`${label}-lat`} className="space-y-1 text-sm"><span>Latitud aproximada</span><input id={`${label}-lat`} type="number" step="any" min="-90" max="90" name="latitude" value={lat} onChange={e => setLat(e.target.value)} className="w-full rounded-xl border bg-white px-4 py-3" /></label>
      <label htmlFor={`${label}-lon`} className="space-y-1 text-sm"><span>Longitud aproximada</span><input id={`${label}-lon`} type="number" step="any" min="-180" max="180" name="longitude" value={lon} onChange={e => setLon(e.target.value)} className="w-full rounded-xl border bg-white px-4 py-3" /></label>
    </div>
    <p role="status" className="text-sm text-slate-600">{message}</p>
  </div>;
}
