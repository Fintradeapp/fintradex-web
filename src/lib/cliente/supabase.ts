'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cliente: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!cliente) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !clave) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
    cliente = createClient(url, clave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  }
  return cliente;
}

/** Traduce los mensajes de error de Supabase Auth. */
export function errorAuth(e: { message?: string; code?: string } | null | undefined): string {
  const m = (e?.message ?? '').toLowerCase(), c = e?.code ?? '';
  if (c === 'invalid_credentials' || m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (c === 'email_not_confirmed' || m.includes('not confirmed')) return 'Atención, tu cuenta aún no está activada. Revisa tu correo y pulsa el enlace de activación.';
  if (c === 'user_already_exists' || m.includes('already registered')) return 'Ya existe una cuenta con ese correo.';
  if (c === 'weak_password' || m.includes('password should')) return 'La contraseña es demasiado débil.';
  if (c === 'over_email_send_rate_limit' || m.includes('rate limit')) return 'Se han enviado demasiados correos. Espera unos minutos y vuelve a intentarlo.';
  if (c === 'same_password') return 'La nueva contraseña debe ser distinta de la actual.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'No se ha podido conectar. Revisa tu conexión.';
  return e?.message || 'Se ha producido un error. Por favor, reinténtalo más tarde.';
}
