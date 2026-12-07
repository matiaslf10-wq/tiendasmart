'use client';

import { useActionState } from 'react';
import type { CommunityResult } from '@/app/admin/comunidad/actions';

export default function CommunityForm({ action, children, label = 'Guardar' }: {
  action: (state: CommunityResult, data: FormData) => Promise<CommunityResult>;
  children: React.ReactNode; label?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return <form action={formAction} className="space-y-4">
    <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-60">{children}</fieldset>
    <button disabled={pending} className="min-h-11 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" type="submit">{pending ? 'Guardando…' : label}</button>
    {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
    {state.success && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{state.success}</p>}
  </form>;
}
