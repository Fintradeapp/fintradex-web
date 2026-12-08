'use client';
// Botones «Continuar con Google / Apple». Solo aparecen los proveedores que están ACTIVADOS en Supabase Auth
// (se consulta /auth/v1/settings), para no mostrar nunca un botón que no funciona.
import { useEffect, useState } from 'react';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';
import { Aviso } from './ui';

type Proveedor = 'google' | 'apple';

async function activos(): Promise<Proveedor[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) return [];
  try {
    const r = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, { headers: { apikey: clave } });
    if (!r.ok) return [];
    const ext = ((await r.json()) as { external?: Record<string, boolean> }).external ?? {};
    return (['google', 'apple'] as const).filter((p) => ext[p] === true);
  } catch { return []; }
}

const LogoGoogle = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
const LogoApple = () => (
  <svg viewBox="0 0 384 512" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
  </svg>
);

export default function AccesoSocial() {
  const [lista, setLista] = useState<Proveedor[]>([]);
  const [error, setError] = useState('');
  const [yendo, setYendo] = useState<Proveedor | null>(null);
  useEffect(() => { let vivo = true; activos().then((l) => { if (vivo) setLista(l); }); return () => { vivo = false; }; }, []);
  if (!lista.length) return null;
  const entrar = async (p: Proveedor) => {
    setError(''); setYendo(p);
    const { error: e } = await supabase().auth.signInWithOAuth({ provider: p, options: { redirectTo: urlSitio('/auth/confirmado') } });
    if (e) { setYendo(null); setError(errorAuth(e)); } // si no hay error, el navegador ya va a Google o Apple
  };
  return (
    <div className="space-y-2" data-testid="acceso-social">
      {lista.includes('google') && (
        <button type="button" onClick={() => entrar('google')} disabled={!!yendo} data-testid="oauth-google"
          className="flex w-full items-center justify-center gap-3 rounded-lg border border-linea bg-white px-4 py-2.5 text-sm font-semibold text-marino transition hover:bg-niebla disabled:opacity-60">
          <LogoGoogle />{yendo === 'google' ? 'Abriendo Google…' : 'Continuar con Google'}
        </button>
      )}
      {lista.includes('apple') && (
        <button type="button" onClick={() => entrar('apple')} disabled={!!yendo} data-testid="oauth-apple"
          className="flex w-full items-center justify-center gap-3 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black/85 disabled:opacity-60">
          <LogoApple />{yendo === 'apple' ? 'Abriendo Apple…' : 'Continuar con Apple'}
        </button>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <p className="text-center text-[11px] text-texto-2">Si es tu primera vez, después elegirás tu usuario y aceptarás las condiciones. No compartimos nada con Google ni con Apple.</p>
      <div className="flex items-center gap-3 py-1 text-xs text-texto-2"><span className="h-px flex-1 bg-linea" />o con tu correo<span className="h-px flex-1 bg-linea" /></div>
    </div>
  );
}
