'use client';
import { supabase } from './supabase';

export class ErrorApi extends Error { constructor(m: string, public codigo?: string, public estado?: number) { super(m); } }

/** Llama a la API de FintradeX con el token de la sesión. */
export async function api<T = any>(ruta: string, opciones: { method?: string; body?: unknown } = {}): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  let r: Response;
  try {
    r = await fetch(`/api/${ruta}`, {
      method: opciones.method ?? 'GET',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opciones.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: opciones.body !== undefined ? JSON.stringify(opciones.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ErrorApi('No se ha podido conectar con el servidor. Revisa tu conexión.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorApi(j.error ?? 'Se ha producido un error.', j.codigo, r.status);
  return j as T;
}
